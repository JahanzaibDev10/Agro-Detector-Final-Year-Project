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
import { db } from "../../services/mock";
export default function AdminDashboard() {
  const farmers = db.users().filter((u) => u.role === "farmer");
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
          <Badge>ADMINISTRATION · DEMONSTRATION</Badge>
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
      <NoticeLine />
      <div className="stats-grid">
        <Stat
          label="Registered farmers"
          value={String(farmers.length)}
          detail="demo"
          icon={<Users size={21} />}
          change={`${farmers.filter((u) => u.status === "Active").length} active · ${farmers.filter((u) => u.status === "Suspended").length} suspended`}
        />
        <Stat
          label="Soil analyses"
          value={String(db.history().filter((r) => r.type === "soil").length)}
          icon={<ScanLine size={21} />}
          change="Locally saved demo records"
        />
        <Stat
          label="Cotton leaf scans"
          value={String(db.history().filter((r) => r.type === "leaf").length)}
          icon={<Leaf size={21} />}
          change="Locally saved demo records"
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
            action={<Badge tone="neutral">ILLUSTRATIVE TREND</Badge>}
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
          <p className="chart-caption">
            Illustrative class proportions · not measured research data
          </p>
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
                <Badge>Demo</Badge>
              </div>
            ))}
          <p className="muted">Promotion and evaluation are simulated.</p>
        </Card>
        <Card>
          <SectionTitle title="System overview" to="/admin/system-health" />
          {[
            "Frontend",
            "Mock database",
            "Inference adapter",
            "Weather adapter",
          ].map((s, i) => (
            <div className="detail-row" key={s}>
              <span>{s}</span>
              <Badge tone={i < 2 ? "green" : "amber"}>
                {i < 2 ? "Demo ready" : "Not connected"}
              </Badge>
            </div>
          ))}
        </Card>
      </div>
      <div className="two-grid">
        <Card>
          <SectionTitle title="Disease class distribution" />
          <Distribution
            data={[
              { name: "Healthy", value: 40 },
              { name: "Leaf Curl", value: 30 },
              { name: "Blight", value: 20 },
              { name: "Leaf Spot", value: 10 },
            ]}
          />
          <p className="chart-caption">Illustrative class proportions</p>
        </Card>
        <Card>
          <SectionTitle title="User growth" />
          <TrendChart bar />
          <p className="chart-caption">Illustrative registrations by day</p>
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
          {db
            .audit()
            .slice(0, 4)
            .map((a) => (
              <div className="activity-row" key={a.id}>
                <Activity size={17} />
                <div>
                  <strong>{a.action}</strong>
                  <p>
                    {a.target} · {new Date(a.date).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          {!db.audit().length && (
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
