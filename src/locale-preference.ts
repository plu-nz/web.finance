export type Preference = 'en' | 'pt' | 'es' | 'system';

const cookieName = 'plunz_locale';
const localKey = 'plunz.finance.locale';
const cookieAge = 60 * 60 * 24 * 400;

function valid(value: unknown): value is Preference {
  return value === 'en' || value === 'pt' || value === 'es' || value === 'system';
}

function plunzHost(): boolean {
  return typeof location !== 'undefined' && (location.hostname === 'plu.nz' || location.hostname.endsWith('.plu.nz'));
}

function readCookie(): Preference | undefined {
  if (!plunzHost()) return undefined;
  try {
    const part = document.cookie.split(';').map((item) => item.trim()).find((item) => item.startsWith(`${cookieName}=`));
    const value = part?.slice(cookieName.length + 1);
    return valid(value) ? value : undefined;
  } catch { return undefined; }
}

function writeCookie(preference: Preference): void {
  if (!plunzHost()) return;
  try { document.cookie = `${cookieName}=${preference}; Domain=plu.nz; Path=/; Max-Age=${cookieAge}; SameSite=Lax; Secure`; }
  catch { /* Local preference remains the fallback. */ }
}

export function readPreference(): Preference {
  const shared = readCookie();
  if (shared) {
    try { localStorage.setItem(localKey, shared); } catch { /* Shared cookie is still available. */ }
    return shared;
  }
  try {
    const local = localStorage.getItem(localKey);
    if (valid(local)) {
      if (local !== 'system') writeCookie(local);
      return local;
    }
  } catch { /* Follow the system language. */ }
  return 'system';
}

export function savePreference(preference: Preference): void {
  try { localStorage.setItem(localKey, preference); } catch { /* Shared cookie can still persist. */ }
  writeCookie(preference);
}
