import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildClassifier, type Tabs } from './classify';
import { fixedSuggestions, groupForCategory, planBatch, planEdit, categoryOptions } from './edits';
import { parseNature } from './nature';
import { categoryBreakdown, flowTotals, natureTotals, spendingByBank } from './insights';
import { budgetReport } from './budgets';
import { buildRuleRow, withAdjustments, withNatureHeader, withRule } from './rules';
import { addNatureColumn, adjustmentRows, appendRule, columnLetter, findNatureColumns, parseTransactions, parseWorkbook, saveAdjustments, type Transaction } from './sheets';
import { activeFilterCount, emptyFilters, filterTransactions, monthlySeries, natureOf, summarize } from './transactions';

const settings = { spreadsheetId: 's', accessToken: 'tok' };
const txHeader = ['transaction_id', 'account_id', 'data', 'valor', 'sentido', 'descricao', 'mcc'];
const tx = (id: string, description: string, amount = -10, mcc: number | '' = '') => [id, 'a1', '2026-03-10', amount, amount < 0 ? 'OUTFLOW' : 'INFLOW', description, mcc];
const catalogRows = (nature: boolean, cells: Record<string, string> = {}) => [
  ['categoria', 'grupo', 'conta_no_resumo', 'ordem', 'obs', ...(nature ? ['natureza'] : [])],
  ...[['Casa e contas', 'Gasto', 'sim'], ['Lazer', 'Gasto', 'sim'], ['Fatura de cartão', 'Gasto', 'sim'], ['Novidade', 'Gasto', 'sim'], ['Salário', 'Entrada', 'sim'], ['Guardado', 'Reserva', 'não']]
    .map(([name, group, counts], index) => [name, group, counts, index + 1, '', ...(nature ? [cells[name] ?? ''] : [])]),
];
const rulesHeader = ['prioridade', 'campo', 'operador', 'valor', 'categoria', 'grupo', 'tipo', 'ativa', 'obs', 'natureza'];
const regras = [rulesHeader,
  [10, 'descricao', 'igual', 'aluguel', 'Casa e contas', 'Gasto', '', 'sim', '', 'Variável'],
  [20, 'descricao', 'igual', 'cinema', 'Lazer', 'Gasto', '', 'sim', '', 'FIXO'],
  [99, '(qualquer)', 'Lazer', 'Gasto'],
];
const adjustmentsHeader = ['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em', 'natureza'];
const adjustment = (id: string, category = '', group = '', nature = '') => [id, category, group, '', '2026-03-11T00:00:00.000Z', nature];
const tabs = (over: Tabs = {}): Tabs => ({
  transacoes: [txHeader, tx('r', 'aluguel'), tx('c', 'cinema'), tx('n', 'outra')],
  categorias: catalogRows(true, { 'Casa e contas': 'fixo', Lazer: 'variável' }),
  regras,
  ajustes: [adjustmentsHeader],
  ...over,
});
const parse = (over: Tabs = {}) => parseWorkbook(tabs(over));
const byId = (rows: Transaction[], id: string) => rows.find((row) => row.id === id)!;

afterEach(() => vi.unstubAllGlobals());

