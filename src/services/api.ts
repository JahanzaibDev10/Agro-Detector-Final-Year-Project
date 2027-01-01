import { delay } from "./storage";
export class ApiError extends Error {
  constructor(
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";
export const MOCK_MODE =
  import.meta.env.DEV &&
  (import.meta.env.MODE === "test" || import.meta.env.MODE === "fixtures");
export async function request<T>(
  path: string,
  options: RequestInit = {},
  retries = 1,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    path === "/contact" ||
      path.endsWith("/retry") ||
      path.endsWith("request-verification")
      ? 60000
      : 15000,
  );
  try {
    const headers = new Headers(options.headers);
    if (!(options.body instanceof FormData))
      headers.set("Content-Type", "application/json");
    const r = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
      credentials: "include",
    });
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      if (
        r.status === 401 &&
        path !== "/auth/login" &&
        body.detail !== "Invalid credentials."
      )
        window.dispatchEvent(new Event("agro:expired"));
      throw new ApiError(
        typeof body.detail === "string"
          ? body.detail
          : "Request failed (" + r.status + ")",
        r.status,
      );
    }
    return r.status === 204 ? (undefined as T) : await r.json();
  } catch (e) {
    if (
      !(e instanceof ApiError) &&
      retries > 0 &&
      (!options.method || options.method === "GET")
    ) {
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
