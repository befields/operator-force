/** localStorage wrapper: every access is try/catch guarded, falls back to memory. */
const mem = new Map<string, string>();
let available: boolean | null = null;

export function storageAvailable(): boolean {
  if (available !== null) return available;
  try {
    const k = '__of_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    available = true;
  } catch {
    available = false;
  }
  return available;
}

export function getItem(key: string): string | null {
  try {
    if (storageAvailable()) return window.localStorage.getItem(key);
  } catch { /* fall through */ }
  return mem.get(key) ?? null;
}

export function setItem(key: string, value: string): void {
  try {
    if (storageAvailable()) { window.localStorage.setItem(key, value); return; }
  } catch { /* fall through */ }
  mem.set(key, value);
}
