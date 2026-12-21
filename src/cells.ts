/** Helpers for raw Google Sheets cells, which may be strings, numbers (CPF, CNPJ, mcc) or blanks. */

export function cellText(value: unknown): string {
  if (value == null) return '';
  return String(value).trim();
}

/**
 * Digit-only identifiers (CPF, CNPJ, mcc, prefixes) as a canonical string: numbers lose their `.0`,
 * formatted documents lose punctuation, and leading zeros are ignored. Returns null for other text.
 */
export function normalizeNumeric(value: unknown): string | null {
  const text = cellText(value);
  let digits: string | null = null;
  if (/^\d+(\.0+)?$/.test(text)) digits = text.replace(/\.0+$/, '');
  else if (/^[\d.\-/\s]+$/.test(text) && /\d{3}/.test(text)) digits = text.replace(/\D/g, '');
  return digits === null ? null : digits.replace(/^0+(?=\d)/, '');
}

/** Lookup key: numeric identifiers are canonicalized, other text is trimmed and lowercased. */
export function keyOf(value: unknown): string {
  return normalizeNumeric(value) ?? cellText(value).normalize('NFC').toLowerCase();
}

/** Equality used by rules: canonical numbers, otherwise case-insensitive text. */
export function sameValue(a: unknown, b: unknown): boolean {
  return keyOf(a) === keyOf(b);
}

/** Lowercase text without accents, for matching header and operator names. */
export function plain(value: unknown): string {
  return cellText(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function headerNames(rows: unknown[][], lower = false): string[] {
  return (rows[0] ?? []).map((value) => lower ? plain(value) : String(value ?? '').trim());
}

/** Turns rows under a header row into objects, skipping rows that are entirely blank. */
export function table(rows: unknown[][], lower = false): Array<Record<string, unknown>> {
  if (!rows.length) return [];
  const headers = headerNames(rows, lower);
  return rows.slice(1).filter((row) => row.some((value) => value !== '' && value != null)).map((row) =>
    Object.fromEntries(headers.map((header, index) => [header, row[index] ?? '']))
  );
}

export const isYes = (value: unknown) => /^(sim|s|yes|y|true|verdadeiro|1|x)$/.test(plain(value));
export const isNo = (value: unknown) => /^(nao|n|no|false|falso|0)$/.test(plain(value));
