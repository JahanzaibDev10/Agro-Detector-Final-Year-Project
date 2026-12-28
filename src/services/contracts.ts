import type {
  User,
  Farm,
  Analysis,
  Page,
  Alert,
  DatasetImage,
  Knowledge,
  Model,
  Feedback,
  Audit,
} from "../types";
/** REST contract facade. The UI uses mock adapters until FastAPI is deployed. */
import { request } from "./api";
export interface LoginRequest {
  identifier: string;
  password: string;
}
export interface LoginResponse {
  user: User;
  access_token?: string;
  token_type?: "bearer";
}
export interface RegistrationRequest {
  name: string;
  mobile: string;
  email: string;
  password: string;
  district: string;
  language: "en" | "ur";
  consent: boolean;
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
  checkedAt: string;
  simulated: boolean;
  services: { name: string; status: string }[];
}
export interface ReportResponse {
  title: string;
  generatedAt: string;
  simulated: boolean;
  rows: Record<string, unknown>[];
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
  analysis: {
    soil: (file: File) => {
      const form = new FormData();
      form.append("image", file);
      return request<Analysis>("/analysis/soil", {
        method: "POST",
        body: form,
      });
    },
    leaf: (file: File) => {
      const form = new FormData();
      form.append("image", file);
      return request<Analysis>("/analysis/leaf", {
        method: "POST",
        body: form,
      });
    },
  },
  history: {
    list: (
      params: {
        page?: number;
        pageSize?: number;
        search?: string;
        type?: string;
        from?: string;
        to?: string;
      } = {},
    ) => request<Page<Analysis>>(`/history?${query(params)}`),
    get: (id: string) => request<Analysis>(`/history/${id}`),
    remove: (id: string) =>
      request<void>(`/history/${id}`, { method: "DELETE" }),
    report: (id: string) => request<ReportResponse>(`/history/${id}/report`),
  },
  fertilizer: (params: FertilizerRequest) =>
    request<FertilizerResponse>(`/advice/fertilizer?${query(params)}`),
  crops: (params: CropRequest) =>
    request<CropAdvice[]>(`/recommendations/crops?${query(params)}`),
  weather: {
    current: (location: string) =>
      request<WeatherResponse>(`/weather/current?${query({ location })}`),
    forecast: (location: string) =>
      request<ForecastDay[]>(`/weather/forecast?${query({ location })}`),
  },
  alerts: {
    list: () => request<Alert[]>("/alerts"),
    mute: (id: string, muted: boolean) =>
      request<Alert>(`/alerts/${id}/mute`, json("PATCH", { muted })),
  },
  irrigation: (body: IrrigationRequest) =>
    request<IrrigationResponse>("/irrigation/plan", json("POST", body)),
  chat: (body: ChatRequest) =>
    request<{ text: string; conversationId: string; simulated: boolean }>(
      "/chat/message",
      json("POST", body),
    ),
  feedback: (body: Omit<Feedback, "id" | "status" | "date">) =>
    request<Feedback>("/feedback", json("POST", body)),
  admin: {
    uploadDataset: (
      type: "soil" | "leaf",
      files: File[],
      metadata: Partial<DatasetImage>,
    ) => {
      const form = new FormData();
      files.forEach((f) => form.append("images", f));
      form.append("metadata", JSON.stringify(metadata));
      return request<DatasetImage[]>(`/admin/datasets/${type}`, {
        method: "POST",
        body: form,
      });
    },
    reports: (params: { from?: string; to?: string; category?: string }) =>
      request<ReportResponse>(`/admin/reports?${query(params)}`),
    createKnowledge: (body: Knowledge) =>
      request<Knowledge>("/admin/knowledge-base", json("POST", body)),
    updateKnowledge: (id: string, body: Knowledge) =>
      request<Knowledge>(`/admin/knowledge-base/${id}`, json("PUT", body)),
    users: (params: {
      page?: number;
      search?: string;
      district?: string;
      status?: string;
    }) => request<Page<User>>(`/admin/users?${query(params)}`),
    updateUser: (id: string, body: Partial<User>) =>
      request<User>(`/admin/users/${id}`, json("PATCH", body)),
    promoteModel: (id: string) =>
      request<Model>(`/admin/models/${id}/promote`, { method: "POST" }),
    audit: (params: { from?: string; to?: string; search?: string }) =>
      request<Page<Audit>>(`/admin/audit-logs?${query(params)}`),
  },
  health: () => request<HealthResponse>("/health"),
};
