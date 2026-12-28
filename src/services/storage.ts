export function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(`agro:${key}`);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}
export function write<T>(key: string, value: T) {
  localStorage.setItem(`agro:${key}`, JSON.stringify(value));
  window.dispatchEvent(new Event("agro:data"));
  return value;
}
export const uid = () => crypto.randomUUID();
export const delay = (ms = 450) =>
  new Promise((resolve) => setTimeout(resolve, ms));
