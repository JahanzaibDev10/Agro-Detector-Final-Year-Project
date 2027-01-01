import { commit } from "../../services/workspace";
import { useState, useRef } from "react";
import { Link, useLocation, useParams, useNavigate } from "react-router-dom";
import {
  Images,
  UploadCloud,
  Plus,
  Download,
  Trash2,
  ArrowUpRight,
  Layers,
  Check,
  Camera,
  Database,
} from "lucide-react";
import {
  PageTitle,
  Card,
  Button,
  Go,
  Badge,
  SearchInput,
  Select,
  Field,
  Pagination,
  Confirm,
  Modal,
  Notice,
  Empty,
} from "../../components/ui";
import { Distribution } from "../../components/Charts";
import { db, audit } from "../../services/data";
import { write, read, uid } from "../../services/storage";
import { useApp } from "../../contexts/AppContext";
import { soilClasses, diseaseClasses } from "../../data/seed";
import { compressImage, downloadCSV, exportDataset } from "../../utils/files";
import type { DatasetImage } from "../../types";
export default function Datasets() {
  const { pathname } = useLocation();
  const { id } = useParams();
  const upload = pathname.endsWith("/upload");
  const filterType = pathname.endsWith("/soil")
    ? "soil"
    : pathname.endsWith("/leaf")
      ? "leaf"
      : "All";
  const { toast, user } = useApp();
  const navigate = useNavigate();
  const [type, setType] = useState(filterType);
  const [search, setSearch] = useState("");
  const [review, setReview] = useState("All");
  const [source, setSource] = useState("All");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [versionModal, setVersionModal] = useState(false);
  const [versionName, setVersionName] = useState("");
  const [label, setLabel] = useState("Loamy");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [files, setFiles] = useState<
    { name: string; image: string; fingerprint: string }[]
  >([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const all = db.dataset();
  const existing = all.find((d) => d.id === id);
  const [edit, setEdit] = useState<DatasetImage | undefined>(existing);
  const [meta, setMeta] = useState({
    type: "soil",
    label: "Loamy",
    district: "Bahawalpur",
    tehsil: "Bahawalpur City",
    village: "",
    gps: "",
    date: new Date().toISOString().slice(0, 10),
    collector: "",
    lighting: "Natural light",
    source: "Demonstration placeholder",
    field: "",
  });
  const filtered = all.filter(
    (d) =>
      (type === "All" || d.type === type) &&
      `${d.id} ${d.label} ${d.village}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (review === "All" || review === d.review) &&
      (source === "All" || source === d.source),
  );
  async function addFiles(incoming: FileList | null) {
    if (!incoming) return;
    setBusy(true);
    setError("");
    const next = [...files];
    for (const f of Array.from(incoming)) {
      try {
        const digest = await crypto.subtle.digest(
          "SHA-256",
          await f.arrayBuffer(),
        );
        const fingerprint = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
        if (
          next.some((a) => a.fingerprint === fingerprint) ||
          all.some((a) => a.fingerprint === fingerprint)
        ) {
          setError(
            `Duplicate skipped: ${f.name}. This image is already selected or uploaded.`,
          );
          continue;
        }
        next.push({ name: f.name, image: await compressImage(f), fingerprint });
      } catch (e) {
        setError(`${f.name}: ${(e as Error).message}`);
      }
    }
    setFiles(next);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  }
  const exportData = () =>
    downloadCSV(
      "agro-dataset-metadata.csv",
      filtered.map(({ image, ...d }) => d),
    );
  if (id && !existing)
    return (
      <Empty
        title="Dataset image not found"
        description="Return to the gallery to find your dataset images."
        action={<Go to="/admin/datasets">Dataset gallery</Go>}
      />
    );
  if (id && edit)
    return (
      <>
        <PageTitle
          eyebrow="DATASET / IMAGE REVIEW"
          title={edit.id}
          description="A well-described image is the foundation of a useful dataset."
        />
        <Notice
          tone={
            edit.source === "Demonstration placeholder" ? "warning" : "info"
          }
        >
          {edit.source === "Demonstration placeholder"
            ? "Demonstration placeholder — this image is NOT a genuinely collected Bahawalpur sample."
            : "Source declared by uploader. Verify provenance and consent during review."}
        </Notice>
        <div className="dataset-detail">
          <Card>
            <img
              className="dataset-detail-image"
              src={edit.image}
              alt={edit.label}
            />
            <Badge>{edit.source}</Badge>
            <h3>Image quality checklist</h3>
            <ul className="check-list">
              <li>
                <Check /> Check focus and representative framing
              </li>
              <li>
                <Check /> Review natural lighting and visible texture
              </li>
              <li>
                <Check /> Verify class label and source metadata
              </li>
              <li>
                <Check /> Check for duplicates and personal information
              </li>
            </ul>
          </Card>
          <Card>
            <form
              className="form-stack"
              onSubmit={async (e) => {
                e.preventDefault();
                {
                  if (
                    !(await commit(
                      "dataset",
                      all.map((d) => (d.id === edit.id ? edit : d)),
                    ))
                  )
                    return;
                }
                audit("Reviewed dataset image", edit.id);
                toast("Image metadata and review status saved.");
              }}
            >
              <div className="form-grid">
                {Object.entries(edit)
                  .filter(
                    ([key]) =>
                      ![
                        "id",
                        "image",
                        "fingerprint",
                        "image_bytes",
                        "width",
                        "height",
                        "created_at",
                        "updated_at",
                      ].includes(key),
                  )
                  .map(([key, value]) =>
                    ["type", "label", "review", "source"].includes(key) ? (
                      <Select
                        key={key}
                        label={key}
                        value={String(value)}
                        options={
                          key === "type"
                            ? ["soil", "leaf"]
                            : key === "label"
                              ? edit.type === "soil"
                                ? soilClasses
                                : diseaseClasses
                              : key === "review"
                                ? [
                                    "Pending",
                                    "Approved",
                                    "Rejected",
                                    "Needs correction",
                                  ]
                                : [
                                    "Demonstration placeholder",
                                    "Local collection",
                                    "Supplementary public",
                                  ]
                        }
                        onChange={(v) =>
                          setEdit({
                            ...edit,
                            [key]: v,
                            ...(key === "type"
                              ? { label: v === "soil" ? "Loamy" : "Healthy" }
                              : {}),
                          })
                        }
                      />
                    ) : (
                      <Field
                        key={key}
                        label={key}
                        value={String(value)}
                        onChange={(e) =>
                          setEdit({ ...edit, [key]: e.target.value })
                        }
                      />
                    ),
                  )}
              </div>
              <Button>Save image review</Button>
              <Go outline to="/admin/datasets">
                Back to dataset gallery
              </Go>
            </form>
          </Card>
        </div>
      </>
    );
  if (upload)
    return (
      <>
        <PageTitle
          eyebrow="DATASET / NEW COLLECTION"
          title="Every image tells a local story."
          description="Upload, label and document soil and cotton-leaf images for review."
        />
        <div className="dataset-upload-grid">
          <Card>
            <h2>Bring your collection into focus.</h2>
            <input
              className="sr-only"
              ref={fileRef}
              aria-label="Upload dataset images"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => addFiles(e.target.files)}
            />
            <div
              className="upload-zone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                addFiles(e.dataTransfer.files);
              }}
            >
              <span className="upload-circle">
                <UploadCloud size={31} />
              </span>
              <h3>One collection. Plenty of possibilities.</h3>
              <p>Drag and drop multiple images, or choose from your device.</p>
              <Button disabled={busy} onClick={() => fileRef.current?.click()}>
                {busy ? "Compressing images…" : "Choose images"}
              </Button>
              <small>JPG, PNG, WebP · 10 MB maximum per image</small>
            </div>
            {error && <Notice tone="warning">{error}</Notice>}
            <div className="upload-preview-grid">
              {files.map((f, i) => (
                <div key={f.fingerprint}>
                  <img src={f.image} alt={f.name} />
                  <span>{f.name}</span>
                  <button
                    className="icon-btn"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <h2>Collection details</h2>
            <form
              className="form-stack"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!files.length) {
                  setError("Select at least one valid image.");
                  return;
                }
                const added: DatasetImage[] = files.map((f) => ({
                  ...meta,
                  type: meta.type as "soil" | "leaf",
                  id: `IMG-${uid().slice(0, 8)}`,
                  image: f.image,
                  fingerprint: f.fingerprint,
                  review: "Pending",
                  reviewer: "",
                  version: "Unversioned",
                }));
                try {
                  {
                    if (!(await commit("dataset", [...added, ...all]))) return;
                  }
                  audit(
                    "Uploaded dataset images",
                    `${added.length} ${meta.type} images · ${meta.source}`,
                  );
                  toast(`${added.length} images saved for review.`);
                  navigate("/admin/datasets");
                } catch {
                  setError(
                    "Browser storage is full. Remove some images and retry.",
                  );
                }
              }}
            >
              <Select
                label="Dataset type"
                options={["soil", "leaf"]}
                value={meta.type}
                onChange={(v) =>
                  setMeta({
                    ...meta,
                    type: v,
                    label: v === "soil" ? "Loamy" : "Healthy",
                  })
                }
              />
              <Select
                label="Class label"
                options={meta.type === "soil" ? soilClasses : diseaseClasses}
                value={meta.label}
                onChange={(v) => setMeta({ ...meta, label: v })}
              />
              {[
                ["district", "District"],
                ["tehsil", "Tehsil"],
                ["village", "Village"],
                ["gps", "GPS coordinates (optional)"],
                ["collector", "Collector"],
                ["field", "Field or plant identifier (optional)"],
              ].map(([key, label]) => (
                <Field
                  key={key}
                  label={label}
                  required={!["gps", "field"].includes(key)}
                  value={meta[key as keyof typeof meta]}
                  onChange={(e) => setMeta({ ...meta, [key]: e.target.value })}
                />
              ))}
              <Field
                label="Collection date"
                type="date"
                required
                value={meta.date}
                onChange={(e) => setMeta({ ...meta, date: e.target.value })}
              />
              <Select
                label="Lighting conditions"
                options={[
                  "Natural light",
                  "Overcast",
                  "Indoor",
                  "Harsh sunlight",
                ]}
                value={meta.lighting}
                onChange={(v) => setMeta({ ...meta, lighting: v })}
              />
              <Select
                label="Image source"
                options={[
                  "Demonstration placeholder",
                  "Local collection",
                  "Supplementary public",
                ]}
                value={meta.source}
                onChange={(v) => setMeta({ ...meta, source: v })}
              />
              <Notice>
                Only declare Local collection for genuine, consented field
                images. Mark sample images as demonstration placeholders.
              </Notice>
              <Button disabled={!files.length || busy}>
                Save {files.length} images for review <ArrowUpRight size={16} />
              </Button>
            </form>
          </Card>
        </div>
      </>
    );
  return (
    <>
      <PageTitle
        eyebrow="LOCAL KNOWLEDGE, THOUGHTFULLY COLLECTED"
        title="Datasets"
        description="The foundation for agricultural AI that understands our fields."
        action={
          <Go to="/admin/datasets/upload">
            <Plus size={17} />
            Upload images
          </Go>
        }
      />
      <Notice tone="warning">
        Genuine local images:{" "}
        {all.filter((d) => d.source === "Local collection").length}. Sample
        photography is never represented as Bahawalpur field collection.
      </Notice>
      <div className="dataset-overview">
        <Card>
          <span className="soft-icon">
            <Images />
          </span>
          <h3>{all.filter((d) => d.type === "soil").length} soil images</h3>
          <p>Sandy · Clay · Loamy</p>
          <Link to="/admin/datasets/soil" onClick={() => setType("soil")}>
            Explore soil dataset ↗
          </Link>
        </Card>
        <Card>
          <span className="soft-icon">
            <LeafIcon />
          </span>
          <h3>
            {all.filter((d) => d.type === "leaf").length} cotton leaf images
          </h3>
          <p>Four configurable classes</p>
          <Link to="/admin/datasets/leaf" onClick={() => setType("leaf")}>
            Explore leaf dataset ↗
          </Link>
        </Card>
        <Card>
          <h3>Train / validation / test</h3>
          <div className="split-bar">
            <span />
            <span />
            <span />
          </div>
          <p>70% train · 15% validation · 15% test</p>
          <Badge tone="neutral">PROPOSED SPLIT</Badge>
        </Card>
      </div>
      <Card>
        <div className="filter-bar">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search image IDs or labels"
          />
          <Select
            label="Dataset"
            options={["All", "soil", "leaf"]}
            value={type}
            onChange={(v) => {
              setType(v);
              setPage(1);
            }}
          />
          <Select
            label="Review status"
            options={[
              "All",
              "Pending",
              "Approved",
              "Rejected",
              "Needs correction",
            ]}
            value={review}
            onChange={(v) => {
              setReview(v);
              setPage(1);
            }}
          />
          <Select
            label="Source"
            options={[
              "All",
              "Local collection",
              "Supplementary public",
              "Demonstration placeholder",
            ]}
            value={source}
            onChange={(v) => {
              setSource(v);
              setPage(1);
            }}
          />
        </div>
        <div className="dataset-toolbar">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={
                filtered.length > 0 && selected.length === filtered.length
              }
              onChange={(e) =>
                setSelected(e.target.checked ? filtered.map((d) => d.id) : [])
              }
            />{" "}
            Select all · {selected.length} selected
          </label>
          <Button variant="outline" onClick={exportData}>
            <Download size={15} />
            Export metadata
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await exportDataset(
                  selected.length
                    ? all.filter((d) => selected.includes(d.id))
                    : filtered,
                );
                toast("Dataset ZIP downloaded with images and metadata.");
              } catch (e) {
                toast((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Download size={15} />
            {busy ? "Preparing ZIP…" : "Export images ZIP"}
          </Button>
          <Button variant="outline" onClick={() => setVersionModal(true)}>
            <Layers size={15} />
            Create version
          </Button>
        </div>
        {selected.length > 0 && (
          <div className="bulk-bar">
            <Select
              label="Bulk class label"
              options={[...soilClasses, ...diseaseClasses]}
              value={label}
              onChange={setLabel}
            />
            <Button
              variant="outline"
              onClick={async () => {
                const valid = all
                  .filter((d) => selected.includes(d.id))
                  .every((d) =>
                    (d.type === "soil" ? soilClasses : diseaseClasses).includes(
                      label,
                    ),
                  );
                if (!valid) {
                  toast(
                    "Choose a label compatible with every selected dataset type.",
                  );
                  return;
                }
                {
                  if (
                    !(await commit(
                      "dataset",
                      all.map((d) =>
                        selected.includes(d.id) ? { ...d, label } : d,
                      ),
                    ))
                  )
                    return;
                }
                audit(
                  "Bulk labelled images",
                  `${selected.length} images → ${label}`,
                );
                toast("Labels updated.");
              }}
            >
              Apply label
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                {
                  if (
                    !(await commit(
                      "dataset",
                      all.map((d) =>
                        selected.includes(d.id)
                          ? {
                              ...d,
                              review: "Approved",
                              reviewer: user!.name,
                            }
                          : d,
                      ),
                    ))
                  )
                    return;
                }
                audit("Bulk approved images", `${selected.length} images`);
                toast("Images approved.");
              }}
            >
              Approve
            </Button>
            <Button variant="danger" onClick={() => setDeleting(true)}>
              <Trash2 size={16} />
              Delete selected
            </Button>
          </div>
        )}
        <div className="dataset-gallery">
          {filtered.slice((page - 1) * 6, page * 6).map((d) => (
            <div
              className={`dataset-tile ${selected.includes(d.id) ? "selected" : ""}`}
              key={d.id}
            >
              <div className="dataset-image">
                <img
                  src={d.image}
                  alt={`${d.label} ${d.source.toLowerCase()}`}
                  loading="lazy"
                />
                <input
                  type="checkbox"
                  aria-label={`Select ${d.id}`}
                  checked={selected.includes(d.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, d.id]
                        : selected.filter((id) => id !== d.id),
                    )
                  }
                />
                <Badge
                  tone={d.source === "Local collection" ? "green" : "neutral"}
                >
                  {d.source === "Demonstration placeholder"
                    ? "DEMO PLACEHOLDER"
                    : d.source}
                </Badge>
              </div>
              <div className="dataset-tile-info">
                <div>
                  <small>{d.id}</small>
                  <Link
                    aria-label={`Review ${d.id}`}
                    to={`/admin/datasets/${d.id}`}
                  >
                    <ArrowUpRight size={18} />
                  </Link>
                </div>
                <h3>{d.label}</h3>
                <p>
                  {d.district} · {d.type === "soil" ? "Soil" : "Cotton leaf"}
                </p>
                <Badge
                  tone={
                    d.review === "Approved"
                      ? "green"
                      : d.review === "Rejected"
                        ? "red"
                        : "amber"
                  }
                >
                  {d.review}
                </Badge>
              </div>
            </div>
          ))}
        </div>
        {!filtered.length && (
          <Empty
            title="No matching images"
            description="Adjust filters or upload a new collection."
          />
        )}
        <Pagination page={page} total={filtered.length} onChange={setPage} />
      </Card>
      <div className="two-grid">
        <Card>
          <h2>Class distribution</h2>
          <Distribution
            data={(type === "All"
              ? [...soilClasses, ...diseaseClasses]
              : type === "leaf"
                ? diseaseClasses
                : soilClasses
            ).map((label) => ({
              name: label,
              value: filtered.filter((d) => d.label === label).length,
            }))}
          />
        </Card>
        <Card>
          <h2>Dataset version history</h2>
          <p>Versions snapshot selected image IDs and metadata for review.</p>
          {read<{ name: string; date: string; count: number }[]>(
            "dataset-versions",
            [],
          ).map((v) => (
            <div className="detail-row" key={v.name}>
              <strong>{v.name}</strong>
              <span>
                {v.count} images · {new Date(v.date).toLocaleDateString()}
              </span>
            </div>
          ))}

          <h3>Source transparency</h3>
          <p>
            {all.filter((d) => d.source === "Local collection").length} local ·{" "}
            {all.filter((d) => d.source === "Supplementary public").length}{" "}
            supplementary ·{" "}
            {all.filter((d) => d.source === "Demonstration placeholder").length}{" "}
            placeholder
          </p>
        </Card>
      </div>
      <Confirm
        open={deleting}
        title="Delete selected dataset images?"
        description={`${selected.length} images will be removed from the active dataset. This is recorded in the audit log.`}
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          {
            if (
              !(await commit(
                "dataset",
                all.filter((d) => !selected.includes(d.id)),
              ))
            )
              return;
          }
          audit("Deleted dataset images", `${selected.length} images`);
          setSelected([]);
          toast("Dataset images deleted.");
        }}
      />
      <Modal
        open={versionModal}
        title="Create a dataset version"
        onClose={() => setVersionModal(false)}
      >
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const versions = read<
              {
                name: string;
                date: string;
                count: number;
                images: DatasetImage[];
              }[]
            >("dataset-versions", []);
            if (versions.some((v) => v.name === versionName)) {
              toast("A version with this name already exists.");
              return;
            }
            const snapshot = selected.length
              ? all.filter((d) => selected.includes(d.id))
              : all;
            {
              if (
                !(await commit("dataset-versions", [
                  {
                    name: versionName,
                    date: new Date().toISOString(),
                    count: snapshot.length,
                    images: snapshot,
                  },
                  ...versions,
                ]))
              )
                return;
            }
            {
              if (
                !(await commit(
                  "dataset",
                  all.map((d) =>
                    snapshot.some((s) => s.id === d.id)
                      ? { ...d, version: versionName }
                      : d,
                  ),
                ))
              )
                return;
            }
            audit("Created dataset version", versionName);
            setVersionModal(false);
            toast("Dataset version snapshot saved.");
          }}
        >
          <p>
            {selected.length || all.length} images will be included in this
            snapshot.
          </p>
          <Field
            label="Version name"
            required
            pattern="[A-Za-z0-9._-]+"
            value={versionName}
            onChange={(e) => setVersionName(e.target.value)}
            placeholder="bahawalpur-soil-v2"
          />
          <Button>Create version</Button>
        </form>
      </Modal>
    </>
  );
}
function LeafIcon() {
  return <Camera />;
}
