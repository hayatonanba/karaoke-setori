// NOTE: 名前は IndexedDb ですが MVP では localStorage を使用しています。
// 要件上は IndexedDB/LocalStorage いずれでも可のため、まずは軽量な LS で実装。
// 将来的に容量やスキーマを拡張したい場合は IDB へ差し替え可能です。
type Stored<T> = { v: T; createdAt: number };

export function saveTTL<T>(key: string, value: T) {
  // SSR/Edge など window が無い環境では何もしない
  if (typeof window === "undefined") return;
  try {
    const rec: Stored<T> = { v: value, createdAt: Date.now() };
    window.localStorage.setItem(key, JSON.stringify(rec));
  } catch {
    // storage 不可時は無視（プライベートモード等）
  }
}

export function loadTTL<T>(key: string, ttlMs = 7 * 24 * 60 * 60 * 1000): T | null {
  // SSR/Edge など window が無い環境では保存値なし扱い
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(key);
  if (!raw) return null;
  try {
    const rec = JSON.parse(raw) as Stored<T>;
    if (Date.now() - rec.createdAt > ttlMs) {
      window.localStorage.removeItem(key);
      return null;
    }
    return rec.v;
  } catch {
    window.localStorage.removeItem(key);
    return null;
  }
}
