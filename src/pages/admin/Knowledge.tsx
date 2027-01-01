import { commit } from "../../services/workspace";
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { BookOpen, Plus, ArrowUpRight, Check, Archive } from "lucide-react";
import {
  PageTitle,
  Card,
  Field,
  Select,
  Button,
  Badge,
  SearchInput,
  Pagination,
  Notice,
  Empty,
  Go,
} from "../../components/ui";
import { db, audit } from "../../services/data";
import { write, uid } from "../../services/storage";
import { useApp } from "../../contexts/AppContext";
import { crops, soilClasses, diseaseClasses } from "../../data/seed";
import type { Knowledge as KnowledgeType } from "../../types";
const categories = [
  "Soil information",
  "Crop recommendations",
  "Fertilizer advice",
  "Cotton diseases",
  "Disease prevention",
  "Treatment guidance",
  "Irrigation",
  "Weather risk guidance",
  "Chatbot FAQs",
];
export default function Knowledge() {
  const { id } = useParams();
  const editing =
    useLocation().pathname.endsWith("edit") ||
    useLocation().pathname.endsWith("create");
  const { toast } = useApp();
  const navigate = useNavigate();
  const all = db.knowledge();
  const [form, setForm] = useState<KnowledgeType>(
    all.find((k) => k.id === id) || {
      id: uid(),
      title: "",
      category: categories[0],
      crop: "Cotton",
      soil: "Loamy",
      disease: "Healthy",
      language: "English",
      content: "",
      source: "",
      reviewer: "",
      status: "Draft",
      updated: new Date().toISOString(),
    },
  );
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [category, setCategory] = useState("All");
  const [page, setPage] = useState(1);
  const update = (key: keyof KnowledgeType, v: string) =>
    setForm({ ...form, [key]: v });
  const filtered = all.filter(
    (k) =>
      `${k.title} ${k.content}`.toLowerCase().includes(search.toLowerCase()) &&
      (status === "All" || status === k.status) &&
      (category === "All" || category === k.category),
  );
  async function setStatusFor(record: KnowledgeType, status: string) {
    if (
      status === "Approved" &&
      (!record.reviewer.trim() || !record.source.trim())
    ) {
      toast("Add a reviewer and source reference before publishing.");
      return;
    }
    {
      if (
        !(await commit(
          "knowledge",
          all.map((k) =>
            k.id === record.id
              ? { ...k, status, updated: new Date().toISOString() }
              : k,
          ),
        ))
      )
        return;
    }
    audit(`Knowledge ${status}`, record.title);
    toast("Publication status updated.");
  }
  return (
    <>
      <PageTitle
        eyebrow="KNOWLEDGE THAT CARES FOR THE FIELD"
        title={editing ? "Agricultural guidance editor" : "Knowledge Base"}
        description="Keep practical guidance clear, sourced and ready for expert review."
        action={
          !editing ? (
            <Go to="/admin/knowledge-base/create">
              <Plus size={17} />
              Create guidance
            </Go>
          ) : (
            <Go outline to="/admin/knowledge-base">
              Back to knowledge base
            </Go>
          )
        }
      />
      {editing ? (
        <Card>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                form.status === "Approved" &&
                (!form.reviewer.trim() || !form.source.trim())
              ) {
                toast(
                  "A reviewer and source reference are required before approval.",
                );
                return;
              }
              const record = { ...form, updated: new Date().toISOString() };
              {
                if (
                  !(await commit(
                    "knowledge",
                    all.some((k) => k.id === form.id)
                      ? all.map((k) => (k.id === form.id ? record : k))
                      : [record, ...all],
                  ))
                )
                  return;
              }
              audit("Saved knowledge guidance", form.title);
              toast("Guidance saved.");
              navigate("/admin/knowledge-base");
            }}
          >
            <div className="form-grid">
              <Field
                label="Title"
                required
                value={form.title}
                onChange={(e) => update("title", e.target.value)}
              />
              <Select
                label="Category"
                options={categories}
                value={form.category}
                onChange={(v) => update("category", v)}
              />
              <Select
                label="Crop"
                options={["Not applicable", ...crops]}
                value={form.crop}
                onChange={(v) => update("crop", v)}
              />
              <Select
                label="Soil type"
                options={["Not applicable", ...soilClasses]}
                value={form.soil}
                onChange={(v) => update("soil", v)}
              />
              <Select
                label="Disease class"
                options={["Not applicable", ...diseaseClasses]}
                value={form.disease}
                onChange={(v) => update("disease", v)}
              />
              <Select
                label="Language"
                options={["English", "Urdu"]}
                value={form.language}
                onChange={(v) => update("language", v)}
              />
            </div>
            <Field label="Content">
              <textarea
                dir={form.language === "Urdu" ? "rtl" : "ltr"}
                required
                minLength={30}
                rows={10}
                value={form.content}
                onChange={(e) => update("content", e.target.value)}
              />
            </Field>
            <div className="form-grid">
              <Field
                label="Source reference"
                required
                value={form.source}
                onChange={(e) => update("source", e.target.value)}
              />
              <Field
                label="Reviewer"
                value={form.reviewer}
                onChange={(e) => update("reviewer", e.target.value)}
              />
              <Select
                label="Publication status"
                options={["Draft", "Approved", "Retired"]}
                value={form.status}
                onChange={(v) => update("status", v)}
              />
            </div>
            <Notice>
              Keep treatment guidance expert-reviewable. Do not include
              unsupported pesticide dosages or nutrient deficiencies inferred
              from a photograph.
            </Notice>
            <Button>
              Save guidance <Check size={17} />
            </Button>
          </form>
        </Card>
      ) : (
        <Card>
          <div className="filter-bar">
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search agricultural guidance"
            />
            <Select
              label="Category"
              options={["All", ...categories]}
              value={category}
              onChange={(v) => {
                setCategory(v);
                setPage(1);
              }}
            />
            <Select
              label="Status"
              options={["All", "Draft", "Approved", "Retired"]}
              value={status}
              onChange={(v) => {
                setStatus(v);
                setPage(1);
              }}
            />
          </div>
          <div className="knowledge-grid">
            {filtered.slice((page - 1) * 6, page * 6).map((k) => (
              <article key={k.id}>
                <div>
                  <span className="soft-icon">
                    <BookOpen size={22} />
                  </span>
                  <Badge tone={k.status === "Approved" ? "green" : "neutral"}>
                    {k.status}
                  </Badge>
                </div>
                <small>
                  {k.category} · {k.language}
                </small>
                <h3>{k.title}</h3>
                <p>{k.content}</p>
                <p className="muted">
                  Reviewer: {k.reviewer || "Not assigned"}
                  <br />
                  Updated {new Date(k.updated).toLocaleDateString()}
                </p>
                <details>
                  <summary>Read guidance & source</summary>
                  <p dir={k.language === "Urdu" ? "rtl" : "ltr"}>{k.content}</p>
                  <p>Source: {k.source}</p>
                </details>
                <div className="button-row">
                  <Go outline to={`/admin/knowledge-base/${k.id}/edit`}>
                    Edit
                    <ArrowUpRight size={15} />
                  </Go>
                  <Button
                    variant="ghost"
                    disabled={k.status === "Approved"}
                    onClick={() => setStatusFor(k, "Approved")}
                  >
                    Publish
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={k.status === "Retired"}
                    onClick={() => setStatusFor(k, "Retired")}
                  >
                    Retire
                  </Button>
                </div>
              </article>
            ))}
          </div>
          {!filtered.length && (
            <Empty
              title="No guidance found"
              description="Create guidance or try a different filter."
            />
          )}
          <Pagination page={page} total={filtered.length} onChange={setPage} />
        </Card>
      )}
    </>
  );
}
