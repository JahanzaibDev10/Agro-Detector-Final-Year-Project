import { delay } from "./storage";
export class ApiError extends Error {
  constructor(
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}
const env = (import.meta as unknown as { env: Record<string, string> }).env;
export const API_BASE_URL =
  env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
export const MOCK_MODE = env.VITE_API_MODE !== "real";
let bearer: string | null = null;
export function setBearer(token: string | null) {
  bearer = token;
}
export async function request<T>(
  path: string,
  options: RequestInit = {},
  retries = 1,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const headers = new Headers(options.headers);
    if (!(options.body instanceof FormData))
      headers.set("Content-Type", "application/json");
    if (bearer) headers.set("Authorization", `Bearer ${bearer}`);
    const r = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
      credentials: "include",
    });
    if (!r.ok) throw new ApiError(`Request failed (${r.status})`, r.status);
    return r.status === 204 ? (undefined as T) : await r.json();
  } catch (e) {
    if (retries > 0 && (!options.method || options.method === "GET")) {
      await delay(600);
      return request<T>(path, options, retries - 1);
    }
    if (e instanceof ApiError) throw e;
    throw new ApiError(
      e instanceof DOMException && e.name === "AbortError"
        ? "Request timed out. Please retry."
        : "Unable to connect. Check your connection.",
      0,
    );
  } finally {
    clearTimeout(timer);
  }
}
export async function adapter<T>(
  path: string,
  mock: () => Promise<T>,
  options?: RequestInit,
) {
  return MOCK_MODE ? mock() : request<T>(path, options);
}
