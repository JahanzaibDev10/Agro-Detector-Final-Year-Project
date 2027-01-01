import type {
  User,
  Farm,
  Analysis,
  Page,
  Alert,
  DatasetImage,
  Knowledge,
  Feedback,
  Audit,
} from "../types";
/** Original SDS proposals for future providers. See data.ts for live operations. */
import { request } from "./api";
export interface LoginRequest {
  identifier: string;
  admin?: boolean;
  remember?: boolean;
  password: string;
}
export type LoginResponse = User;
export interface RegistrationRequest {
  name: string;
  mobile: string;
  email: string;
  password: string;
  district: string;
}
export interface WeatherResponse {
  location: string;
  temp: number;
  feels: number;
  humidity: number;
  wind: number;
  rain: number;
  condition: string;
  updated: string;
}
export interface ForecastDay {
  date: string;
  high: number;
  low: number;
  rainProbability: number;
  condition: string;
}
export interface CropRequest {
  soil: string;
  district: string;
  season: string;
  acres: number;
  irrigation: string;
  previousCrop?: string;
}
export interface CropAdvice {
  crop: string;
  suitability: number;
  illustrative: boolean;
  season: string;
  soilCompatibility: string;
  water: string;
  conditions: string;
  explanation: string;
}
export interface FertilizerRequest {
  crop: string;
  soil: string;
  acres: number;
  growthStage: string;
  labInformation?: string;
}
export interface FertilizerResponse {
  general: string;
  nitrogen: string;
  phosphorus: string;
  potassium: string;
  organic: string[];
  safety: string[];
  disclaimer: string;
}
export interface IrrigationRequest {
  crop: string;
  soil: string;
  growthStage: string;
  acres: number;
  location: string;
  method: string;
}
export interface IrrigationResponse {
  id: string;
  timing: string;
  weather: string;
  retention: string;
  guidance: string;
  warnings: string[];
  schedule: { date: string; action: string }[];
  advisory: true;
}
export interface ChatRequest {
  text: string;
  language: "en" | "ur";
  context?: { analysisId: string; consent: true };
  conversationId?: string;
}
export interface HealthResponse {
  backend: { status: string; checked_at: string };
  database: { status: string; checked_at: string; latency_ms: number };
  weather: string;
  chatbot: string;
  inference: string;
}
const query = (v: object) =>
  new URLSearchParams(
    Object.entries(v)
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => [k, String(v)]),
  ).toString();
const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});
export function imageMultipart(
  image: string,
  extra: Record<string, string> = {},
) {
  const form = new FormData();
  const [header, base64] = image.split(",");
  if (!base64) throw new Error("A valid compressed image is required.");
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  form.append(
    "image",
    new Blob([bytes], {
      type: header.match(/data:(.*);/)?.[1] || "image/jpeg",
    }),
    "field-image.jpg",
  );
  for (const [key, value] of Object.entries(extra)) form.append(key, value);
  return form;
}
export const rest = {
  auth: {
    register: (body: RegistrationRequest) =>
      request<LoginResponse>("/auth/register", json("POST", body)),
    login: (body: LoginRequest) =>
      request<LoginResponse>("/auth/login", json("POST", body)),
    logout: () => request<void>("/auth/logout", { method: "POST" }),
  },
  profile: {
    get: () => request<Farm>("/profile"),
    save: (body: Farm) => request<Farm>("/profile", json("PUT", body)),
  },
  history: {
    list: (params: { page?: number; pageSize?: number } = {}) =>
      request<Page<Analysis>>("/detections?" + query(params)),
    get: (id: string) => request<Analysis>("/detections/" + id),
    remove: (id: string) =>
      request<{ ok: boolean }>("/detections/" + id, { method: "DELETE" }),
  },
  alerts: {
    list: () => request<Page<Alert>>("/notifications"),
    mute: (id: string, muted: boolean) =>
      request<Alert>(
        "/notifications/" + id + "/read",
        json("PATCH", { muted }),
      ),
  },
  feedback: (
    body: Pick<Feedback, "type" | "rating" | "content"> & { analysis?: string },
  ) => request<Feedback>("/feedback", json("POST", body)),
  admin: {
    uploadDataset: (body: Omit<DatasetImage, "id">) =>
      request<DatasetImage>("/admin/datasets", json("POST", body)),
    createKnowledge: (body: Omit<Knowledge, "updated" | "id">) =>
      request<Knowledge>("/admin/knowledge-base", json("POST", body)),
    updateKnowledge: (id: string, body: Omit<Knowledge, "updated" | "id">) =>
      request<Knowledge>("/admin/knowledge-base/" + id, json("PUT", body)),
    users: (params: { page?: number; pageSize?: number } = {}) =>
      request<Page<User>>("/admin/users?" + query(params)),
    updateUser: (id: string, body: Partial<Pick<User, "status" | "role">>) =>
      request<User>("/admin/users/" + id, json("PATCH", body)),
    audit: (params: { page?: number; pageSize?: number } = {}) =>
      request<Page<Audit>>("/admin/activity-logs?" + query(params)),
  },
  health: () => request<HealthResponse>("/health/services"),
};
