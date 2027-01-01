import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Button,
  Card,
  PageTitle,
  Select,
  SearchInput,
  Field,
  Notice,
  Badge,
} from "../../components/ui";
import { useApp } from "../../contexts/AppContext";
import { db } from "../../services/data";
import { request } from "../../services/api";
import { json, refresh, readCache } from "../../services/workspace";
import type { User } from "../../types";
type Contact = {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  created_at: string;
  status: string;
  delivery: string;
  confirmation?: string;
};
export function Operations() {
  const contacts = useLocation().pathname.endsWith("contact-messages");
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [stage, setStage] = useState("All");
  useEffect(() => {
    setBusy(true);
    setSearch("");
    setFilter("All");
    setStage("All");
    setPage(0);
    refresh()
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false));
  }, [contacts]);
  const owners = new Map(db.users().map((u) => [u.id, u]));
  const matches = (values: unknown[]) =>
    values.join(" ").toLowerCase().includes(search.trim().toLowerCase());
  const rows = contacts
    ? readCache<Contact[]>("contacts", []).filter(
        (r) =>
          (filter === "All" || filter === r.status) &&
          (stage === "All" || stage === r.delivery) &&
          matches([r.name, r.email, r.subject, r.message, r.id]),
      )
    : db.history().filter((r) => {
        const owner = owners.get(r.owner);
        return (
          (filter === "All" || filter === r.type) &&
          (stage === "All" || stage === (r.status || "Classified")) &&
          matches([
            r.id,
            r.owner,
            owner?.name,
            owner?.email,
            r.prediction,
            r.location,
            r.model,
            r.date,
          ])
        );
      });
  const currentPage = Math.min(
    page,
    Math.max(0, Math.ceil(rows.length / 10) - 1),
  );
  async function run(fn: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
      await refresh();
      toast("Updated.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        title={contacts ? "Contact messages" : "Detection history"}
        eyebrow="ADMINISTRATION"
        action={
          <Button disabled={busy} onClick={() => run(async () => {})}>
            Refresh
          </Button>
        }
      />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="filter-bar">
        <SearchInput
          value={search}
          placeholder={contacts ? "Search messages" : "Search detections"}
          onChange={(v) => {
            setSearch(v);
            setPage(0);
          }}
        />
        <Select
          label={contacts ? "Message status" : "Detection type"}
          value={filter}
          options={
            contacts
              ? ["All", "New", "Read", "Resolved"]
              : ["All", "soil", "leaf"]
          }
          onChange={(v) => {
            setFilter(v);
            setPage(0);
          }}
        />
        <Select
          label={contacts ? "Notification" : "Result"}
          value={stage}
          options={
            contacts
              ? [
                  "All",
                  "accepted",
                  "pending",
                  "failed",
                  "unconfigured",
                  "unknown",
                ]
              : ["All", "Awaiting inference", "Manual", "Classified"]
          }
          onChange={(v) => {
            setStage(v);
            setPage(0);
          }}
        />
      </div>
      {busy && <p role="status">Updating records…</p>}
      {!busy && !rows.length && (
        <Card>
          {filter !== "All" || search || stage !== "All"
            ? "No matching records."
            : contacts
              ? "No messages yet."
              : "No detections yet. Saved uploads will appear here."}
        </Card>
      )}
      {rows.slice(currentPage * 10, currentPage * 10 + 10).map((r) => (
        <Card key={r.id}>
          {"message" in r ? (
            <>
              <h3>{r.subject}</h3>
              <p>
                {r.name} · {r.email} · {r.phone}
              </p>
              <small>{new Date(r.created_at).toLocaleString()}</small>
              <p style={{ whiteSpace: "pre-wrap" }}>{r.message}</p>
              <small>Reference {r.id}</small>
              <div className="button-row">
                <Badge>Email · {r.delivery}</Badge>
                {r.confirmation && <Badge>Visitor · {r.confirmation}</Badge>}
                {["failed", "unconfigured"].includes(r.delivery) && (
                  <Button
                    disabled={busy}
                    variant="outline"
                    onClick={() => {
                      if (
                        window.confirm(
                          "Retry the administrator notification for this message?",
                        )
                      )
                        run(async () => {
                          const updated = await request<Contact>(
                            "/admin/contact-messages/" + r.id + "/retry",
                            json("POST"),
                          );
                          if (updated.delivery !== "accepted") {
                            await refresh();
                            throw new Error(
                              "Notification status · " + updated.delivery,
                            );
                          }
                        });
                    }}
                  >
                    Retry notification
                  </Button>
                )}
              </div>
              <Select
                disabled={busy}
                label="Review status"
                options={["New", "Read", "Resolved"]}
                value={r.status}
                onChange={(status) =>
                  run(() =>
                    request(
                      "/admin/contact-messages/" + r.id,
                      json("PATCH", { status }),
                    ),
                  )
                }
              />
            </>
          ) : (
            <>
              <h3>
                {r.type} · {r.prediction || "Awaiting inference"}
              </h3>
              <p>
                {owners.get(r.owner)?.name || r.owner} ·{" "}
                {owners.get(r.owner)?.email} · {r.location} ·{" "}
                {new Date(r.date).toLocaleString()}
              </p>
              <p>
                {r.confidence == null
                  ? "Confidence unavailable"
                  : "Confidence " + r.confidence + "%"}{" "}
                · {r.model || r.status}
              </p>
              <small>Reference {r.id}</small>
              <img
                loading="lazy"
                src={r.image}
                alt="Field upload"
                style={{ maxHeight: 180, maxWidth: "100%", display: "block" }}
              />
            </>
          )}
        </Card>
      ))}
      <div className="button-row">
        <Button
          disabled={!currentPage}
          onClick={() => setPage(currentPage - 1)}
        >
          Previous
        </Button>
        <Button
          disabled={(currentPage + 1) * 10 >= rows.length}
          onClick={() => setPage(currentPage + 1)}
        >
          Next
        </Button>
      </div>
    </>
  );
}
export function Access({ target }: { target: User }) {
  const { user, toast } = useApp();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function action(path: string, method: string, data: unknown) {
    if (busy) return;
    setBusy(true);
    try {
      await request("/admin/users/" + target.id + path, json(method, data));
      await refresh();
      setMessage("");
      toast("Updated.");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (user?.id === target.id) return null;
  const role = target.role === "admin" ? "farmer" : "admin";
  return (
    <Card>
      <h3>Access and notifications</h3>
      {!user?.verified ? (
        <p>Verify your email in Settings before changing roles.</p>
      ) : role === "admin" && !target.verified ? (
        <p>This user must verify their email before promotion.</p>
      ) : null}
      <Button
        disabled={
          busy || !user?.verified || (role === "admin" && !target.verified)
        }
        variant="outline"
        onClick={() => {
          if (
            window.confirm(
              "Change " +
                target.name +
                " to " +
                role +
                "? This ends active sessions.",
            )
          )
            action("", "PATCH", { role });
        }}
      >
        Change role to {role}
      </Button>
      <form
        className="form-stack"
        onSubmit={(e) => {
          e.preventDefault();
          action("/notifications", "POST", {
            title: "Farm update",
            action: message,
            severity: "Medium",
          });
        }}
      >
        <Field
          label="Notification"
          required
          maxLength={160}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <Button disabled={busy}>Send notification</Button>
      </form>
    </Card>
  );
}
export function Totals() {
  const stats = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () =>
      request<
        Record<string, number> & { byDisease: { _id: string; count: number }[] }
      >("/admin/dashboard"),
    refetchInterval: 30000,
  });
  const data = stats.data;
  return (
    <Card>
      <h3>Database totals</h3>
      {stats.isError ? (
        <p>Statistics unavailable</p>
      ) : !data ? (
        <p>Loading…</p>
      ) : (
        <div className="button-row">
          {[
            "users",
            "active",
            "verified",
            "unverified",
            "unread",
            "farmers",
            "diseases",
            "detections",
            "pending",
            "feedback",
            "datasets",
            "models",
            "contact_messages",
          ].map((k) => (
            <Badge key={k}>
              {k.replace("_", " ")} · {data[k]}
            </Badge>
          ))}
          {data.byDisease.map(({ _id, count }) => (
            <Badge key={_id}>
              {_id} · {count}
            </Badge>
          ))}
        </div>
      )}
    </Card>
  );
}
