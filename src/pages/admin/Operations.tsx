import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Button,
  Card,
  PageTitle,
  Select,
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
};
export function Operations() {
  useEffect(() => {
    refresh().catch((e) => setError(e.message));
  }, []);
  const contacts = useLocation().pathname.endsWith("contact-messages");
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [contacts]);
  const rows = contacts ? readCache<Contact[]>("contacts", []) : db.history();
  async function run(fn: () => Promise<unknown>) {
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
      {!rows.length && <Card>No records yet.</Card>}
      {rows.slice(page * 10, page * 10 + 10).map((r) => (
        <Card key={r.id}>
          {"message" in r ? (
            <>
              <h3>{r.subject}</h3>
              <p>
                {r.name} · {r.email} · {r.phone}
              </p>
              <small>{new Date(r.created_at).toLocaleString()}</small>
              <p style={{ whiteSpace: "pre-wrap" }}>{r.message}</p>
              <Badge>Email · {r.delivery}</Badge>
              <Select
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
                {db.users().find((u) => u.id === r.owner)?.name} · {r.location}{" "}
                · {new Date(r.date).toLocaleString()}
              </p>
              <img
                src={r.image}
                alt="Field upload"
                style={{ maxHeight: 180 }}
              />
            </>
          )}
        </Card>
      ))}
      <div className="button-row">
        <Button disabled={!page} onClick={() => setPage(page - 1)}>
          Previous
        </Button>
        <Button
          disabled={(page + 1) * 10 >= rows.length}
          onClick={() => setPage(page + 1)}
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
  async function action(path: string, method: string, data: unknown) {
    try {
      await request("/admin/users/" + target.id + path, json(method, data));
      await refresh();
      setMessage("");
      toast("Updated.");
    } catch (e) {
      toast((e as Error).message);
    }
  }
  if (user?.id === target.id) return null;
  const role = target.role === "admin" ? "farmer" : "admin";
  return (
    <Card>
      <h3>Access and notifications</h3>
      <Button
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
        <Button>Send notification</Button>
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