describe('nature resolution', () => {
  it('reads fixo and variável with any case or accents, and nothing else', () => {
    expect(['Fixo', ' FIXO ', 'variável', 'Variavel'].map(parseNature)).toEqual(['fixed', 'fixed', 'variable', 'variable']);
    expect(['', 'fixa', 'sempre', undefined].map(parseNature)).toEqual([undefined, undefined, undefined, undefined]);
  });
  it('takes the adjustment, then the rule, then the category, then undefined', () => {
    const rows = parse({ ajustes: [adjustmentsHeader, adjustment('r', '', '', 'variável'), adjustment('r', '', '', 'fixo')] }).rows;
    expect(byId(rows, 'r')).toMatchObject({ nature: 'fixed', autoNature: 'variable', natureExplicit: true });
    expect(byId(parse().rows, 'r')).toMatchObject({ nature: 'variable', natureExplicit: true });
    expect(byId(parse().rows, 'n')).toMatchObject({ nature: 'variable' });
    expect(byId(parse().rows, 'n').natureExplicit).toBeUndefined();
    expect(byId(parse({ categorias: catalogRows(true) }).rows, 'n').nature).toBeUndefined();
  });
  it('drops the rule nature when an adjustment changes the category, and keeps it otherwise', () => {
    const moved = parse({ ajustes: [adjustmentsHeader, adjustment('r', 'Novidade', 'Gasto')] }).rows;
    expect(byId(moved, 'r').nature).toBeUndefined();
    const same = parse({ ajustes: [adjustmentsHeader, adjustment('r', 'Casa e contas', 'Gasto')] }).rows;
    expect(byId(same, 'r').nature).toBe('variable');
  });
  it('treats unknown adjustment and rule text as inherit', () => {
    const rows = parse({ ajustes: [adjustmentsHeader, adjustment('r', '', '', 'talvez')] }).rows;
    expect(byId(rows, 'r').nature).toBe('variable');
  });
  it('uses built-in defaults only when categorias has no natureza header', () => {
    const catalog = (rows?: unknown[][]) => buildClassifier({ categorias: rows });
    for (const source of [catalog(catalogRows(false)), catalog()]) {
      expect(source.categoryNature('Casa e contas')).toBe('fixed');
      for (const name of ['Alimentação', 'Transporte', 'Saúde', 'Lazer', 'Compras', 'Outros gastos', 'Pix para pessoas']) expect(source.categoryNature(name)).toBe('variable');
      expect(source.categoryNature('Fatura de cartão')).toBeUndefined();
      expect(source.categoryNature('Novidade')).toBeUndefined();
    }
    expect(catalog(catalogRows(true)).categoryNature('Casa e contas')).toBeUndefined();
  });
  it('works without any natureza column, in both layouts', () => {
    const rows = parse({ regras: regras.map((row) => row.slice(0, 9)), categorias: catalogRows(false), ajustes: [adjustmentsHeader.slice(0, 5)] }).rows;
    expect(rows.map((row) => row.nature)).toEqual(['fixed', 'variable', 'variable']);
    const legacy = parseTransactions([['Transaction ID', 'Data', 'Valor com Sinal', 'Grupo', 'Categoria'], ['x', '2026-01-01', -1, 'Gasto', 'Casa e contas']], []);
    expect(legacy[0].nature).toBe('fixed');
  });
  it('has no nature for reserve rows or categories left out of the summary', () => {
    const { rows, catalog } = parse({ ajustes: [adjustmentsHeader, adjustment('r', 'Guardado', 'Reserva')] });
    expect(natureOf(byId(rows, 'r'), catalog.summary)).toBeNull();
  });
});

