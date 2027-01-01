import { MOCK_MODE, request } from "../../services/api";
import { commit, updateAccount, json, refresh } from "../../services/workspace";
import { useState } from "react";
import { useLocation, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Sprout,
  Droplets,
  Download,
  ArrowUpRight,
  Check,
  FlaskConical,
  CalendarDays,
  Leaf,
} from "lucide-react";
import {
  PageTitle,
  Card,
  Field,
  Select,
  Button,
  Badge,
  Notice,
  Go,
} from "../../components/ui";
import { useApp } from "../../contexts/AppContext";
import { db, saveRecommendation } from "../../services/data";
import { crops, soilClasses, photos } from "../../data/seed";
import { delay } from "../../services/storage";
import { downloadReport } from "../../utils/files";
export default function Advice() {
  const path = useLocation().pathname;
  const cropPage = path.includes("crop-recommendation");
  const fertilizer = path.includes("fertilizer");
  const type = cropPage
    ? "Crop Recommendation"
    : fertilizer
      ? "Fertilizer Advice"
      : "Irrigation";
  const { user, toast } = useApp();
  const { t, i18n } = useTranslation();
  const farm = db.farm(user!.id);
  const [form, setForm] = useState({
    crop: farm.crop || crops[0],
    soil: "Loamy",
    district: farm.district,
    season: "Rabi",
    acres: farm.acres,
    water: "Canal irrigation",
    previous: "",
    stage: "Vegetative",
    lab: "",
    method: "Furrow",
  });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const update = (key: keyof typeof form, v: string) => {
    setForm({ ...form, [key]: v });
    setReady(false);
  };
  const latest = db
    .history()
    .find((r) => r.owner === user!.id && r.type === "soil" && !!r.prediction);
  const ranked = (
    form.season === "Rabi"
      ? ["Wheat", "Maize", "Sugarcane"]
      : form.soil === "Clay" && form.water !== "Rain-fed"
        ? ["Rice", "Sugarcane", "Cotton"]
        : ["Cotton", "Maize", "Sugarcane"]
  ).map((name, i) => ({
    name,

    image:
      name === "Wheat"
        ? photos.wheat
        : name === "Cotton"
          ? photos.cotton
          : name === "Rice"
            ? photos.rice
            : name === "Sugarcane"
              ? photos.sugarcane
              : photos.farmer,
  }));
  const englishContent = cropPage
    ? ranked
        .map(
          (r) =>
            `${r.name}: seasonal option for ${form.soil} soil in ${form.season}.`,
        )
        .join("\n")
    : fertilizer
      ? `For ${form.crop} in ${form.soil} soil at ${form.stage} stage. Nitrogen supports leaf growth, phosphorus supports roots, potassium supports resilience. Use laboratory testing; do not infer nutrient deficiencies from photographs. Consider well-decomposed compost. Apply to moist soil with expert advice and appropriate protective equipment. ${form.lab ? "Lab information supplied by user: " + form.lab : ""}`
      : `${form.crop}, ${form.soil} soil, ${form.acres} acres, ${form.method} irrigation in ${form.district}. Check moisture early tomorrow and review again in 3 days. ${form.soil === "Sandy" ? "Sandy soil drains quickly; inspect moisture more often." : form.soil === "Clay" ? "Clay retains water; avoid waterlogging." : "Loamy soil generally balances drainage and moisture retention."} Postpone irrigation if significant rain arrives. Advisory timing only; verify field conditions.`;
  const content =
    i18n.language === "ur"
      ? cropPage
        ? ranked
            .map(
              (r) =>
                `${t(r.name)}:  ${t(form.soil)} مٹی اور ${t(form.season)} کے لیے۔`,
            )
            .join("\n")
        : fertilizer
          ? `${t(form.crop)} کے لیے متوازن غذائیت ضروری ہے۔ نائٹروجن پتوں، فاسفورس جڑوں اور پوٹاشیم مضبوطی میں مدد دیتا ہے۔ لیبارٹری ٹیسٹ استعمال کریں؛ تصویر سے غذائی کمی اخذ نہ کریں۔ اچھی طرح گلی سڑی کھاد پر غور کریں۔ مقدار اور وقت کے لیے مقامی زرعی ماہر سے رجوع کریں۔`
          : `${t(form.crop)}، ${t(form.soil)} مٹی، ${form.acres} ایکڑ، ${t(form.method)} آبپاشی۔ کل صبح جڑوں کی نمی دیکھیں اور تین دن بعد دوبارہ جائزہ لیں۔ ${form.soil === "Sandy" ? "ریتلی مٹی سے پانی جلد نکل جاتا ہے، نمی زیادہ بار دیکھیں۔" : form.soil === "Clay" ? "چکنی مٹی پانی برقرار رکھتی ہے، پانی کھڑا نہ ہونے دیں۔" : "میرا مٹی میں نکاسی اور نمی کا عمومی توازن ہوتا ہے۔"} مناسب بارش متوقع ہو تو آبپاشی روک دیں۔ یہ مشاورتی منصوبہ ہے؛ کھیت کی حالت کی تصدیق کریں۔`
      : englishContent;
  return (
    <>
      <PageTitle
        eyebrow="THOUGHTFUL PLANNING, HEALTHIER FIELDS"
        title={type}
        description={
          cropPage
            ? "Find possibilities that fit your land, season and water."
            : fertilizer
              ? "A balanced approach to nourishing your crop."
              : "A little planning. A wiser use of every drop."
        }
        action={<Badge tone="neutral">ADVISORY · DEMONSTRATION</Badge>}
      />
      <div className="advice-layout">
        <Card className="advice-form">
          <h2>
            {cropPage
              ? "Know your growing conditions"
              : fertilizer
                ? "Tell us about your crop"
                : "Plan around your field"}
          </h2>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              if (MOCK_MODE) await delay(650);
              setBusy(false);
              setReady(true);
            }}
          >
            {!cropPage && (
              <Select
                label="Crop"
                options={crops}
                value={form.crop}
                onChange={(v) => update("crop", v)}
              />
            )}
            <Select
              label="Soil type"
              options={soilClasses}
              value={form.soil}
              onChange={(v) => update("soil", v)}
            />
            {cropPage && (
              <Button
                type="button"
                variant="ghost"
                disabled={!latest}
                onClick={() => latest?.prediction && update("soil", latest.prediction)}
              >
                ↳{" "}
                {latest
                  ? "Use latest soil result: " + latest.prediction
                  : "No saved soil result yet"}
              </Button>
            )}
            {!fertilizer && (
              <Field
                label={cropPage ? "District" : "Location"}
                required
                value={form.district}
                onChange={(e) => update("district", e.target.value)}
              />
            )}
            <Field
              label="Farm size (acres)"
              type="number"
              min="0.1"
              step="0.1"
              required
              value={form.acres}
              onChange={(e) => update("acres", e.target.value)}
            />
            {cropPage ? (
              <>
                <Select
                  label="Season"
                  options={["Rabi", "Kharif"]}
                  value={form.season}
                  onChange={(v) => update("season", v)}
                />
                <Select
                  label="Available irrigation"
                  options={[
                    "Canal irrigation",
                    "Tube well",
                    "Drip irrigation",
                    "Rain-fed",
                  ]}
                  value={form.water}
                  onChange={(v) => update("water", v)}
                />
                <Field
                  label="Previous crop (optional)"
                  value={form.previous}
                  onChange={(e) => update("previous", e.target.value)}
                />
              </>
            ) : (
              <>
                <Select
                  label="Growth stage"
                  options={["Seedling", "Vegetative", "Flowering", "Maturity"]}
                  value={form.stage}
                  onChange={(v) => update("stage", v)}
                />
                {fertilizer ? (
                  <Field label="Laboratory soil test information (optional)">
                    <textarea
                      value={form.lab}
                      onChange={(e) => update("lab", e.target.value)}
                      placeholder="Enter lab-tested pH / NPK values and testing date, if available."
                      rows={3}
                    />
                  </Field>
                ) : (
                  <Select
                    label="Irrigation method"
                    options={["Furrow", "Drip", "Sprinkler", "Flood"]}
                    value={form.method}
                    onChange={(v) => update("method", v)}
                  />
                )}
              </>
            )}
            <Button disabled={busy}>
              {busy
                ? "Preparing guidance…"
                : t(
                    cropPage
                      ? "Get recommendations"
                      : fertilizer
                        ? "Get fertilizer guidance"
                        : "Generate plan",
                  )}
              <ArrowUpRight size={17} />
            </Button>
          </form>
        </Card>
        <div className="advice-results">
          {!ready ? (
            <Card className="advice-empty">
              <span className="large-soft-icon">
                {cropPage ? (
                  <Sprout size={43} />
                ) : fertilizer ? (
                  <FlaskConical size={43} />
                ) : (
                  <Droplets size={43} />
                )}
              </span>
              <h2>
                {cropPage
                  ? "The right crop starts with the right questions."
                  : fertilizer
                    ? "Nourish your land with a little more understanding."
                    : "Every drop has a part to play."}
              </h2>
              <p>
                Complete the details to explore practical, clearly labelled
                rule-based guidance for your farm.
              </p>
              <div className="advice-empty-line" />
              <small>
                No laboratory measurements are inferred from photographs.
              </small>
            </Card>
          ) : (
            <>
              {cropPage ? (
                <>
                  {ranked.map((crop, i) => (
                    <Card className="crop-result" key={crop.name}>
                      <img
                        src={crop.image}
                        alt={`${crop.name} crop illustration`}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.src = photos.farmer;
                        }}
                      />
                      <div>
                        <Badge>#{i + 1} RECOMMENDED · ILLUSTRATIVE</Badge>
                        <h2>{t(crop.name)}</h2>
                        <p>
                          {form.season} · {t(form.soil)} soil
                        </p>
                        <div className="crop-properties">
                          <span>
                            <CalendarDays size={14} />
                            {form.season === "Rabi" ? "Nov – Apr" : "Apr – Oct"}
                          </span>
                          <span>
                            <Droplets size={14} />
                            {crop.name === "Rice" || crop.name === "Sugarcane"
                              ? "High"
                              : "Moderate"}{" "}
                            water
                          </span>
                        </div>
                        <p>
                          {i18n.language === "ur"
                            ? `${t(crop.name)} آپ کے منتخب موسم اور مٹی کے مطابق ایک مثالی انتخاب ہے۔ مقامی زرعی ماہر سے بوائی کے وقت، پانی اور نکاسی کی تصدیق کریں۔ ${form.previous ? `${form.previous} کے بعد فصل کی تبدیلی پر غور کریں۔` : ""}`
                            : `${crop.name} is an illustrative option based on your selected season and soil. Check local sowing calendars, irrigation access and drainage with an extension specialist.${form.previous ? ` Consider rotation after ${form.previous}.` : ""}`}
                        </p>
                        <div className="button-row">
                          <Go outline to="/farmer/fertilizer-advice">
                            Fertilizer advice
                            <ArrowUpRight size={14} />
                          </Go>
                          <Go outline to="/farmer/irrigation">
                            Irrigation guidance
                          </Go>
                        </div>
                      </div>
                    </Card>
                  ))}
                </>
              ) : fertilizer ? (
                <>
                  <Card>
                    <Badge>GENERAL NUTRIENT GUIDANCE</Badge>
                    <h2>Balanced nutrition for {t(form.crop)}.</h2>
                    <p>
                      No deficiencies or application quantities are inferred
                      from your image or soil class.
                    </p>
                    <div className="nutrient-grid">
                      {[
                        [
                          "N",
                          "Nitrogen",
                          "Supports green growth. Excess can increase lodging and environmental losses.",
                        ],
                        [
                          "P",
                          "Phosphorus",
                          "Supports root establishment. Use lab results to decide if supplementation is needed.",
                        ],
                        [
                          "K",
                          "Potassium",
                          "Supports water regulation and plant resilience. Check soil and irrigation water quality.",
                        ],
                      ].map(([symbol, title, text]) => (
                        <div key={symbol}>
                          <span>{symbol}</span>
                          <h3>{title}</h3>
                          <p>{text}</p>
                        </div>
                      ))}
                    </div>
                  </Card>
                  <div className="two-grid">
                    <Card>
                      <Leaf size={23} />
                      <h3>Organic options</h3>
                      <p>
                        Well-decomposed compost and suitable farmyard manure can
                        support soil structure. Verify quality and avoid fresh
                        manure near harvest.
                      </p>
                    </Card>
                    <Card>
                      <FlaskConical size={23} />
                      <h3>Application & safety</h3>
                      <p>
                        Review crop stage, soil moisture and weather. Wear
                        protection, protect watercourses and follow approved
                        product labels.
                      </p>
                    </Card>
                  </div>
                  <Notice>
                    Consult a qualified agronomist for nutrient quantities and
                    timing.{" "}
                    {form.lab
                      ? "Your lab information is saved as context; the planner does not interpret laboratory results."
                      : "A laboratory test is recommended before prescribing fertilizer."}
                  </Notice>
                </>
              ) : (
                <>
                  <Card>
                    <Badge>ADVISORY IRRIGATION PLAN</Badge>
                    <h2>A thoughtful watering window.</h2>
                    <p>{content}</p>
                    <div className="schedule">
                      {[
                        [
                          "Tomorrow · Early morning",
                          "Inspect root-zone moisture",
                          "Water only if field inspection confirms need.",
                        ],
                        [
                          "In 3 days · Morning",
                          "Review the forecast",
                          "Delay irrigation if meaningful rain is expected.",
                        ],
                        [
                          "In 7 days · Morning",
                          "Review crop response",
                          "Adjust to growth stage, drainage and field observations.",
                        ],
                      ].map(([date, title, text]) => (
                        <div key={date}>
                          <span>
                            <Droplets size={19} />
                          </span>
                          <div>
                            <small>{date}</small>
                            <h3>{title}</h3>
                            <p>{text}</p>
                          </div>
                          <Badge tone="neutral">Planned</Badge>
                        </div>
                      ))}
                    </div>
                  </Card>
                  <Notice tone="warning">
                    Rainfall can change this plan. Live weather is unavailable.
                    Check a live forecast and field moisture.
                  </Notice>
                </>
              )}
              <Card>
                <div className="button-row">
                  <Button
                    onClick={async () => {
                      if (
                        !(await saveRecommendation(
                          user!.id,
                          type,
                          `${type} · ${cropPage ? form.season : form.crop}`,
                          content,
                        ))
                      )
                        return;
                      toast("Recommendation saved to your reports.");
                    }}
                  >
                    <Check size={17} />
                    {t(
                      cropPage || fertilizer
                        ? "Save recommendation"
                        : "Save plan",
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      downloadReport(type, [
                        `Location: ${form.district}`,
                        `Farm size: ${form.acres} acres`,
                        `Soil: ${form.soil}`,
                        content,
                      ])
                    }
                  >
                    <Download size={17} />
                    {t("Download PDF")}
                  </Button>
                </div>
              </Card>
            </>
          )}
          <Notice>
            Recommendations are illustrative and advisory. Local field
            conditions and expert consultation should guide agricultural
            decisions.
          </Notice>
        </div>
      </div>
    </>
  );
}
