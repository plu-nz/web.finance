import { describe, expect, it } from 'vitest';
import { clearSession, restoreSession, saveSession, sessionStorageKey } from './session';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => { data.delete(key); },
    setItem: (key, value) => { data.set(key, String(value)); },
  };
}
const now = 1_000_000;

describe('session token storage', () => {
  it('restores a token that is valid for more than a minute', () => {
    const storage = memoryStorage();
    saveSession({ value: 'abc', expiresAt: now + 600_000 }, storage);
    expect(restoreSession(now, storage)).toEqual({ value: 'abc', expiresAt: now + 600_000 });
  });

  it('discards and removes an expired or nearly expired token', () => {
    const storage = memoryStorage();
    saveSession({ value: 'abc', expiresAt: now + 30_000 }, storage);
    expect(restoreSession(now, storage)).toBeNull();
    expect(storage.getItem(sessionStorageKey)).toBeNull();
  });

  it('discards unreadable values', () => {
    const storage = memoryStorage();
    storage.setItem(sessionStorageKey, '{nope');
    expect(restoreSession(now, storage)).toBeNull();
    expect(storage.getItem(sessionStorageKey)).toBeNull();
  });

  it('overwrites on save and clears on demand', () => {
    const storage = memoryStorage();
    saveSession({ value: 'old', expiresAt: now + 600_000 }, storage);
    saveSession({ value: 'new', expiresAt: now + 700_000 }, storage);
    expect(restoreSession(now, storage)?.value).toBe('new');
    clearSession(storage);
    expect(storage.getItem(sessionStorageKey)).toBeNull();
  });
});