describe('edits', () => {
  const review = () => byId(parse().rows, 'n');
  it('keeps the review flag and source on a nature-only edit', () => {
    const { entry, natureOnly } = planEdit(review(), { category: 'Lazer', group: 'Gasto', nature: 'fixed' });
    expect(natureOnly).toBe(true);
    expect(entry).toEqual({ id: 'n', category: '', group: '', nature: 'fixed' });
    const after = byId(parseWorkbook(withAdjustments(tabs(), adjustmentRows([entry], 5))).rows, 'n');
    expect(after).toMatchObject({ category: 'Lazer', nature: 'fixed', review: true, source: { kind: 'fallback' } });
  });
  it('carries the previous category and group on a nature-only edit, and the nature on a category edit', () => {
    const categorized = byId(parse({ ajustes: [adjustmentsHeader, adjustment('n', 'Novidade', 'Gasto', 'fixo')] }).rows, 'n');
    expect(planEdit(categorized, { category: 'Novidade', group: 'Gasto', nature: 'variable' }).entry).toEqual({ id: 'n', category: 'Novidade', group: 'Gasto', nature: 'variable' });
    expect(planEdit(categorized, { category: 'Lazer', group: 'Gasto' }).entry).toEqual({ id: 'n', category: 'Lazer', group: 'Gasto', nature: 'fixed' });
  });
  it('returns to automatic', () => {
    const fixed = byId(parse({ ajustes: [adjustmentsHeader, adjustment('n', '', '', 'fixo')] }).rows, 'n');
    const { entry } = planEdit(fixed, { category: 'Lazer', group: 'Gasto', nature: '' });
    expect(entry).toEqual({ id: 'n', category: '', group: '' });
    const after = byId(parseWorkbook(withAdjustments(tabs({ ajustes: [adjustmentsHeader, adjustment('n', '', '', 'fixo')] }), adjustmentRows([entry], 5))).rows, 'n');
    expect(after.nature).toBe('variable');
    expect(after.natureExplicit).toBeUndefined();
  });
  it('plans batches: category with carried nature, nature only, and rows that need nothing', () => {
    const rows = parse({ transacoes: [txHeader, tx('r', 'aluguel'), tx('n', 'outra'), tx('i', 'pagamento', 100)], ajustes: [adjustmentsHeader, adjustment('r', '', '', 'fixo')], regras: [rulesHeader, [50, 'descricao', 'igual', 'pagamento', 'Salário', 'Entrada', '', 'sim', ''], ...regras.slice(1)] }).rows;
    expect(planBatch(rows, { category: 'Novidade', group: 'Gasto' }).map((item) => item.nature)).toEqual(['fixed', undefined, undefined]);
    expect(planBatch(rows, { category: '', group: '', nature: 'fixed' })).toEqual([{ id: 'n', category: '', group: '', nature: 'fixed' }]);
    expect(planBatch(rows, { category: '', group: '', nature: '' })).toEqual([{ id: 'r', category: '', group: '' }]);
  });
  it('lists categories in order, keeps an unlisted one, and maps a category to its group', () => {
    const { catalog } = parse();
    expect(categoryOptions(catalog.categories, 'Antiga')).toEqual([...catalog.categories, 'Antiga']);
    expect(categoryOptions(catalog.categories, 'Lazer')).toEqual(catalog.categories);
    expect(groupForCategory(catalog, 'Salário', false)).toBe('Entrada');
    expect(groupForCategory(catalog, 'Desconhecida', false)).toBe('');
    const split = buildClassifier({ categorias: [['categoria', 'grupo'], ['Outros', 'Gasto / Entrada']] }).catalog;
    expect([groupForCategory(split, 'Outros', false), groupForCategory(split, 'Outros', true)]).toEqual(['Gasto', 'Entrada']);
  });
});

describe('totals and filter', () => {
  const rows = () => parse({
    transacoes: [txHeader, tx('r', 'aluguel', -100), tx('c', 'cinema', -30), tx('n', 'outra', -7.5), tx('u', 'x', -2.5), tx('i', 'pagamento', 500)],
    ajustes: [adjustmentsHeader, adjustment('u', 'Novidade', 'Gasto'), adjustment('i', 'Salário', 'Entrada')],
  });
  it('splits income and spending so they add up to the period totals', () => {
    const { rows: list, catalog } = rows();
    const totals = natureTotals(list, catalog.summary);
    expect(totals).toEqual({ income: 500, fixed: 30, variable: 107.5, undefined: 2.5, fixedShare: 30 / 500 });
    expect(totals.fixed + totals.variable + totals.undefined).toBe(flowTotals(list, catalog.summary).outgoing);
    expect(totals.income).toBe(flowTotals(list, catalog.summary).incoming);
  });
  it('has no share without income', () => {
    expect(natureTotals([]).fixedShare).toBeNull();
  });
  it('filters by nature and counts the filter', () => {
    const { rows: list, catalog } = rows();
    const ids = (nature: 'income' | 'fixed' | 'undefined') => filterTransactions(list, { ...emptyFilters, nature }, 'en', catalog.summary).map((row) => row.id);
    expect([ids('income'), ids('fixed'), ids('undefined')]).toEqual([['i'], ['c'], ['u']]);
    expect(activeFilterCount({ ...emptyFilters, nature: 'fixed' })).toBe(1);
    expect(filterTransactions(list, emptyFilters, 'en')).toHaveLength(5);
  });
});

