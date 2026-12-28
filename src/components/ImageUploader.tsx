import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { UploadCloud, Camera, ImagePlus, X, RefreshCw } from "lucide-react";
import { Button, Notice } from "./ui";
import { compressImage } from "../utils/files";
export default function ImageUploader({
  value,
  onChange,
  onFile,
}: {
  value: string;
  onChange: (v: string) => void;
  onFile?: (f: File) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const { t } = useTranslation();
  async function load(file?: File) {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const image = await compressImage(file);
      onChange(image);
      onFile?.(file);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  }
  return (
    <div className="uploader-wrap">
      <input
        className="sr-only"
        ref={ref}
        aria-label="Upload image"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => load(e.target.files?.[0])}
      />
      <input
        className="sr-only"
        ref={camera}
        aria-label="Camera image"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => load(e.target.files?.[0])}
      />
      {value ? (
        <div className="image-preview">
          <img src={value} alt="Selected image preview" />
          <div>
            <Button variant="outline" onClick={() => ref.current?.click()}>
              <RefreshCw size={16} />
              Replace image
            </Button>
            <Button variant="outline" onClick={() => onChange("")}>
              <X size={16} />
              Remove
            </Button>
          </div>
          <span className="preview-label">
            Compressed locally · Ready to analyze
          </span>
        </div>
      ) : (
        <div
          className={`upload-zone ${over ? "dragover" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            load(e.dataTransfer.files[0]);
          }}
        >
          <span className="upload-circle">
            <UploadCloud size={33} />
          </span>
          <h3>
            {busy
              ? "Preparing your image…"
              : "A little picture. A lot of potential."}
          </h3>
          <p>Drag and drop your image here, or choose from your device.</p>
          <Button disabled={busy} onClick={() => ref.current?.click()}>
            <ImagePlus size={17} />
            {t("Choose image")}
          </Button>
          <span className="upload-or">or</span>
          <Button
            disabled={busy}
            variant="outline"
            onClick={() => camera.current?.click()}
          >
            <Camera size={17} />
            Use camera
          </Button>
          <small>
            JPG, PNG or WebP · Up to 10 MB · Compressed on your device
          </small>
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
