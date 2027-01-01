import { MOCK_MODE, request } from "../../services/api";
import { commit, updateAccount, json, refresh } from "../../services/workspace";
import { Access } from "./Operations";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowUpRight, ShieldCheck, UserRound, Download } from "lucide-react";
import {
  PageTitle,
  Card,
  SearchInput,
  Select,
  Pagination,
  Badge,
  Button,
  Confirm,
  Empty,
  Go,
} from "../../components/ui";
import { db, audit } from "../../services/data";
import { write } from "../../services/storage";
import { useApp } from "../../contexts/AppContext";
import { downloadCSV } from "../../utils/files";
export function setUserStatus(id: string, status: "Active" | "Suspended") {
  write(
    "users",
    db.users().map((u) => (u.id === id ? { ...u, status } : u)),
  );
  audit(
    `${status === "Active" ? "Activated" : "Suspended"} farmer account`,
    id,
  );
}
export default function UsersPage() {
  const { id } = useParams();
  const { toast, user } = useApp();
  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState("All");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState("");
  const all = db.users().filter((u) => !MOCK_MODE || u.role === "farmer");
  const filtered = all.filter(
    (u) =>
      `${u.name} ${u.email} ${u.mobile}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (district === "All" || u.district === district) &&
      (status === "All" || u.status === status),
  );
  const selected = all.find((u) => u.id === id);
  const change = all.find((u) => u.id === target);
  return (
    <>
      <PageTitle
        eyebrow="YOUR FARMING COMMUNITY"
        title={id ? "Farmer account" : "Users"}
        description="A little support behind every field."
        action={
          <Button
            variant="outline"
            onClick={() =>
              downloadCSV(
                "agro-users.csv",
                filtered.map((u) => ({ ...u })),
              )
            }
          >
            <Download size={16} />
            Export CSV
          </Button>
        }
      />
      {id ? (
        selected ? (
          <div className="profile-grid">
            <Card>
              <span className="large-soft-icon">
                <UserRound size={36} />
              </span>
              <h2>{selected.name}</h2>
              <Badge tone={selected.status === "Active" ? "green" : "amber"}>
                {selected.status}
              </Badge>
              {Object.entries(selected)
                .filter(([k]) => k !== "id")
                .map(([k, v]) => (
                  <div className="detail-row" key={k}>
                    <span>{k}</span>
                    <strong>{String(v)}</strong>
                  </div>
                ))}
              <div className="button-row">
                <Button
                  disabled={selected.id === user?.id}
                  variant={selected.status === "Active" ? "danger" : "primary"}
                  onClick={() => setTarget(selected.id)}
                >
                  {selected.status === "Active"
                    ? "Suspend account"
                    : "Activate account"}
                </Button>
                <Go outline to="/admin/users">
                  Back to users
                </Go>
              </div>
            </Card>
            {!MOCK_MODE && <Access target={selected} />}
            <Card>
              <h2>Account activity</h2>
              <p>
                Analyses: {db.history().filter((r) => r.owner === id).length}
              </p>
              <p>
                Feedback submitted:{" "}
                {db.feedback().filter((f) => f.owner === id).length}
              </p>
              <p>Only account metadata is displayed.</p>
            </Card>
          </div>
        ) : (
          <Empty
            title="Farmer not found"
            description="This account may have been deleted."
          />
        )
      ) : (
        <Card>
          <div className="filter-bar">
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search farmers"
            />
            <Select
              label="District"
              options={["All", ...new Set(all.map((u) => u.district))]}
              value={district}
              onChange={(v) => {
                setDistrict(v);
                setPage(1);
              }}
            />
            <Select
              label="Status"
              options={["All", "Active", "Suspended"]}
              value={status}
              onChange={(v) => {
                setStatus(v);
                setPage(1);
              }}
            />
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>FARMER</th>
                  <th>MOBILE</th>
                  <th>DISTRICT</th>
                  <th>REGISTERED</th>
                  <th>ROLE</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice((page - 1) * 6, page * 6).map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="user-table-name">
                        <span className="avatar">
                          {u.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </span>
                        <div>
                          <strong>{u.name}</strong>
                          <small>{u.email}</small>
                        </div>
                      </div>
                    </td>
                    <td>{u.mobile}</td>
                    <td>{u.district}</td>
                    <td>{new Date(u.created).toLocaleDateString()}</td>
                    <td>{u.role === "admin" ? "Administrator" : "Farmer"}</td>
                    <td>
                      <Badge tone={u.status === "Active" ? "green" : "amber"}>
                        {u.status}
                      </Badge>
                    </td>
                    <td>
                      <div className="table-actions">
                        <Link
                          className="icon-btn"
                          aria-label={`View ${u.name}`}
                          to={`/admin/users/${u.id}`}
                        >
                          <ArrowUpRight size={18} />
                        </Link>
                        <Button
                          variant="ghost"
                          disabled={u.id === user?.id}
                          onClick={() => setTarget(u.id)}
                        >
                          {u.status === "Active" ? "Suspend" : "Activate"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!filtered.length && (
            <Empty
              title="No matching farmers"
              description="Try a different search or filter."
            />
          )}
          <Pagination page={page} total={filtered.length} onChange={setPage} />
        </Card>
      )}
      <Confirm
        open={!!target}
        title={`${change?.status === "Active" ? "Suspend" : "Activate"} farmer account?`}
        description={`${change?.name}'s account status will change. This action is recorded in the audit log.`}
        onClose={() => setTarget("")}
        onConfirm={async () => {
          if (change) {
            if (!MOCK_MODE) {
              if (
                !(await commit(
                  "users",
                  db.users().map((u) =>
                    u.id === change.id
                      ? {
                          ...u,
                          status:
                            u.status === "Active" ? "Suspended" : "Active",
                        }
                      : u,
                  ),
                ))
              )
                return;
            } else
              setUserStatus(
                change.id,
                change.status === "Active" ? "Suspended" : "Active",
              );
            toast("Farmer status updated and audit event recorded.");
          }
        }}
      />
    </>
  );
}
