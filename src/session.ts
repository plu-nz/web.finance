export interface StoredToken { value: string; expiresAt: number }

export const sessionStorageKey = 'plunz.finance.session';
const margin = 60_000;

function area(): Storage | null {
  try { return window.sessionStorage; } catch { return null; }
}

/** Keeps the access token in this tab's sessionStorage only. Never use localStorage for it. */
export function saveSession(token: StoredToken, storage: Storage | null = area()) {
  try { storage?.setItem(sessionStorageKey, JSON.stringify({ value: token.value, expiresAt: token.expiresAt })); } catch { /* Storage is optional. */ }
}

export function clearSession(storage: Storage | null = area()) {
  try { storage?.removeItem(sessionStorageKey); } catch { /* Storage is optional. */ }
}

/** Returns the stored token when it is still valid for at least a minute; removes it otherwise. */
export function restoreSession(now = Date.now(), storage: Storage | null = area()): StoredToken | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(sessionStorageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredToken>;
    if (typeof parsed.value === 'string' && parsed.value && typeof parsed.expiresAt === 'number' && parsed.expiresAt > now + margin) {
      return { value: parsed.value, expiresAt: parsed.expiresAt };
    }
  } catch { /* Fall through and discard the unreadable value. */ }
  clearSession(storage);
  return null;
}
