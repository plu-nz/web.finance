import { plain } from './cells';

/** How a spending row is planned: `fixed` or `variable`. Income is derived, and no value means undefined. */
export type SpendingNature = 'fixed' | 'variable';
export type Nature = 'income' | SpendingNature | 'undefined';

/** Header of the optional column in `categorias`, `ajustes` and `regras`. */
export const natureHeader = 'natureza';
/** What Finance writes to the sheet. */
export const natureCells: Record<SpendingNature, string> = { fixed: 'fixo', variable: 'variável' };

/** `fixo` or `variável`, accents and case ignored. Blank or unknown text means "inherit". */
export function parseNature(value: unknown): SpendingNature | undefined {
  const text = plain(value);
  return text === 'fixo' ? 'fixed' : text === 'variavel' ? 'variable' : undefined;
}

/** Position of the `natureza` header in a header row, or -1. */
export const natureColumn = (header: unknown[] | undefined) => (header ?? []).findIndex((cell) => plain(cell) === natureHeader);

/** Used only when `categorias` has no `natureza` header at all. Anything else is undefined. */
const defaults = new Map<string, SpendingNature>(([
  ['Casa e contas', 'fixed'],
  ['Alimentação', 'variable'], ['Transporte', 'variable'], ['Saúde', 'variable'], ['Lazer', 'variable'],
  ['Compras', 'variable'], ['Outros gastos', 'variable'], ['Pix para pessoas', 'variable'],
] as Array<[string, SpendingNature]>).map(([name, nature]) => [plain(name), nature]));
export const defaultNature = (category: string) => defaults.get(plain(category));
