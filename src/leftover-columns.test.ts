import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Tabs } from './classify';
import { canCreateRules } from './rules';
import { appendRule, parseTransactions, parseWorkbook, readWorkbook, saveAdjustments, type Transaction } from './sheets';

/**
 * Compatibility with sheets written by an earlier version: a `natureza` column in `ajustes`, `regras` or `categorias`,
 * and `ajustes` rows with a blank category and group.
 */

const settings = { spreadsheetId: 's', accessToken: 'tok' };
const txHeader = ['transaction_id', 'account_id', 'data', 'valor', 'sentido', 'descricao', 'operation_type'];
const tx = (id: string, description: string, amount = -10, account = 'check', date = '2026-03-10') => [id, account, date, amount, amount < 0 ? 'OUTFLOW' : 'INFLOW', description, 'PIX'];
const adjustmentsHeader = ['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em', 'natureza'];
const older = (id: string) => [id, 'Casa', 'Gasto', 'older', '2026-03-11', ''];
const blank = (id: string) => [id, '', '', 'blank', '2026-03-12', 'fixo'];
const rulesHeader = ['prioridade', 'campo', 'operador', 'valor', 'categoria', 'grupo', 'tipo', 'ativa', 'obs', 'natureza'];
const workbook: Tabs = {
  transacoes: [txHeader, tx('a', 'mercado'), tx('b', 'outra'), tx('out', 'Pagamento de fatura', -100), tx('buy', 'loja', -100, 'card', '2026-03-05'), tx('back', 'ESTORNO', 100, 'card')],
  contas: [['account_id', 'connection_id', 'apelido', 'tipo'], ['card', 'bank', 'Card', 'cartao'], ['check', 'bank', 'Checking', 'corrente']],
  categorias: [['categoria', 'grupo', 'conta_no_resumo', 'ordem', 'obs', 'natureza'], ['Casa', 'Gasto', 'sim', 1, '', 'fixo'], ['Outros', 'Gasto', 'sim', 2, '', 'variável']],
  // The fallback row has its cells shifted left, with the leftover value far to the right.
  regras: [rulesHeader, [10, 'descricao', 'igual', 'mercado', 'Casa', 'Gasto', '', 'sim', '', 'fixo'], [99, '(qualquer)', 'Outros', 'Gasto', '', '', '', '', '', 'variável']],
  ajustes: [adjustmentsHeader],
};
const byId = (rows: Transaction[], id: string) => rows.find((row) => row.id === id)!;

/** Serves the tabs cut to the requested columns, as the Sheets API does, and records every call. */
function stub(tabs: Tabs) {
  const calls: Array<{ url: string; method: string }> = [];
  vi.stubGlobal('fetch', vi.fn(async (input: URL | string, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url: decodeURIComponent(url.toString()), method: init?.method ?? 'GET' });
    let body: unknown = {};
    if (url.searchParams.get('fields')) body = { sheets: Object.keys(tabs).map((title) => ({ properties: { title } })) };
    else if (url.pathname.endsWith(':batchGet')) body = { valueRanges: url.searchParams.getAll('ranges').map((range) => {
      const [, name, last] = /^'(.+)'!A:([A-Z])$/.exec(range)!;
      return { values: tabs[name]!.map((row) => row.slice(0, last.charCodeAt(0) - 64)) };
    }) };
    else if (!init?.method) body = { values: [adjustmentsHeader.slice(0, 5)] };
    return new Response(JSON.stringify(body), { status: 200 });
  }));
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe('leftover natureza columns', () => {
  it('loads a workbook that has them and classifies as without them', async () => {
    stub(workbook);
    const read = await readWorkbook(settings);
    expect(byId(read.rows, 'a')).toMatchObject({ category: 'Casa', group: 'Gasto', source: { kind: 'rule' } });
    expect(byId(read.rows, 'b')).toMatchObject({ category: 'Outros', group: 'Gasto', review: true });
    expect(read.catalog.categories).toEqual(['Casa', 'Outros']);
    expect(canCreateRules(read.tabs)).toBe(true);
  });
  it('appends next to the column without writing any header', async () => {
    const calls = stub(workbook);
    await saveAdjustments(settings, ['a'], 'Casa', 'Gasto');
    await appendRule(settings, ['11', 'descricao', 'igual', 'x', 'Casa', 'Gasto', 'Finance', 'sim', '']);
    const writes = calls.filter((call) => call.method !== 'GET');
    expect(writes.map((call) => call.method)).toEqual(['POST', 'POST']);
    expect(writes[0].url).toContain("'ajustes'!A:E:append");
    expect(writes[1].url).toContain("'regras'!A:I:append");
  });
});

describe('ajustes rows with a blank category and group', () => {
  const parse = (...rows: unknown[][]) => parseWorkbook({ ...workbook, ajustes: [adjustmentsHeader, ...rows] }).rows;
  it('leaves category, source and review as they were', () => {
    expect(parse(blank('a'), blank('b'))).toEqual(parse());
  });
  it('does not block the card rules', () => {
    const rows = parse(blank('out'), blank('back'));
    expect(byId(rows, 'out')).toMatchObject({ group: 'Entre contas', source: { kind: 'billPayment' } });
    expect(byId(rows, 'back')).toMatchObject({ refund: true, source: { kind: 'refund' } });
  });
  it('does not hide an older row that has a category', () => {
    expect(byId(parse(older('b'), blank('b')), 'b')).toMatchObject({ category: 'Casa', group: 'Gasto', review: false, source: { kind: 'adjustment', detail: '2026-03-11 · older' } });
  });
  it('is ignored in the legacy layout too', () => {
    const header = ['Transaction ID', 'Data', 'Valor com Sinal', 'Grupo', 'Categoria'];
    const rows = [header, ['x', '2026-01-01', -1, 'Gasto', ''], ['y', '2026-01-01', -1, 'Gasto', 'Lazer']];
    const parsed = parseTransactions(rows, [adjustmentsHeader, older('x'), blank('x'), blank('y')]);
    expect(byId(parsed, 'x')).toMatchObject({ category: 'Casa', review: false, source: { kind: 'adjustment', detail: 'older' } });
    expect(byId(parsed, 'y')).toMatchObject({ category: 'Lazer', source: { kind: 'legacy' } });
  });
});
