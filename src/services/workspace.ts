import type { User, Page, Analysis } from "../types";
import { write } from "./storage";
import { request, MOCK_MODE, API_BASE_URL } from "./api";

export type Account = User & {
  farm: unknown;
  preferences: unknown;
  verified: boolean;
};
type Row = { id: string; [field: string]: unknown };
const paths: Record<string, string> = {
  users: "/admin/users",
  history: "/detections",
  recommendations: "/recommendations",
  feedback: "/feedback/me",
  conversations: "/chat/conversations",
  dataset: "/admin/datasets",
  models: "/admin/models",
  knowledge: "/admin/knowledge-base",
  audit: "/admin/activity-logs",
  "dataset-versions": "/admin/dataset-versions",
  alerts: "/notifications",
  contacts: "/admin/contact-messages",
};
let cache: Record<string, unknown> = {};
let current: Account | null = null;
let generation = 0;
export function clearWorkspace() {
  generation++;
  cache = {};
  current = null;
}
export function readCache<T>(key: string, fallback: T): T {
  if (key in cache) return cache[key] as T;
  if (
    [
      "users",
      "history",
      "recommendations",
      "feedback",
      "conversations",
      "dataset",
      "models",
      "knowledge",
      "audit",
      "dataset-versions",
      "queue",
      "contacts",
    ].includes(key) ||
    key.startsWith("alerts:")
  )
    return [] as T;
  return fallback;
}
function changed() {
  window.dispatchEvent(new Event("agro:data"));
}
export const json = (method: string, data?: unknown) => ({
  method,
  body: JSON.stringify(data),
});
function resolveImage<T>(row: T): T {
  if (
    row &&
    typeof row === "object" &&
    "image" in row &&
    typeof row.image === "string" &&
    /^\/images\/(datasets|detections)\/[a-f0-9]{24}$/.test(row.image)
  ) {
    return { ...row, image: API_BASE_URL + row.image };
  }
  return row;
}
export async function collect<T>(path: string) {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const result = await request<Page<T>>(path + "?pageSize=50&page=" + page);
    items.push(...result.items.map(resolveImage));
    if (items.length >= result.total || !result.items.length) return items;
  }
}
function endpoint(key: string, role = current?.role) {
  if (role === "admin" && key === "history") return "/admin/detections";
  if (role === "admin" && key === "feedback") return "/admin/feedback";
  return paths[key.split(":")[0]];
}
export async function hydrate(user: Account) {
  const session = ++generation;
  const admin = user.role === "admin";
  const keys = admin
    ? [
        "users",
        "dataset",
        "models",
        "history",
        "feedback",
        "audit",
        "knowledge",
        "dataset-versions",
        "contacts",
      ]
    : [
        "history",
        "feedback",
        "recommendations",
        "conversations",
        "alerts:" + user.id,
      ];
  const next: Record<string, unknown> = {
    users: [user],
    ["farm:" + user.id]: user.farm,
    ["prefs:" + user.id]: user.preferences,
  };
  await Promise.all(
    keys.map(async (key) => {
      next[key] = await collect(endpoint(key, user.role));
    }),
  );
  if (admin) next.config = await request("/admin/settings");
  if (session !== generation) return;
  if (current?.id === user.id && cache.queue) next.queue = cache.queue;
  current = user;
  cache = next;
  changed();
}
export async function refreshAlerts() {
  const actor = current;
  if (!actor || actor.role !== "farmer") return;
  const key = "alerts:" + actor.id;
  const prior = cache[key];
  const alerts = await collect(paths.alerts);
  if (
    actor === current &&
    prior === cache[key] &&
    JSON.stringify(alerts) !== JSON.stringify(prior)
  ) {
    cache[key] = alerts;
    changed();
  }
}
export async function refresh() {
  const session = generation;
  const account = await request<Account>("/auth/me", {}, 0);
  if (session === generation) {
    if (current && current.id !== account.id) {
      window.location.reload();
      throw new Error("Account changed.");
    }
    await hydrate(account);
  }
  return account;
}
export async function updateAccount(data: unknown) {
  const actor = current;
  const user = await request<Account>("/users/me", json("PATCH", data));
  if (!current || current.id !== actor?.id || current.id !== user.id)
    throw new Error("Account changed.");
  current = user;
  cache["farm:" + user.id] = user.farm;
  cache.users = readCache<User[]>("users", []).map((u) =>
    u.id === user.id
      ? {
          ...u,
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          verified: user.verified,
          district: user.district,
        }
      : u,
  );
  window.dispatchEvent(new CustomEvent("agro:account", { detail: user }));
  changed();
}
export async function saveFarm(data: unknown) {
  const actor = current;
  const result = await request<{ name: string; district: string }>(
    "/profile",
    json("PUT", data),
  );
  if (current && current === actor) {
    cache["farm:" + current.id] = result;
    current = {
      ...current,
      farm: result,
      name: result.name,
      district: result.district,
    };
    window.dispatchEvent(new CustomEvent("agro:account", { detail: current }));
  }
  changed();
  return result;
}
export async function capture(type: string, image: string, manual?: string) {
  const owner = current?.id;
  const record = await request<Analysis>(
    "/detections",
    json("POST", { type, image, manual }),
  );
  if (current?.id !== owner) throw new Error("Account changed.");
  cache.history = [
    resolveImage(record),
    ...readCache<Analysis[]>("history", []),
  ];
  changed();
  return record;
}
export async function removeDetection(id: string) {
  await request("/detections/" + id, json("DELETE"));
  cache.history = readCache<Analysis[]>("history", []).filter(
    (r) => r.id !== id,
  );
  changed();
}
function payload(key: string, row: Row) {
  const { id, owner, created_at, updated_at, updated, ...data } = row;
  switch (key) {
    case "dataset": {
      const { image, image_bytes, width, height, ...metadata } = data;
      return typeof image === "string" && image.startsWith("data:")
        ? { ...metadata, image }
        : metadata;
    }
    case "feedback":
      return current?.role === "admin"
        ? { status: row.status }
        : {
            type: row.type,
            rating: row.rating,
            content: row.content,
            analysis: row.analysis === "None" ? "" : row.analysis,
          };
    case "users":
      return { status: row.status };
    case "recommendations":
      return { type: row.type, title: row.title, content: row.content };
    case "alerts":
      return { read: row.read, muted: row.muted };
    case "history":
      return {
        saved: true,
        ...(row.model === "Manual" ? { manual: row.prediction } : {}),
      };
    case "conversations":
      return { title: row.title, messages: row.messages };
    case "models":
      return Object.fromEntries(
        Object.entries(data).filter(([k]) => k !== "date"),
      );
    default:
      return data;
  }
}
export async function persist(key: string, value: unknown) {
  const actor = current;
  if (!actor) throw new Error("Sign in required.");
  const group = key.split(":")[0];
  if (group === "queue") {
    cache[key] = value;
    changed();
    return;
  }
  if (group === "prefs" || group === "config") {
    const saved = await request(
      group === "prefs" ? "/preferences" : "/admin/settings",
      json("PUT", value),
    );
    if (actor === current) {
      cache[key] = saved;
      changed();
    }
    return;
  }
  const path = endpoint(key);
  if (!path || !Array.isArray(value)) throw new Error("Unknown record type.");
  const prior = readCache<Row[]>(key, []);
  const old = new Map(prior.map((row) => [row.id, row]));
  const keep = new Set(value.map((row) => row.id));
  if (group === "dataset-versions") {
    const version = value[0];
    await request(
      path,
      json("POST", {
        name: version.name,
        ids: version.images.map((v: Row) => v.id),
      }),
    );
  } else {
    for (const row of value as Row[]) {
      const prev = old.get(row.id);
      if (prev === row || JSON.stringify(prev) === JSON.stringify(row))
        continue;
      const patch = ["users", "feedback", "history", "alerts"].includes(group);
      const url = prev
        ? path + "/" + row.id + (group === "alerts" ? "/read" : "")
        : group === "feedback"
          ? "/feedback"
          : path;
      const saved = await request<Row>(
        url,
        json(prev ? (patch ? "PATCH" : "PUT") : "POST", payload(group, row)),
      );
      if (!prev && group === "conversations") row.id = saved.id;
    }
    for (const row of prior)
      if (!keep.has(row.id)) await request(path + "/" + row.id, json("DELETE"));
  }
  const result = await collect(path);
  if (actor.id !== current?.id) return;
  cache[key] = result;
  if (actor.role === "admin") {
    const audit = await collect(paths.audit);
    if (actor.id !== current?.id) return;
    cache.audit = audit;
  }
  changed();
}
export async function commit<T>(key: string, value: T) {
  if (MOCK_MODE) {
    write(key, value);
    return true;
  }
  try {
    await persist(key, value);
    return true;
  } catch (error) {
    window.dispatchEvent(
      new CustomEvent("agro:error", { detail: (error as Error).message }),
    );
    return false;
  }
}