describe('fixed suggestions', () => {
  const row = (id: string, month: string, over: Partial<Transaction> = {}): Transaction => ({
    id, date: `2026-${month}-05`, month: `2026-${month}`, account: 'A', description: 'Streaming', type: '', group: 'Gasto', category: 'Lazer', amount: -40, nature: 'variable', ...over,
  });
  const today = new Date(2026, 3, 10);
  it('suggests recurring series and installments that are variable or undefined', () => {
    const series = [row('1', '01'), row('2', '02'), row('3', '03'), row('4', '04', { nature: undefined })];
    expect([...fixedSuggestions(series, today)]).toEqual(['1', '2', '3', '4']);
    expect([...fixedSuggestions([row('p', '04', { description: 'TV', installment: { number: 1, total: 3 } })], today)]).toEqual(['p']);
    expect([...fixedSuggestions([row('once', '04', { description: 'Once' })], today)]).toEqual([]);
  });
  it('stays quiet after the user chose a nature, and for fixed rows', () => {
    const series = [row('1', '01', { natureExplicit: true }), row('2', '02', { nature: 'fixed' }), row('3', '03'), row('4', '04')];
    expect([...fixedSuggestions(series, today)]).toEqual(['3', '4']);
  });
});

describe('natureza writes', () => {
  function stub(...responses: Array<unknown>) {
    const calls: Array<{ url: string; method: string; body?: any }> = [];
    vi.stubGlobal('fetch', vi.fn(async (url: URL | string, init?: RequestInit) => {
      calls.push({ url: decodeURIComponent(String(url)), method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : undefined });
      return new Response(JSON.stringify(responses.shift() ?? {}), { status: 200 });
    }));
    return calls;
  }
  const entry = { id: 't', category: 'Lazer', group: 'Gasto' };
  const header = (names: string[]) => ({ values: [names] });
  const grid = (title: string, columnCount: number) => ({ sheets: [{ properties: { sheetId: 7, title, gridProperties: { columnCount } } }] });

  it('keeps A:E on a sheet without the column when no nature is involved', async () => {
    const calls = stub(header(adjustmentsHeader.slice(0, 5)), {});
    expect(await saveAdjustments(settings, [entry])).toBe(-1);
    expect(calls[1].url).toContain("'ajustes'!A:E:append");
    expect(calls[1].body.values[0]).toHaveLength(5);
  });
  it('refuses a nature before the header exists, without writing', async () => {
    const calls = stub(header(adjustmentsHeader.slice(0, 5)));
    await expect(saveAdjustments(settings, [{ ...entry, nature: 'fixed' }])).rejects.toMatchObject({ code: 'MISSING_NATURE_COLUMN' });
    expect(calls).toHaveLength(1);
  });
  it('writes the nature under its header, wherever it is', async () => {
    const calls = stub(header([...adjustmentsHeader.slice(0, 5), 'extra', 'Natureza']), {});
    expect(await saveAdjustments(settings, [{ ...entry, nature: 'variable' }, entry])).toBe(6);
    expect(calls[1].url).toContain("'ajustes'!A:G:append");
    expect(calls[1].body.values[0].slice(5)).toEqual(['', 'variável']);
    expect(calls[1].body.values[1]).toHaveLength(5);
  });
  it('reports the tabs that miss the header, skipping a missing or empty ajustes', async () => {
    stub(header(adjustmentsHeader.slice(0, 5)), header(rulesHeader));
    expect(await findNatureColumns(settings, ['ajustes', 'regras'])).toEqual({ columns: { regras: 9 }, missing: ['ajustes'] });
    stub({});
    expect(await findNatureColumns(settings, ['ajustes'])).toEqual({ columns: {}, missing: [] });
  });
  it('adds only the header cell, after the last filled one', async () => {
    const calls = stub(header([...adjustmentsHeader.slice(0, 5), 'mine']), grid('ajustes', 26), {});
    expect(await addNatureColumn(settings, 'ajustes')).toBe(6);
    expect(calls.map((call) => call.method)).toEqual(['GET', 'GET', 'PUT']);
    expect(calls[0].url).toContain('valueRenderOption=FORMULA');
    expect(calls[2].url).toContain("'ajustes'!G1:G1".slice(0, 12));
    expect(calls[2].body).toEqual({ values: [['natureza']] });
  });
  it('grows a grid that is too narrow', async () => {
    const calls = stub(header(rulesHeader.slice(0, 9)), grid('regras', 9), {}, {});
    expect(await addNatureColumn(settings, 'regras')).toBe(9);
    expect(calls[2].body.requests[0].appendDimension).toEqual({ sheetId: 7, dimension: 'COLUMNS', length: 1 });
    expect(calls[3].url).toContain("'regras'!J1");
  });
  it('does not write when the header is already there', async () => {
    const calls = stub(header(rulesHeader));
    expect(await addNatureColumn(settings, 'regras')).toBe(9);
    expect(calls).toHaveLength(1);
  });
  it('names columns', () => {
    expect([0, 5, 25, 26].map(columnLetter)).toEqual(['A', 'F', 'Z', 'AA']);
  });
  it('stores the nature of a new rule and applies it locally', async () => {
    const row = buildRuleRow(5, { field: 'descricao', value: 'outra' }, 'Lazer', 'Gasto', 'd', 'fixed', 9);
    expect(row[9]).toBe('fixo');
    const calls = stub({});
    await appendRule(settings, row);
    expect(calls[0].url).toContain("'regras'!A:J:append");
    const local = withRule(withNatureHeader(tabs({ regras: regras.map((cells) => cells.slice(0, 9)) }), 'regras', 9), row);
    expect(byId(parseWorkbook(local).rows, 'n')).toMatchObject({ nature: 'fixed', natureExplicit: true });
    expect(buildRuleRow(5, { field: 'descricao', value: 'x' }, 'C', 'G', 'd')).toHaveLength(9);
  });
});

