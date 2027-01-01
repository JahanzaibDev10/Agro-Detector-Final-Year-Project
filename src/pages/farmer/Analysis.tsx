import { DiseaseGuide } from "../../components/Guidance";
import { MOCK_MODE, request } from "../../services/api";
import { commit, updateAccount, json, refresh } from "../../services/workspace";
import { useState, useEffect } from "react";
import { useLocation, useNavigate, useParams, Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ScanLine,
  Leaf,
  Sun,
  Camera,
  Check,
  ArrowRight,
  ShieldCheck,
  Download,
  MapPin,
  Calendar,
  AlertTriangle,
  Info,
} from "lucide-react";
import {
  PageTitle,
  Card,
  Button,
  Go,
  Badge,
  Notice,
  Confidence,
  Select,
  Empty,
  Loading,
} from "../../components/ui";
import ImageUploader from "../../components/ImageUploader";
import { useApp } from "../../contexts/AppContext";
import { analysisService, db } from "../../services/data";
import { write, uid } from "../../services/storage";
import { downloadReport } from "../../utils/files";
import { soilClasses } from "../../data/seed";
export default function AnalysisPage() {
  const { pathname } = useLocation();
  const type = pathname.includes("soil") ? "soil" : "leaf";
  const { user, toast, online } = useApp();
  const [image, setImage] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const client = useQueryClient();
  const { t } = useTranslation();
  useEffect(() => {
    if (!busy) return;
    setProgress(5);
    const timer = setInterval(
      () => setProgress((p) => Math.min(p + 9, 94)),
      150,
    );
    return () => clearInterval(timer);
  }, [busy]);
  async function analyze() {
    if (!image || busy) return;
    setError("");
    if (!online) {
      const queue = db.queue();
      if (queue.filter((q) => q.owner === user!.id).length >= 5) {
        setError(
          "Your queue is full. A maximum of five analyses can be queued.",
        );
        return;
      }
      if (queue.some((q) => q.owner === user!.id && q.image === image)) {
        setError("This image is already queued.");
        return;
      }
      {
        if (
          !(await commit("queue", [
            ...queue,
            {
              id: uid(),
              owner: user!.id,
              type,
              image,
              date: new Date().toISOString(),
            },
          ]))
        )
          return;
      }
      toast("Analysis queued. Retry it from History when online.");
      setImage("");
      return;
    }
    setBusy(true);
    try {
      const r = await analysisService.analyze(user!.id, type, image);
      client.invalidateQueries({ queryKey: ["history"] });
      navigate(
        `/farmer/${type === "soil" ? "soil-analysis" : "disease-detection"}/result/${r.id}`,
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="A CLOSER LOOK AT YOUR FIELD"
        title={type === "soil" ? "Soil Analysis" : "Disease Detection"}
        description={
          type === "soil"
            ? "Good decisions start from the ground up. Let’s explore your soil."
            : "Healthy leaves, healthier possibilities. Take a closer look at your cotton crop."
        }
        action={
          <Badge tone="neutral">
            {MOCK_MODE
              ? "SIMULATED AI · RESEARCH PREVIEW"
              : "CNN · Not Connected"}
          </Badge>
        }
      />
      <div className="analysis-steps">
        <span className="active">
          <b>1</b> Capture & upload
        </span>
        <i />
        <span className={image ? "active" : ""}>
          <b>2</b> Review your image
        </span>
        <i />
        <span>
          <b>3</b> Explore insights
        </span>
      </div>
      <div className="analysis-grid">
        <Card>
          <div className="section-title">
            <h2>
              {type === "soil"
                ? "Let’s see your soil."
                : "Let’s see your cotton leaf."}
            </h2>
            {type === "soil" ? <ScanLine size={21} /> : <Leaf size={21} />}
          </div>
          <ImageUploader value={image} onChange={setImage} />
          {busy && (
            <div className="analysis-progress">
              <div>
                <ScanLine className="spin" size={17} />
                <strong>
                  {MOCK_MODE
                    ? "Preparing your simulated insights…"
                    : "Saving your image…"}
                </strong>
                <span>{progress}%</span>
              </div>
              <div className="progress">
                <span style={{ width: `${progress}%` }} />
              </div>
              <small>
                {MOCK_MODE
                  ? "Image quality → Demo classification → Advisory guidance"
                  : "Upload only · No prediction will be generated"}
              </small>
            </div>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          <div className="analysis-submit">
            <span>
              <ShieldCheck size={15} />{" "}
              {MOCK_MODE
                ? "Your image stays in this browser."
                : "Images are saved in your account. Offline queues last until you close or reload the page."}
            </span>
            <Button disabled={!image || busy} onClick={analyze}>
              {busy
                ? MOCK_MODE
                  ? "Analyzing…"
                  : "Saving your image…"
                : online
                  ? MOCK_MODE
                    ? t("Analyze image")
                    : "Save image"
                  : "Queue analysis"}
              <ArrowRight size={17} />
            </Button>
          </div>
        </Card>
        <div className="analysis-guidance">
          <Card>
            <span className="soft-icon">
              <Camera size={23} />
            </span>
            <h3>A clear image makes a good start.</h3>
            <p>A few simple tips for your photograph.</p>
            <ul className="photo-tips">
              <li>
                <Sun />
                <div>
                  <strong>Find natural light</strong>
                  <p>Avoid harsh shadows, flash and filters.</p>
                </div>
              </li>
              <li>
                <ScanLine />
                <div>
                  <strong>
                    {type === "soil"
                      ? "Fill the frame with soil"
                      : "Focus on one leaf"}
                  </strong>
                  <p>
                    {type === "soil"
                      ? "Remove stones and plant debris. Show a dry, representative surface."
                      : "Keep the leaf flat and include the whole surface. Avoid a busy background."}
                  </p>
                </div>
              </li>
              <li>
                <Camera />
                <div>
                  <strong>Keep it steady</strong>
                  <p>Make sure the texture and details are in focus.</p>
                </div>
              </li>
            </ul>
          </Card>
          <Notice>
            <Info size={19} />
            <div>
              <strong>A helpful starting point.</strong>
              <p>
                {type === "soil"
                  ? "A photograph cannot measure soil pH, NPK or chemical composition. Laboratory testing is essential for nutrient decisions."
                  : "Images alone cannot confirm a diagnosis. Ask a local agricultural expert before treatment. No pesticide dosages are prescribed."}
              </p>
            </div>
          </Notice>
        </div>
      </div>
      {type === "leaf" && !MOCK_MODE && <DiseaseGuide />}
    </>
  );
}
export function AnalysisResult() {
  const { id } = useParams();
  const { user, toast } = useApp();
  const { t } = useTranslation();
  const r = db.history().find((r) => r.id === id && r.owner === user!.id);
  const [manual, setManual] = useState("Loamy");
  if (!r)
    return (
      <Empty
        title="Result not found"
        description="This result may have been deleted or belongs to another account."
        action={<Go to="/farmer/history">History</Go>}
      />
    );
  const soil = r.type === "soil";
  if (!r.model || !r.prediction || r.confidence == null)
    return (
      <>
        <PageTitle
          title={soil ? "Soil Analysis" : "Disease Detection"}
          eyebrow="FIELD RECORD"
          description="Your image has been saved."
        />
        <div className="result-grid">
          <Card className="result-photo">
            <img src={r.image} alt="Your uploaded image" />
          </Card>
          <Card>
            <h2>{r.prediction || "Awaiting inference"}</h2>
            <Notice>
              TensorFlow CNN · Not Connected. No AI prediction or confidence
              score is available.
            </Notice>
            {soil && (
              <>
                <Select
                  label="Manual soil selection"
                  options={soilClasses}
                  value={manual}
                  onChange={setManual}
                />
                <Button
                  onClick={async () => {
                    try {
                      await request(
                        "/detections/" + r.id,
                        json("PATCH", { manual }),
                      );
                      await refresh();
                      toast("Manual soil selection saved.");
                    } catch (e) {
                      toast((e as Error).message);
                    }
                  }}
                >
                  Save manual classification
                </Button>
              </>
            )}
            <div className="button-row">
              <Go to="/farmer/history">History</Go>
              <Button
                onClick={() =>
                  downloadReport("Field record", [
                    r.location,
                    r.date,
                    r.prediction
                      ? "Manual selection: " + r.prediction
                      : "Awaiting inference",
                  ])
                }
              >
                Download PDF
              </Button>
            </div>
          </Card>
        </div>
      </>
    );
  const traits: Record<string, [string, string, string]> = {
    Sandy: [
      "Coarse and gritty texture; tends to drain quickly.",
      "Low water retention; inspect moisture more frequently.",
      "Cotton, maize and selected drought-tolerant crops where irrigation is suitable.",
    ],
    Clay: [
      "Fine particles; can compact and drain slowly.",
      "High water retention; avoid waterlogging and check field drainage.",
      "Rice where water is available; wheat with good drainage.",
    ],
    Loamy: [
      "Balanced texture with sand, silt and clay.",
      "Moderate water retention and generally good drainage.",
      "Wheat, cotton and maize depending on season and water availability.",
    ],
  };
  const data = traits[r.prediction] || traits.Loamy;
  const report = () =>
    downloadReport(`${soil ? "Soil" : "Cotton leaf"} analysis`, [
      `Record: ${r.id}`,
      `Date: ${new Date(r.date).toLocaleString()}`,
      `Location: ${r.location}`,
      `Prediction: ${r.prediction}`,
      r.model?.startsWith("Manual")
        ? "Manual selection — no AI confidence score"
        : `Confidence: ${r.confidence}% (illustrative)`,
      `Model: ${r.model}`,
      soil
        ? data.join("\n")
        : "Inspect symptoms and consult a local extension specialist before treatment.",
    ]);
  return (
    <>
      <PageTitle
        eyebrow="YOUR FIELD INSIGHT"
        title={soil ? "Soil analysis result" : "Cotton leaf analysis result"}
        description="A little more understanding. A thoughtful next step."
        action={
          <Button variant="outline" onClick={report}>
            <Download size={16} />
            {t("Download PDF")}
          </Button>
        }
      />
      <Notice tone="warning">
        Use laboratory tests and field inspection to confirm the result.
      </Notice>
      <div className="result-grid">
        <Card className="result-photo">
          <img src={r.image} alt="Your uploaded analysis image" />
          <div>
            <Badge>{soil ? "SOIL SAMPLE" : "COTTON LEAF SAMPLE"}</Badge>
            <span>
              <MapPin size={14} />
              {r.location}
            </span>
          </div>
        </Card>
        <Card className="result-main">
          <Badge>
            {MOCK_MODE ? "ANALYSIS COMPLETE · SIMULATED" : "ANALYSIS COMPLETE"}
          </Badge>
          <h2>{t(r.prediction)}</h2>
          <p>
            {soil
              ? "Predicted soil classification"
              : r.prediction === "Healthy"
                ? "Illustrative healthy leaf classification"
                : "Illustrative disease classification"}
          </p>
          {r.model?.startsWith("Manual") ? (
            <Badge tone="neutral">
              Manually selected · No AI confidence score
            </Badge>
          ) : (
            <Confidence value={r.confidence} />
          )}
          <div className="result-meta">
            <div>
              <span>{t("Model version")}</span>
              <strong>{r.model}</strong>
            </div>
            <div>
              <span>{t("Date")}</span>
              <strong>{new Date(r.date).toLocaleString()}</strong>
            </div>
            <div>
              <span>{t("Location")}</span>
              <strong>{r.location}, Punjab</strong>
            </div>
          </div>
          <div className="button-row">
            <Button
              variant="outline"
              onClick={async () => {
                {
                  if (
                    !(await commit(
                      "history",
                      db
                        .history()
                        .map((a) =>
                          a.id === r.id ? { ...a, saved: true } : a,
                        ),
                    ))
                  )
                    return;
                }
                toast("Result saved to your history.");
              }}
            >
              <Check size={16} />
              Save result
            </Button>
            <Go
              outline
              to={`/farmer/${soil ? "soil-analysis" : "disease-detection"}`}
            >
              <Camera size={16} />
              {t("Retake image")}
            </Go>
          </div>
        </Card>
      </div>
      {r.confidence < 60 && (
        <Card>
          <Notice tone="warning">
            <AlertTriangle /> Low confidence. Retake in better light or manually
            select a soil type after expert review.
          </Notice>
          {soil && (
            <div className="button-row">
              <Select
                label="Manual soil selection"
                options={soilClasses}
                value={manual}
                onChange={setManual}
              />
              <Button
                onClick={async () => {
                  {
                    if (
                      !(await commit(
                        "history",
                        db.history().map((a) =>
                          a.id === r.id
                            ? {
                                ...a,
                                prediction: manual,
                                model: "Manual selection (not AI)",
                                confidence: 100,
                              }
                            : a,
                        ),
                      ))
                    )
                      return;
                  }
                  toast("Manual soil selection saved.");
                }}
              >
                Save manual selection
              </Button>
            </div>
          )}
        </Card>
      )}
      <div className="three-grid">
        {soil ? (
          <>
            <Card>
              <h3>Soil characteristics</h3>
              <p>{data[0]}</p>
              <Badge tone="neutral">Visual classification only</Badge>
            </Card>
            <Card>
              <h3>Water retention</h3>
              <p>{data[1]}</p>
              <Link className="text-link" to="/farmer/irrigation">
                View irrigation guidance <ArrowRight size={15} />
              </Link>
            </Card>
            <Card>
              <h3>Suitable crops</h3>
              <p>{data[2]}</p>
              <Link className="text-link" to="/farmer/crop-recommendation">
                Explore crops <ArrowRight size={15} />
              </Link>
            </Card>
          </>
        ) : (
          <>
            <Card>
              <h3>Possible symptoms</h3>
              <p>
                {r.prediction === "Healthy"
                  ? "Even coloration with no obvious lesions in this example."
                  : r.prediction.includes("Curl")
                    ? "Curling, thickened veins, yellowing and stunted growth may occur."
                    : r.prediction.includes("Blight")
                      ? "Angular, water-soaked leaf lesions may darken over time."
                      : "Brown circular spots, sometimes with concentric rings, may develop."}
              </p>
            </Card>
            <Card>
              <h3>Prevention</h3>
              <p>
                Inspect plants regularly, use clean planting material, manage
                field hygiene and record how symptoms spread.
              </p>
            </Card>
            <Card>
              <h3>Treatment guidance</h3>
              <p>
                Confirm the diagnosis with a local extension expert. Remove
                heavily affected debris when advised. Follow locally approved
                labels and protective practices; this prototype provides no
                pesticide dosage.
              </p>
            </Card>
          </>
        )}
      </div>
      <Card>
        <h3>Your next step</h3>
        <div className="button-row">
          <Go to={`/farmer/chatbot?context=${r.id}`}>
            {t("Ask Agro Assistant")}
            <ArrowRight size={16} />
          </Go>
          <Go outline to="/farmer/fertilizer-advice">
            {t("Fertilizer Advice")}
          </Go>
          <Go outline to="/farmer/history">
            {t("History")}
          </Go>
        </div>
      </Card>
      <Notice>
        Image-based classification is advisory. Laboratory testing and qualified
        field inspection remain essential.
      </Notice>
    </>
  );
}
