import { commit, updateAccount, json, refresh } from "../../services/workspace";
import { Health } from "../../components/Health";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Activity, Download, Check, Star } from "lucide-react";
import {
  PageTitle,
  Card,
  Button,
  Select,
  Field,
  Badge,
  SearchInput,
  Pagination,
  Empty,
  Notice,
  Modal,
} from "../../components/ui";
import { TrendChart, Distribution } from "../../components/Charts";
import { db, audit } from "../../services/data";
import { write } from "../../services/storage";
import { useApp } from "../../contexts/AppContext";
import { downloadReport, downloadCSV } from "../../utils/files";
export default function Monitoring() {
  const path = useLocation().pathname.split("/").pop()!;
  const { toast } = useApp();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState("");
  if (path === "system-health") return <Health />;
  const titles: Record<string, string> = {
    feedback: "Feedback",
    reports: "Reports",
    analytics: "Analytics",
    "audit-logs": "Audit Logs",
    "system-health": "System Health",
  };
  const inDate = (date: string) =>
    (!from || date.slice(0, 10) >= from) && (!to || date.slice(0, 10) <= to);
  const logs = db
    .audit()
    .filter(
      (a) =>
        `${a.action} ${a.target} ${a.admin}`
          .toLowerCase()
          .includes(search.toLowerCase()) && inDate(a.date),
    );
  const feedback = db
    .feedback()
    .filter(
      (f) =>
        `${f.content} ${f.name}`.toLowerCase().includes(search.toLowerCase()) &&
        (filter === "All" || f.status === filter) &&
        inDate(f.date),
    );
  const detail = feedback.find((f) => f.id === view);
  const reportData = db.history().filter((r) => inDate(r.date));
  const reportRows: Record<string, unknown>[] =
    filter === "User activity"
      ? db
          .users()
          .filter((u) => u.role === "farmer" && inDate(u.created))
          .map((u) => ({ ...u }))
      : filter === "Dataset statistics"
        ? db
            .dataset()
            .filter((d) => inDate(d.date))
            .map(({ image, ...d }) => d)
        : filter === "Model evaluation"
          ? db
              .models()
              .filter((m) => inDate(m.date))
              .map((m) => ({ ...m }))
          : filter === "Soil distribution" || filter === "Disease distribution"
            ? Object.entries(
                reportData
                  .filter(
                    (r) =>
                      !!r.prediction &&
                      r.type ===
                        (filter === "Soil distribution" ? "soil" : "leaf"),
                  )
                  .reduce<Record<string, number>>(
                    (acc, r) => ({
                      ...acc,
                      [r.prediction!]: (acc[r.prediction!] || 0) + 1,
                    }),
                    {},
                  ),
              ).map(([label, count]) => ({ label, count }))
            : reportData.map(({ image, ...r }) => r);
  const exportRows =
    path === "audit-logs"
      ? logs.map((a) => ({ ...a }))
      : path === "feedback"
        ? feedback.map((f) => ({ ...f }))
        : reportRows;
  return (
    <>
      <PageTitle
        eyebrow="PLATFORM OPERATIONS"
        title={titles[path]}
        description="A little transparency behind a growing platform."
        action={
          <div className="button-row">
            <Button
              variant="outline"
              onClick={() => downloadCSV(`agro-${path}.csv`, exportRows)}
            >
              <Download size={16} />
              CSV export
            </Button>
            <Button
              onClick={() =>
                downloadReport(titles[path], [
                  `Date range: ${from || "All"} — ${to || "All"}`,
                  `Records: ${exportRows.length}`,
                  ...exportRows.slice(0, 50).map((r) => JSON.stringify(r)),
                ])
              }
            >
              <Download size={16} />
              PDF export
            </Button>
          </div>
        }
      />
      <Card>
        <div className="filter-bar">
          {(path === "feedback" || path === "audit-logs") && (
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder={
                path === "feedback" ? "Search feedback" : "Search audit logs"
              }
            />
          )}
          <Field
            label="From"
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
          <Field
            label="To"
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
          {path === "feedback" && (
            <Select
              label="Review status"
              options={["All", "Pending", "Reviewed", "Resolved"]}
              value={filter}
              onChange={(v) => {
                setFilter(v);
                setPage(1);
              }}
            />
          )}
          {(path === "reports" || path === "analytics") && (
            <Select
              label="Report category"
              options={[
                "All",
                "User activity",
                "Analysis usage",
                "Soil distribution",
                "Disease distribution",
                "Dataset statistics",
                "Model evaluation",
              ]}
              value={filter}
              onChange={setFilter}
            />
          )}
        </div>
      </Card>
      {path === "audit-logs" && (
        <Card>
          {logs.length ? (
            <>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>ADMINISTRATOR</th>
                      <th>ACTION</th>
                      <th>TARGET</th>
                      <th>TIMESTAMP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.slice((page - 1) * 6, page * 6).map((a) => (
                      <tr key={a.id}>
                        <td>{a.admin}</td>
                        <td>{a.action}</td>
                        <td>{a.target}</td>
                        <td>{new Date(a.date).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} total={logs.length} onChange={setPage} />
            </>
          ) : (
            <Empty
              title="No audit events yet"
              description="Administrative changes are automatically recorded here."
            />
          )}
        </Card>
      )}
      {path === "feedback" && (
        <>
          <div className="two-grid">
            <Card>
              <h3>Rating distribution</h3>
              {[5, 4, 3, 2, 1].map((n) => (
                <div className="rating-row" key={n}>
                  <span>{n} ★</span>
                  <div className="progress">
                    <span
                      style={{
                        width: `${db.feedback().length ? (db.feedback().filter((f) => f.rating === n).length / db.feedback().length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <strong>
                    {db.feedback().filter((f) => f.rating === n).length}
                  </strong>
                </div>
              ))}
            </Card>
            <Card>
              <h3>Community feedback</h3>
              <div className="large-value">{db.feedback().length}</div>
              <p>Submitted responses.</p>
              <Badge>
                {db.feedback().filter((f) => f.status === "Pending").length}{" "}
                awaiting review
              </Badge>
            </Card>
          </div>
          <Card>
            {feedback.length ? (
              <>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>FARMER</th>
                        <th>RATING</th>
                        <th>FEEDBACK</th>
                        <th>TYPE</th>
                        <th>STATUS</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {feedback.slice((page - 1) * 6, page * 6).map((f) => (
                        <tr key={f.id}>
                          <td>{f.name}</td>
                          <td className="stars">{"★".repeat(f.rating)}</td>
                          <td>{f.content.slice(0, 65)}</td>
                          <td>{f.type}</td>
                          <td>
                            <Badge>{f.status}</Badge>
                          </td>
                          <td>
                            <Button
                              variant="ghost"
                              onClick={() => setView(f.id)}
                            >
                              Review
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={page}
                  total={feedback.length}
                  onChange={setPage}
                />
              </>
            ) : (
              <Empty
                title="No feedback yet"
                description="Farmer submissions appear here for review."
              />
            )}
          </Card>
          <Modal
            open={!!view}
            onClose={() => setView("")}
            title="Review farmer feedback"
          >
            {detail && (
              <>
                <p>
                  <strong>{detail.name}</strong> · {"★".repeat(detail.rating)}
                </p>
                <p>{detail.content}</p>
                <p>
                  Type: {detail.type} · Linked analysis: {detail.analysis}
                </p>
                <Select
                  label="Review status"
                  options={["Pending", "Reviewed", "Resolved"]}
                  value={detail.status}
                  onChange={async (v) => {
                    {
                      if (
                        !(await commit(
                          "feedback",
                          db
                            .feedback()
                            .map((f) =>
                              f.id === view ? { ...f, status: v } : f,
                            ),
                        ))
                      )
                        return;
                    }
                    audit("Reviewed farmer feedback", view);
                    toast("Feedback review status saved.");
                  }}
                />
              </>
            )}
          </Modal>
        </>
      )}
      {(path === "reports" || path === "analytics") && (
        <>
          <Notice>
            Charts use recorded activity. Selected category: {filter}.
          </Notice>
          <div className="stats-grid">
            {[
              [
                "Registered farmers",
                db.users().filter((u) => u.role === "farmer").length,
              ],
              ["Analysis records", reportData.length],
              ["Dataset images", db.dataset().length],
              ["Model versions", db.models().length],
            ].map(([label, n]) => (
              <Card key={label}>
                <p>{label}</p>
                <div className="large-value">{n}</div>
                <Badge tone="neutral">TOTAL</Badge>
              </Card>
            ))}
          </div>
          {["All", "User activity", "Analysis usage"].includes(filter) && (
            <div className="two-grid">
              <Card>
                <h2>Analysis usage trends</h2>
                <TrendChart />
              </Card>
              <Card>
                <h2>User growth</h2>
                <TrendChart bar />
              </Card>
            </div>
          )}
          <div className="two-grid">
            {["All", "Soil distribution"].includes(filter) && (
              <Card>
                <h2>Soil distribution</h2>
                <Distribution />
              </Card>
            )}
            {["All", "Disease distribution"].includes(filter) && (
              <Card>
                <h2>Disease distribution</h2>
                <Distribution kind="leaf" />
              </Card>
            )}
          </div>
          {["All", "Dataset statistics", "Model evaluation"].includes(
            filter,
          ) && (
            <div className="two-grid">
              <Card>
                <h2>Dataset statistics</h2>
                <div className="detail-row">
                  <span>Local images</span>
                  <strong>
                    {
                      db
                        .dataset()
                        .filter((d) => d.source === "Local collection").length
                    }
                  </strong>
                </div>
                <div className="detail-row">
                  <span>Demonstration placeholders</span>
                  <strong>
                    {
                      db
                        .dataset()
                        .filter((d) => d.source === "Demonstration placeholder")
                        .length
                    }
                  </strong>
                </div>
                <div className="detail-row">
                  <span>Approved images</span>
                  <strong>
                    {db.dataset().filter((d) => d.review === "Approved").length}
                  </strong>
                </div>
              </Card>
              <Card>
                <h2>Model evaluation</h2>
                {db.models().map((m) => (
                  <div className="detail-row" key={m.id}>
                    <span>
                      {m.name} {m.version}
                    </span>
                    <Badge>{m.accuracy}%</Badge>
                  </div>
                ))}
              </Card>
            </div>
          )}
        </>
      )}
    </>
  );
}
