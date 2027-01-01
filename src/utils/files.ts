import { MOCK_MODE } from "../services/api";
import { jsPDF } from "jspdf";
import { zipSync, strToU8 } from "fflate";
import type { DatasetImage } from "../types";
import i18n from "../i18n";
let arabicFont: Promise<string> | undefined;
function loadArabicFont() {
  return (arabicFont ||= fetch("/fonts/NotoNaskhArabic-Regular.ttf").then(
    async (response) => {
      if (!response.ok)
        throw new Error(
          "Unable to load the report font. Please reconnect and retry.",
        );
      return btoa(
        Array.from(new Uint8Array(await response.arrayBuffer()), (byte) =>
          String.fromCharCode(byte),
        ).join(""),
      );
    },
  ));
}
export async function exportDataset(images: DatasetImage[]) {
  const archive: Record<string, Uint8Array> = {};
  const metadata = images.map(({ image, ...record }) => ({
    ...record,
    imageFile: `images/${record.id}.jpg`,
  }));
  archive["metadata.json"] = strToU8(JSON.stringify(metadata, null, 2));
  archive["README.txt"] = strToU8(
    "Agro-Detector dataset export.\nReview metadata source labels before use.\nDemonstration placeholders are NOT genuinely collected Bahawalpur field samples.\nNo training or evaluation is performed by this export.",
  );
  for (const image of images) {
    const r = await fetch(image.image, { credentials: "include" });
    if (!r.ok)
      throw new Error(
        `Could not include image ${image.id}. Retry the export when online.`,
      );
    archive[`images/${image.id}.jpg`] = new Uint8Array(await r.arrayBuffer());
  }
  const zipped = zipSync(archive, { level: 1 });
  downloadBlob(
    "agro-dataset.zip",
    new Blob([zipped as BlobPart], { type: "application/zip" }),
  );
}
export async function downloadReport(title: string, lines: string[]) {
  const doc = new jsPDF();
  const urdu = i18n.language === "ur";
  const prefix: Record<string, string> = {
    Generated: "تیاری",
    Record: "ریکارڈ",
    Date: "تاریخ",
    Location: "مقام",
    Prediction: "نتیجہ",
    Confidence: "اعتماد",
    Model: "ماڈل",
    "Farm size": "کھیت کا رقبہ",
    Soil: "مٹی",
    "Date range": "تاریخ کی حد",
    Records: "ریکارڈ",
  };
  const reportTitle = urdu ? String(i18n.t(title)) : title;
  const reportLines = [
    `Generated: ${new Date().toLocaleString()}`,
    ...lines,
    "",
    !MOCK_MODE
      ? "Agro-Detector | F26CS070"
      : urdu
        ? "نمائشی رپورٹ — تمام نتائج مثالی ہیں۔"
        : "DEMONSTRATION REPORT — simulated data.",
    urdu
      ? "یہ مشاورتی رپورٹ لیبارٹری ٹیسٹ یا بیماری کی حتمی تشخیص نہیں ہے۔"
      : "This advisory report is not a laboratory soil test or confirmed disease diagnosis.",
    urdu
      ? "عمل کرنے سے پہلے مستند مقامی زرعی ماہر سے مشورہ کریں۔"
      : "Consult a qualified local agricultural expert before acting.",
    "University of Central Punjab | F26CS070",
  ].map((line) =>
    urdu
      ? line.replace(
          /^([^:]+):\s*(.*)$/,
          (_, key, value) => `${prefix[key] || key}: ${String(i18n.t(value))}`,
        )
      : line,
  );
  const hasArabic = /[\u0600-\u06ff]/.test(
    [reportTitle, ...reportLines].join(" "),
  );
  if (hasArabic) {
    doc.addFileToVFS("NotoNaskhArabic-Regular.ttf", await loadArabicFont());
    doc.addFont("NotoNaskhArabic-Regular.ttf", "NotoNaskhArabic", "normal");
  }
  const direction = (text: string) => {
    const rtl = /[\u0600-\u06ff]/.test(text);
    doc.setFont(rtl ? "NotoNaskhArabic" : "helvetica", "normal");
    doc.setR2L(rtl);
    return rtl;
  };
  doc.setFillColor(22, 101, 52);
  doc.rect(0, 0, 210, 32, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text("AGRO-DETECTOR", 16, 21);
  doc.setTextColor(23, 37, 27);
  doc.setFontSize(17);
  const titleRtl = direction(reportTitle);
  doc.text(reportTitle, titleRtl ? 194 : 16, 47, {
    align: titleRtl ? "right" : "left",
  });
  doc.setFontSize(10);
  let y = 58;
  for (const line of reportLines) {
    const rtl = direction(line);
    const wrapped = doc.splitTextToSize(line, 175);
    if (y + wrapped.length * 6 > 280) {
      doc.addPage();
      y = 20;
    }
    doc.text(wrapped, rtl ? 194 : 16, y, { align: rtl ? "right" : "left" });
    y += wrapped.length * 6 + 4;
  }
  doc.save(`agro-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`);
}
export function downloadCSV(name: string, rows: Record<string, unknown>[]) {
  const keys = Object.keys(rows[0] || { message: "" });
  const content = [
    keys.join(","),
    ...rows.map((r) =>
      keys
        .map(
          (k) =>
            `"${String(r[k] ?? "")
              .replace(/^(?=\s*[=+@-])/, "'")
              .replace(/"/g, '""')}"`,
        )
        .join(","),
    ),
  ].join("\r\n");
  downloadBlob(
    name,
    new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" }),
  );
}
export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function validateImage(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return "Choose a JPG, PNG or WebP image.";
  if (file.size > 10 * 1024 * 1024) return "Image must be smaller than 10 MB.";
  return "";
}
export async function compressImage(file: File): Promise<string> {
  const error = validateImage(file);
  if (error) throw new Error(error);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("This image could not be decoded."));
      img.onload = () => {
        const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Image compression unavailable."));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