describe('other aggregations', () => {
  it('agree with the expense total when a refund is involved', () => {
    const rows: Transaction[] = [
      { id: 'a', date: '2026-03-01', month: '2026-03', account: 'A', description: 'a', type: '', group: 'Gasto', category: 'Lazer', amount: -100, nature: 'variable' },
      { id: 'b', date: '2026-03-02', month: '2026-03', account: 'B', description: 'b', type: '', group: 'Gasto', category: 'Casa', amount: -20, nature: 'fixed' },
      { id: 'r', date: '2026-03-03', month: '2026-03', account: 'C', description: 'r', type: '', group: 'Gasto', category: 'Compras', amount: 150, refund: true },
    ];
    const total = summarize(rows).outgoing;
    expect(total).toBe(-30);
    expect(flowTotals(rows).outgoing).toBe(total);
    expect(monthlySeries(rows)[0]).toMatchObject({ expense: -30, max: 1 });
    const natures = natureTotals(rows);
    expect(natures.fixed + natures.variable + natures.undefined).toBe(total);
    const categories = categoryBreakdown(rows, null);
    expect(categories.reduce((sum, item) => sum + item.amount, 0)).toBe(total);
    expect(categories.map((item) => item.share)).toEqual([100 / 120, 20 / 120, 0]);
    const banks = spendingByBank(rows);
    expect(banks.reduce((sum, item) => sum + item.amount, 0)).toBe(total);
    expect(banks.every((item) => item.share >= 0 && item.share <= 1)).toBe(true);
    const budgets = budgetReport(rows, new Map([['compras', { category: 'Compras', limit: 100 }]]), new Date(2026, 2, 20));
    expect(budgets.lines[0].spent).toBe(-150);
    expect(budgets.lines[0].spent + budgets.unbudgeted).toBe(total);
  });
});
