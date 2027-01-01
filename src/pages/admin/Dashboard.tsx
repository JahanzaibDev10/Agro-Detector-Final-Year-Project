import { useEffect } from "react";
import { refresh } from "../../services/workspace";
import { Health } from "../../components/Health";
import { Totals } from "./Operations";
import { MOCK_MODE } from "../../services/api";
import { Link } from "react-router-dom";
import {
  Users,
  ScanLine,
  Leaf,
  Images,
  ArrowUpRight,
  Database,
  BrainCircuit,
  Activity,
  CheckCircle2,
  MessageSquare,
} from "lucide-react";
import {
  PageTitle,
  Card,
  Stat,
  Badge,
  SectionTitle,
  Go,
} from "../../components/ui";
import { TrendChart, Distribution } from "../../components/Charts";
import { db } from "../../services/data";
export default function AdminDashboard() {
  useEffect(() => {
    if (!MOCK_MODE)
      refresh().catch((e) =>
        window.dispatchEvent(
          new CustomEvent("agro:error", { detail: e.message }),
        ),
      );
  }, []);
  const farmers = db.users().filter((u) => u.role === "farmer");
  const actions = db
    .audit()
    .filter((a) => MOCK_MODE || a.actor_role === "admin");
  const data = db.dataset();
  const models = db.models();
  return (
    <>
      <PageTitle
        eyebrow="RESEARCH OPERATIONS / F26CS070"
        title="A growing platform. A clearer picture."
        description="Your research, data and community — connected in one workspace."
        action={
          <Go to="/admin/datasets/upload">
            <Images size={17} />
            Upload dataset images
            <ArrowUpRight size={16} />
          </Go>
        }
      />
      <div className="admin-banner">
        <div>
          <Badge>ADMINISTRATION</Badge>
          <h2>
            Good research starts
            <br />
            with well-cared-for data.
          </h2>
          <p>
            Review your datasets, support your farmers and keep your models
            accountable.
          </p>
          <Link to="/admin/datasets">
            Explore dataset workspace <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="admin-banner-art">
          <Database size={83} />
          <span>
            <Leaf size={30} />
          </span>
        </div>
      </div>
      {MOCK_MODE ? (
        <NoticeLine />
      ) : (
        <>
          <Totals />
          <Card>
            <SectionTitle title="Recent detections" to="/admin/detections" />
            {!db.history().length && (
              <p>No detections yet. Saved uploads will appear here.</p>
            )}
            {db
              .history()
              .slice(0, 4)
              .map((r) => (
                <div key={r.id} className="activity-row">
                  <ScanLine size={18} />
                  <div>
                    <strong>
                      {r.type} · {r.prediction || "Awaiting inference"}
                      {r.confidence != null ? " · " + r.confidence + "%" : ""}
                    </strong>
                    <p>
                      {db.users().find((u) => u.id === r.owner)?.name ||
                        r.owner}{" "}
                      · {new Date(r.date).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
          </Card>
        </>
      )}
      <div className="stats-grid">
        <Stat
          label="Registered farmers"
          value={String(farmers.length)}
          detail="users"
          icon={<Users size={21} />}
          change={`${farmers.filter((u) => u.status === "Active").length} active · ${farmers.filter((u) => u.status === "Suspended").length} suspended`}
        />
        <Stat
          label="Soil analyses"
          value={String(db.history().filter((r) => r.type === "soil").length)}
          icon={<ScanLine size={21} />}
          change="Saved records"
        />
        <Stat
          label="Cotton leaf scans"
          value={String(db.history().filter((r) => r.type === "leaf").length)}
          icon={<Leaf size={21} />}
          change="Saved records"
        />
        <Stat
          label="Dataset images"
          value={String(data.length)}
          icon={<Images size={21} />}
          change={`${data.filter((d) => d.source === "Local collection").length} local · ${data.filter((d) => d.source !== "Local collection").length} demo / supplementary`}
        />
      </div>
      <div className="dashboard-middle">
        <Card>
          <SectionTitle
            title="Analysis activity"
            action={<Badge tone="neutral">LAST 7 DAYS</Badge>}
          />
          <div className="chart-summary">
            <strong>
              A little more insight,
              <br />
              <span>day by day.</span>
            </strong>
            <span>Soil & cotton leaf analyses</span>
          </div>
          <TrendChart />
        </Card>
        <Card>
          <SectionTitle title="Soil class distribution" />
          <Distribution />
          <p className="chart-caption">Classified records only</p>
        </Card>
      </div>
      <div className="three-grid">
        <Card>
          <SectionTitle title="Dataset readiness" to="/admin/datasets" />
          {[
            ["Approved", data.filter((d) => d.review === "Approved").length],
            [
              "Pending review",
              data.filter((d) => d.review === "Pending").length,
            ],
            ["Dataset versions", new Set(data.map((d) => d.version)).size],
            [
              "Genuine local images",
              data.filter((d) => d.source === "Local collection").length,
            ],
          ].map(([label, value]) => (
            <div className="detail-row" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </Card>
        <Card>
          <SectionTitle title="Active models" to="/admin/models" />
          {models
            .filter((m) => m.status === "Active")
            .map((m) => (
              <div className="model-mini" key={m.id}>
                <span className="soft-icon">
                  <BrainCircuit size={19} />
                </span>
                <div>
                  <strong>{m.name}</strong>
                  <small>{m.version}</small>
                </div>
                <Badge>Registry</Badge>
              </div>
            ))}
          <p className="muted">Inference service · Not Connected</p>
        </Card>
        <Card>
          <SectionTitle title="System overview" to="/admin/system-health" />
          <Health compact />
        </Card>
      </div>
      <div className="two-grid">
        <Card>
          <SectionTitle title="Disease class distribution" />
          <Distribution kind="leaf" />
          <p className="chart-caption">Classified records only</p>
        </Card>
        <Card>
          <SectionTitle title="User growth" />
          <TrendChart bar />
          <p className="chart-caption">Registrations by day</p>
        </Card>
      </div>
      <div className="two-grid">
        <Card>
          <SectionTitle title="Recent feedback" to="/admin/feedback" />
          {db
            .feedback()
            .slice(0, 3)
            .map((f) => (
              <div className="activity-row" key={f.id}>
                <MessageSquare size={18} />
                <div>
                  <strong>
                    {f.name} · {"★".repeat(f.rating)}
                  </strong>
                  <p>{f.content}</p>
                </div>
              </div>
            ))}
          {!db.feedback().length && (
            <p>No farmer feedback yet. Submitted feedback will appear here.</p>
          )}
        </Card>
        <Card>
          <SectionTitle
            title="Recent administrative activity"
            to="/admin/audit-logs"
          />
          {actions.slice(0, 4).map((a) => (
            <div className="activity-row" key={a.id}>
              <Activity size={17} />
              <div>
                <strong>{a.action}</strong>
                <p>
                  {a.admin} · {a.target} · {new Date(a.date).toLocaleString()}
                </p>
              </div>
            </div>
          ))}
          {!actions.length && (
            <p>
              No administrative actions yet. Changes are recorded automatically.
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
function NoticeLine() {
  return (
    <div className="dashboard-note">
      <CheckCircle2 size={16} />
      <span>
        All statistics and charts are demonstration data. No model training or
        external service is connected.
      </span>
    </div>
  );
}
