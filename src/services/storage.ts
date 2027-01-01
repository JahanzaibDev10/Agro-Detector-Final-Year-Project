import { MOCK_MODE } from "./api";
import { readCache } from "./workspace";
export function read<T>(key: string, fallback: T): T {
  if (!MOCK_MODE && key !== "theme") return readCache(key, fallback);
  try {
    const v = localStorage.getItem(`agro:${key}`);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}
export function write<T>(key: string, value: T) {
  if (!MOCK_MODE && key !== "theme")
    throw new Error("API write required for " + key);
  localStorage.setItem(`agro:${key}`, JSON.stringify(value));
  window.dispatchEvent(new Event("agro:data"));
  return value;
}
export const uid = () => crypto.randomUUID();
export const delay = (ms = 450) =>
  new Promise((resolve) => setTimeout(resolve, ms));
