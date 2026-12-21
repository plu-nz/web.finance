/** Bank name colors: validation and a contrast guard for the dark interface. */

/** Darkest-to-lightest surfaces the bank names are drawn on (see `--bg`, `--surface`, `--surface-soft`). */
export const surfaces = ['#0f0f0f', '#1c1c1c', '#252525'] as const;
export const minContrast = 4.5;

/** Accepts only `#RGB` or `#RRGGBB` and returns lowercase `#rrggbb`; anything else is ''. */
export function validColor(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : '';
  const match = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(text);
  if (!match) return '';
  const hex = match[1].length === 3 ? [...match[1]].map((c) => c + c).join('') : match[1];
  return `#${hex.toLowerCase()}`;
}

function channels(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast ratio between two `#rrggbb` colors. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Lightens a color toward white until it reaches `minContrast` on every surface. '' for an invalid color. */
export function readableColor(value: unknown, background: readonly string[] = surfaces): string {
  const color = validColor(value);
  if (!color) return '';
  const base = channels(color);
  for (let step = 0; step <= 20; step++) {
    const t = step / 20;
    const candidate = `#${base.map((c) => Math.round(c + (255 - c) * t).toString(16).padStart(2, '0')).join('')}`;
    if (background.every((surface) => contrastRatio(candidate, surface) >= minContrast)) return candidate;
  }
  return '#ffffff';
}
