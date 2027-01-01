import { MOCK_MODE, request } from "../../services/api";
import { commit, updateAccount, json, refresh } from "../../services/workspace";
import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  BrainCircuit,
  ArrowUpRight,
  Check,
  Archive,
  GitCompare,
  FlaskConical,
} from "lucide-react";
import {
  PageTitle,
  Card,
  Button,
  Badge,
  Select,
  Notice,
  Confirm,
  Go,
  Empty,
} from "../../components/ui";
import { ModelChart } from "../../components/Charts";
import { db, audit } from "../../services/data";
import { write } from "../../services/storage";
import { useApp } from "../../contexts/AppContext";
export default function Models() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const { toast } = useApp();
  const [type, setType] = useState(
    pathname.endsWith("/soil")
      ? "Soil"
      : pathname.endsWith("/disease")
        ? "Cotton"
        : "All",
  );
  const [compare, setCompare] = useState(false);
  const [action, setAction] = useState<{ id: string; status: string } | null>(
    null,
  );
  const all = db.models();
  const model = all.find((m) => m.id === id);
  const list = all.filter((m) => type === "All" || m.name.startsWith(type));
  const rows = model ? [model] : list;
  return (
    <>
      <PageTitle
        eyebrow="RESPONSIBLE AI / MODEL REGISTRY"
        title={model ? model.name : "AI Models"}
        description="Transparent versions. Traceable datasets. Thoughtful evaluation."
        action={
          <Button variant="outline" onClick={() => setCompare(!compare)}>
            <GitCompare size={16} />
            {compare ? "Hide comparison" : "Compare versions"}
          </Button>
        }
      />
      {!MOCK_MODE ? (
        <Notice>Registry metadata only. TensorFlow CNN · Not Connected.</Notice>
      ) : (
        <Notice tone="warning">
          All metrics below are illustrative values, not measured model
          performance. Training, evaluation and promotion are simulated. No
          inference model is connected.
        </Notice>
      )}
      <div className="three-grid">
        <Card>
          <Badge>PROJECT TARGET</Badge>
          <h3>Soil accuracy ≥ 85%</h3>
          <p>Target only · actual result not yet available</p>
        </Card>
        <Card>
          <Badge>PROJECT TARGET</Badge>
          <h3>Soil macro F1 ≥ 0.80</h3>
          <p>Target only · actual result not yet available</p>
        </Card>
        <Card>
          <Badge>PROJECT TARGET</Badge>
          <h3>Cotton accuracy ≥ 85%</h3>
          <p>Target only · actual result not yet available</p>
        </Card>
      </div>
      {!model && !id && (
        <div className="filter-bar">
          <Select
            label="Model family"
            options={["All", "Soil", "Cotton"]}
            value={type}
            onChange={setType}
          />
          <Badge tone="neutral">
            STATES: DRAFT · TRAINING · EVALUATED · ACTIVE · RETIRED · FAILED
          </Badge>
        </div>
      )}
      {id && !model ? (
        <Empty
          title="Model not found"
          description="Choose a version from the model registry."
          action={<Go to="/admin/models">Model registry</Go>}
        />
      ) : (
        <div className="model-grid">
          {rows.map((m) => (
            <Card className="model-card" key={m.id}>
              <div className="model-card-head">
                <span className="soft-icon">
                  <BrainCircuit size={26} />
                </span>
                <Badge tone={m.status === "Active" ? "green" : "neutral"}>
                  {m.status}
                </Badge>
              </div>
              <h2>{m.name}</h2>
              <p>
                {m.version} · Dataset: {m.dataset}
              </p>
              <p>Registry date · {m.date}</p>
              <div className="model-metrics">
                {[
                  ["Accuracy", `${m.accuracy}%`],
                  ["Precision", `${m.precision}%`],
                  ["Recall", `${m.recall}%`],
                  ["F1 score", m.f1],
                ].map(([label, value]) => (
                  <div key={label}>
                    <strong>{value}</strong>
                    <small>{label}</small>
                  </div>
                ))}
              </div>
              <div className="button-row">
                <Go outline to={`/admin/models/${m.id}`}>
                  View details
                  <ArrowUpRight size={15} />
                </Go>
                <Button
                  disabled={m.status === "Active"}
                  onClick={() => setAction({ id: m.id, status: "Active" })}
                >
                  <Check size={16} />
                  {MOCK_MODE ? "Simulate promotion" : "Mark active in registry"}
                </Button>
                <Button
                  variant="ghost"
                  disabled={m.status === "Retired"}
                  onClick={() => setAction({ id: m.id, status: "Retired" })}
                >
                  <Archive size={16} />
                  Retire
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {!MOCK_MODE && !rows.length && <Card>No registered models.</Card>}
      {!MOCK_MODE && compare && all.length > 0 && (
        <Card>
          <ModelChart models={all} />
        </Card>
      )}
      {MOCK_MODE && (model || compare) && (
        <>
          <div className="two-grid">
            <Card>
              <h2>
                {compare ? "Version comparison" : "Training & validation loss"}
              </h2>
              <Badge tone="neutral">ILLUSTRATIVE CHART</Badge>
              <ModelChart models={compare ? all : undefined} />
              {compare && (
                <table>
                  <thead>
                    <tr>
                      <th>VERSION</th>
                      <th>ACCURACY (DEMO)</th>
                      <th>F1 (DEMO)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {all.map((m) => (
                      <tr key={m.id}>
                        <td>{m.version}</td>
                        <td>{m.accuracy}%</td>
                        <td>{m.f1}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
            <Card>
              <h2>Training configuration</h2>
              {[
                ["Architecture", "TensorFlow CNN (planned)"],
                ["Input shape", "224 × 224 × 3"],
                ["Epochs", "30 (illustrative)"],
                ["Batch size", "32 (illustrative)"],
                ["Optimizer", "Adam (illustrative)"],
                ["Training loss", "0.24 (illustrative)"],
                ["Validation loss", "0.31 (illustrative)"],
                ["Split", "70% / 15% / 15% (illustrative)"],
              ].map(([k, v]) => (
                <div key={k} className="detail-row">
                  <span>{k}</span>
                  <strong>{v}</strong>
                </div>
              ))}
            </Card>
          </div>
          <div className="two-grid">
            <Card>
              <h2>Confusion matrix · illustrative</h2>
              <div
                className="confusion-matrix"
                style={{
                  gridTemplateColumns: `repeat(${model?.name.startsWith("Cotton") ? 5 : 4},1fr)`,
                }}
              >
                <span />
                {(model?.name.startsWith("Cotton")
                  ? ["Healthy", "Leaf Curl", "Blight", "Leaf Spot"]
                  : ["Sandy", "Clay", "Loamy"]
                ).map((label) => (
                  <b key={label}>{label}</b>
                ))}
                {(model?.name.startsWith("Cotton")
                  ? ["Healthy", "Leaf Curl", "Blight", "Leaf Spot"]
                  : ["Sandy", "Clay", "Loamy"]
                ).map((label, i) => (
                  <MatrixRow
                    key={label}
                    label={label}
                    values={
                      model?.name.startsWith("Cotton")
                        ? [
                            [41, 2, 1, 2],
                            [2, 38, 3, 2],
                            [1, 2, 44, 1],
                            [2, 1, 3, 39],
                          ][i]
                        : [
                            [41, 3, 2],
                            [4, 38, 3],
                            [2, 3, 44],
                          ][i]
                    }
                  />
                ))}
              </div>
              <p>No model was evaluated to produce these numbers.</p>
            </Card>
            <Card>
              <h2>Class-level metrics · illustrative</h2>
              <table>
                <thead>
                  <tr>
                    <th>CLASS</th>
                    <th>PRECISION</th>
                    <th>RECALL</th>
                    <th>F1</th>
                  </tr>
                </thead>
                <tbody>
                  {(model?.name.startsWith("Cotton")
                    ? ["Healthy", "Leaf Curl", "Blight", "Leaf Spot"]
                    : ["Sandy", "Clay", "Loamy"]
                  ).map((c, i) => (
                    <tr key={c}>
                      <td>{c}</td>
                      <td>{(0.89 - i * 0.01).toFixed(2)}</td>
                      <td>{(0.88 - i * 0.01).toFixed(2)}</td>
                      <td>{(0.88 - i * 0.01).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </>
      )}
      <Confirm
        open={!!action}
        title={`Confirm ${action?.status === "Active" ? "model promotion" : "model retirement"}?`}
        description="Only the model registry will change. No real model is deployed or trained. This action is recorded in audit logs."
        onClose={() => setAction(null)}
        onConfirm={async () => {
          if (!action) return;
          const target = all.find((m) => m.id === action.id)!;
          {
            if (
              !(await commit(
                "models",
                all.map((m) =>
                  m.id === action.id
                    ? { ...m, status: action.status }
                    : action.status === "Active" &&
                        m.name === target.name &&
                        m.status === "Active"
                      ? { ...m, status: "Retired" }
                      : m,
                ),
              ))
            )
              return;
          }
          audit(
            `Simulated model ${action.status === "Active" ? "promotion" : "retirement"}`,
            target.version,
          );
          toast(MOCK_MODE ? "Mock model registry updated." : "Model registry updated.");
        }}
      />
    </>
  );
}
function MatrixRow({ label, values }: { label: string; values: number[] }) {
  return (
    <>
      <b>{label}</b>
      {values.map((v, i) => (
        <span
          key={i}
          style={{ background: `rgba(45,112,63,${v / 60 + 0.05})` }}
        >
          {v}
        </span>
      ))}
    </>
  );
}
