import { MOCK_MODE, request } from "../../services/api";
import { commit, updateAccount, json, refresh } from "../../services/workspace";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Trash2,
  ArrowUpRight,
  RefreshCw,
  FileText,
} from "lucide-react";
import {
  PageTitle,
  Card,
  Select,
  Field,
  Button,
  Badge,
  SearchInput,
  Pagination,
  Empty,
  Confirm,
  Go,
  Notice,
  Skeleton,
} from "../../components/ui";
import { useApp } from "../../contexts/AppContext";
import { analysisService, db } from "../../services/data";
import { write } from "../../services/storage";
import { downloadReport } from "../../utils/files";
export function filterHistory<
  T extends { prediction: string | null; type: string; date: string },
>(items: T[], search: string, type: string, from: string, to: string) {
  return items.filter(
    (r) =>
      (r.prediction || "Awaiting inference")
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (type === "All" || r.type === type) &&
      (!from || r.date.slice(0, 10) >= from) &&
      (!to || r.date.slice(0, 10) <= to),
  );
}
export default function History() {
  const { user, toast, online, version } = useApp();
  const reports = useLocation().pathname.includes("reports");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState("");
  const [retrying, setRetrying] = useState(false);
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["history", user!.id, version],
    queryFn: () => analysisService.list(user!.id),
  });
  const records = filterHistory(query.data || [], search, type, from, to);
  const recommendations = db
    .recommendations()
    .filter((r) => r.owner === user!.id);
  const queued = db.queue().filter((q) => q.owner === user!.id);
  async function retry() {
    setRetrying(true);
    try {
      for (const q of queued) {
        await analysisService.analyze(user!.id, q.type, q.image);
        {
          if (
            !(await commit(
              "queue",
              db.queue().filter((a) => a.id !== q.id),
            ))
          )
            return;
        }
      }
      await client.invalidateQueries({ queryKey: ["history"] });
      toast(MOCK_MODE ? "Queued analyses completed." : "Queued uploads saved.");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setRetrying(false);
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="YOUR GROWING FIELD KNOWLEDGE"
        title={reports ? "Reports" : "History"}
        description={
          reports
            ? "Saved insights and recommendations, ready when you need them."
            : "Every analysis is another little piece of understanding."
        }
        action={
          <Go to="/farmer/soil-analysis">
            New analysis <ArrowUpRight size={16} />
          </Go>
        }
      />
      {queued.length > 0 && (
        <Notice tone="warning">
          <strong>{queued.length}/5 analyses pending</strong>
          <Button
            variant="outline"
            disabled={!online || retrying}
            onClick={retry}
          >
            <RefreshCw size={16} />
            {retrying ? "Processing…" : "Retry queued analyses"}
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              {
                if (
                  !(await commit(
                    "queue",
                    db.queue().filter((q) => q.owner !== user!.id),
                  ))
                )
                  return;
              }
              toast("Pending queue cleared.");
            }}
          >
            Clear queue
          </Button>
        </Notice>
      )}
      <Card>
        <div className="filter-bar">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search results"
          />
          <Select
            label="Analysis type"
            options={["All", "soil", "leaf"]}
            value={type}
            onChange={(v) => {
              setType(v);
              setPage(1);
            }}
          />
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
        </div>
        {query.isLoading ? (
          <Skeleton />
        ) : query.isError ? (
          <Notice tone="error">
            Unable to load history.{" "}
            <Button onClick={() => query.refetch()}>Retry</Button>
          </Notice>
        ) : records.length ? (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>ANALYSIS</th>
                    <th>PREDICTION</th>
                    <th>CONFIDENCE</th>
                    <th>MODEL VERSION</th>
                    <th>DATE</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {records.slice((page - 1) * 6, page * 6).map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="table-image">
                          <img
                            src={r.image}
                            alt={`${r.type} analysis thumbnail`}
                          />
                          <strong>
                            {r.type === "soil"
                              ? "Soil analysis"
                              : "Cotton leaf"}
                          </strong>
                        </div>
                      </td>
                      <td>
                        <Badge>{r.prediction || "Awaiting inference"}</Badge>
                      </td>
                      <td>
                        {!r.model
                          ? "—"
                          : r.model.startsWith("Manual")
                            ? "Manual"
                            : `${r.confidence}%`}
                      </td>
                      <td className="muted">
                        {r.model ||
                          (r.status === "Manual" ? "Manual" : "Not Connected")}
                      </td>
                      <td>{new Date(r.date).toLocaleDateString()}</td>
                      <td>
                        <div className="table-actions">
                          <Link
                            className="icon-btn"
                            aria-label="View record"
                            to={`/farmer/history/${r.id}`}
                          >
                            <ArrowUpRight size={17} />
                          </Link>
                          <button
                            className="icon-btn"
                            aria-label="Download report"
                            onClick={() =>
                              downloadReport(`${r.type} analysis`, [
                                `Result: ${r.prediction || "Awaiting inference"}`,
                                !r.model
                                  ? "—"
                                  : r.model.startsWith("Manual")
                                    ? "Manual selection — no AI confidence score"
                                    : `Confidence: ${r.confidence}%`,
                                `Date: ${r.date}`,
                                `Location: ${r.location}`,
                                `Model: ${r.model || (r.status === "Manual" ? "Manual" : "Not Connected")}`,
                              ])
                            }
                          >
                            <Download size={17} />
                          </button>
                          <button
                            className="icon-btn"
                            aria-label="Delete record"
                            onClick={() => setDeleting(r.id)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} total={records.length} onChange={setPage} />
          </>
        ) : (
          <Empty
            action={<Go to="/farmer/soil-analysis">Start a soil analysis</Go>}
          />
        )}
      </Card>
      <Card>
        <h2>Saved recommendations</h2>
        {recommendations.length ? (
          <div className="saved-recommendations">
            {recommendations.map((r) => (
              <div key={r.id}>
                <span className="soft-icon">
                  <FileText size={21} />
                </span>
                <div>
                  <h3>{r.title}</h3>
                  <p>{new Date(r.date).toLocaleString()} · Advisory</p>
                  <details>
                    <summary>View guidance</summary>
                    <p>{r.content}</p>
                  </details>
                </div>
                <Button
                  variant="outline"
                  onClick={() =>
                    downloadReport(r.title, [r.content, `Date: ${r.date}`])
                  }
                >
                  <Download size={16} />
                  PDF
                </Button>
                <Button
                  variant="ghost"
                  aria-label="Delete recommendation"
                  onClick={() => setDeleting(`rec:${r.id}`)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            title="Your next plan starts here."
            description="Save crop, fertilizer or irrigation recommendations to find them here."
          />
        )}
      </Card>
      <Confirm
        open={!!deleting}
        title="Delete this record?"
        description="This removes the selected record from your history. Download a report first if you need a copy."
        onClose={() => setDeleting("")}
        onConfirm={async () => {
          if (deleting.startsWith("rec:")) {
            if (
              !(await commit(
                "recommendations",
                db.recommendations().filter((r) => r.id !== deleting.slice(4)),
              ))
            )
              return;
          } else {
            try {
              await analysisService.remove(user!.id, deleting);
              await client.invalidateQueries({ queryKey: ["history"] });
            } catch (e) {
              toast((e as Error).message);
              return;
            }
          }
          toast("Record deleted.");
        }}
      />
    </>
  );
}
