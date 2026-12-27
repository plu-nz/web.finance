import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildClassifier } from './classify';
import { parseLegacy, parseWorkbook, saveAdjustments, adjustmentRows, appendRule, type Transaction } from './sheets';
import { buildRuleRow, canCreateRules, nextRulePriority, ruleChoices, sharedRuleChoice, withAdjustments, withRule } from './rules';
import { needsReview, reviewCount, suggestFor } from './review';
import { csvCell, toCsv } from './export';

const txHeader = ['transaction_id', 'account_id', 'data', 'valor', 'sentido', 'descricao', 'operation_type', 'documento_contraparte', 'mcc'];
function tx(id: string, over: Record<string, unknown> = {}) {
  const base: Record<string, unknown> = { transaction_id: id, account_id: 'a1', data: 46000, valor: -10, sentido: 'OUTFLOW', descricao: `Item ${id}`, operation_type: 'PAGAMENTO', documento_contraparte: '', mcc: '', ...over };
  return txHeader.map((name) => base[name] ?? '');
}
const regrasHeader = ['prioridade', 'campo', 'operador', 'valor', 'categoria', 'grupo', 'tipo', 'ativa', 'obs'];
const regras = [regrasHeader,
  [10, 'mcc', 'igual', 5411, 'Alimentação', 'Compra no cartão', '', 'sim', ''],
  [70, 'cnae', 'começa com', '(aba cnae_categoria)', 'CNPJ'],
  [90, 'descricao', 'contem', 'uber', 'Transporte', 'Gasto', '', 'sim', ''],
  [99, '(qualquer)', 'Outros gastos / Outras entradas', 'Gasto / Entrada']];
const categorias = [['categoria', 'grupo', 'conta_no_resumo', 'ordem', 'obs'], ['Alimentação', 'Compra no cartão', 'sim', 1, ''], ['Transporte', 'Gasto', 'sim', 2, ''], ['Presentes', 'Gasto', 'sim', 3, ''], ['Mercado', 'Compra no cartão', 'sim', 4, '']];
const pessoas = [['documento', 'nome', 'relacao', 'categoria_padrao', 'obs'], ['999.888.777-66', 'Ana', 'amiga', 'Presentes', '']];
const empresas = [['cnpj', 'razao_social', 'cnae_principal'], [22222222000191, 'Mercado X', '4711-3/02']];
const cnae = [['prefixo_cnae', 'descricao', 'categoria', 'grupo'], [4711, 'Supermercado', 'Mercado', 'Compra no cartão']];
const ajustes = [['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em'], ['t6', 'Lazer', 'Gasto', 'Updated in Finance', '2026-12-01T10:00:00.000Z']];
const transacoes = [txHeader,
  tx('t1', { mcc: 5411 }), tx('t2', { descricao: 'UBER TRIP' }), tx('t3', { documento_contraparte: '22222222000191' }),
  tx('t4', { documento_contraparte: '99988877766' }), tx('t5', { descricao: 'Padaria Sol', documento_contraparte: '555' }), tx('t6', { descricao: 'Padaria Sol' }),
  tx('t7', { descricao: 'padaria sol ', data: 46010 })];
const contas = [['account_id', 'connection_id', 'apelido'], ['a1', 'c1', 'Conta']];
const tabs = { transacoes, contas, categorias, regras, pessoas, empresas, cnae_categoria: cnae, ajustes };
const byId = (rows: Transaction[], id: string) => rows.find((row) => row.id === id)!;

afterEach(() => vi.unstubAllGlobals());

describe('source attribution', () => {
  const rows = parseWorkbook(tabs).rows;
  it('names the rule, cnae, person, adjustment and fallback', () => {
    expect(byId(rows, 't1').source).toEqual({ kind: 'rule', detail: '#10 mcc igual 5411' });
    expect(byId(rows, 't2').source?.kind).toBe('rule');
    expect(byId(rows, 't3').source).toEqual({ kind: 'cnae', detail: '4711302 · Supermercado' });
    expect(byId(rows, 't4').source).toEqual({ kind: 'person', detail: 'Ana' });
    expect(byId(rows, 't5').source).toEqual({ kind: 'fallback', detail: '#99' });
    expect(byId(rows, 't6').source).toEqual({ kind: 'adjustment', detail: '2026-12-01 · Updated in Finance' });
  });
  it('classify keeps returning only category and group', () => {
    expect(buildClassifier(tabs).classify({ mcc: 5411 })).toEqual({ category: 'Alimentação', group: 'Compra no cartão' });
  });
});

describe('review detection', () => {
  const rows = parseWorkbook(tabs).rows;
  it('flags fallback rows without an adjustment', () => {
    expect(rows.filter(needsReview).map((row) => row.id)).toEqual(['t5', 't7']);
    expect(reviewCount(rows)).toBe(2);
  });
  it('legacy rows with an empty category are in review', () => {
    const header = ['Transaction ID', 'Data', 'Banco/Conexão', 'Descrição', 'Valor com Sinal', 'Grupo', 'Categoria'];
    const legacy = parseLegacy({ classificado: [header, ['a', '2026-01-01', 'B', 'x', -1, 'Gasto', ''], ['b', '2026-01-01', 'B', 'y', -1, 'Gasto', 'Mercado']] });
    expect(legacy.rows.map((row) => [row.id, row.review, row.source?.kind])).toEqual([['a', true, 'legacy'], ['b', false, 'legacy']]);
    expect(canCreateRules(legacy.tabs)).toBe(false);
  });
});

describe('rule priority', () => {
  const rules = (...priorities: Array<number | string>) => [regrasHeader, ...priorities.map((p) => [p, 'descricao', 'igual', 'x', 'C', 'G', '', 'sim', '']), [99, '(qualquer)', 'A', 'B']];
  it('goes after the highest priority below the fallback', () => { expect(nextRulePriority(regras)).toBe(91); });
  it('uses a decimal when whole numbers run out', () => {
    expect(nextRulePriority(rules(10, 98))).toBe(98.5);
    expect(nextRulePriority(rules(10, 98.5))).toBe(98.75);
  });
  it('ignores rules above the fallback and non-numeric priorities', () => { expect(nextRulePriority(rules(10, 120, 'abc'))).toBe(11); });
  it('works without a fallback row or without rules', () => {
    expect(nextRulePriority([regrasHeader, [10, 'descricao', 'igual', 'x', 'C', 'G', '', 'sim', ''], [40, 'descricao', 'igual', 'y', 'C', 'G', '', 'sim', '']])).toBe(41);
    expect(nextRulePriority([regrasHeader])).toBe(1);
    expect(nextRulePriority(undefined)).toBe(1);
  });
});

describe('created rules', () => {
  it('builds the A:I row', () => {
    expect(buildRuleRow(91, { field: 'descricao', value: ' Padaria Sol ' }, 'Mercado', 'Compra no cartão', '2026-12-21'))
      .toEqual(['91', 'descricao', 'igual', 'Padaria Sol', 'Mercado', 'Compra no cartão', 'Finance', 'sim', 'criada pelo Finance em 2026-12-21']);
    expect(buildRuleRow(91, { field: 'documento_contraparte', value: '22.222.222/0001-91' }, 'C', 'G', 'd')[3]).toBe('22222222000191');
    expect(buildRuleRow(91, { field: 'documento_contraparte', value: '00394460005887' }, 'C', 'G', 'd')[3]).toBe('00394460005887'); // leading zeros kept
    expect(buildRuleRow(91, { field: 'estabelecimento', value: ' Padaria 1 ' }, 'C', 'G', 'd').slice(1, 4)).toEqual(['estabelecimento', 'igual', 'Padaria 1']);
  });
  it('reclassifies similar rows once the rule and adjustment are added locally', () => {
    const row = buildRuleRow(nextRulePriority(regras), { field: 'descricao', value: 'Padaria Sol' }, 'Mercado', 'Compra no cartão', '2026-12-21');
    const next = parseWorkbook(withAdjustments(withRule(tabs, row), adjustmentRows([{ id: 't5', category: 'Mercado', group: 'Compra no cartão' }])));
    expect(byId(next.rows, 't7')).toMatchObject({ category: 'Mercado', review: false, source: { kind: 'rule' } });
    expect(byId(next.rows, 't5')).toMatchObject({ category: 'Mercado', review: false, source: { kind: 'adjustment' } });
    expect(byId(next.rows, 't6').category).toBe('Lazer'); // its own adjustment still wins
    expect(reviewCount(next.rows)).toBe(0);
    expect(tabs.regras).toHaveLength(5); // the originals are not mutated
  });
  it('a document rule written as digits matches a numeric document', () => {
    const row = buildRuleRow(91, { field: 'documento_contraparte', value: '555' }, 'Mercado', 'Compra no cartão', 'd');
    expect(byId(parseWorkbook(withRule(tabs, row)).rows, 't5').category).toBe('Mercado');
  });
  it('detects when regras can take a row', () => {
    expect(canCreateRules(tabs)).toBe(true);
    expect(canCreateRules({ ...tabs, regras: undefined })).toBe(false);
    expect(canCreateRules({ ...tabs, regras: [['a', 'b']] })).toBe(false);
  });
  it('offers description and document choices, and a shared one for batches', () => {
    const rows = parseWorkbook(tabs).rows;
    expect(ruleChoices(byId(rows, 't5')).map((choice) => choice.field)).toEqual(['descricao', 'documento_contraparte']);
    expect(sharedRuleChoice([byId(rows, 't5'), byId(rows, 't7')])).toEqual({ field: 'descricao', value: 'Padaria Sol' });
    expect(sharedRuleChoice([byId(rows, 't1'), byId(rows, 't5')])).toBeNull();
  });
});

describe('suggestions', () => {
  it('uses the newest non-fallback row with the same normalized description', () => {
    const rows = parseWorkbook(tabs).rows;
    expect(suggestFor(rows, byId(rows, 't5'))).toEqual({ category: 'Lazer', group: 'Gasto', basis: 'description' });
  });
  it('falls back to the counterparty document, and skips rows not in review', () => {
    const rows = parseWorkbook({ ...tabs, transacoes: [txHeader, tx('p', { descricao: 'a', documento_contraparte: '99988877766' }), tx('q', { descricao: 'b', documento_contraparte: '999.888.777-66', mcc: 5411 }), tx('r', { descricao: 'c', documento_contraparte: '999.888.777-66' })], regras: [regrasHeader, [10, 'mcc', 'igual', 5411, 'Alimentação', 'Compra no cartão', '', 'sim', ''], [99, '(qualquer)', 'Outros', 'Gasto']], pessoas: [] }).rows;
    expect(suggestFor(rows, byId(rows, 'p'))).toEqual({ category: 'Alimentação', group: 'Compra no cartão', basis: 'document' });
    expect(suggestFor(rows, byId(rows, 'q'))).toBeNull();
  });
});

describe('writes', () => {
  function stub(...responses: unknown[]) {
    const calls: Array<[string, RequestInit | undefined]> = [];
    vi.stubGlobal('fetch', vi.fn(async (url: URL | string, init?: RequestInit) => {
      calls.push([String(url), init]);
      return new Response(JSON.stringify(responses.shift() ?? {}), { status: 200 });
    }));
    return calls;
  }
  const settings = { spreadsheetId: 's', accessToken: 'tok' };
  it('appends N adjustments in one request', async () => {
    const calls = stub({ values: [['transaction_id']] }, {});
    await saveAdjustments(settings, ['a', 'b', 'c'].map((id) => ({ id, category: 'Mercado', group: 'Gasto' })));
    expect(calls).toHaveLength(2);
    const body = JSON.parse(String(calls[1][1]?.body)).values as string[][];
    expect(body.map((row) => row.slice(0, 3))).toEqual([['a', 'Mercado', 'Gasto'], ['b', 'Mercado', 'Gasto'], ['c', 'Mercado', 'Gasto']]);
    expect(calls[1][0]).toContain('valueInputOption=RAW');
  });
  it('appends one regras row to A:I with RAW input', async () => {
    const calls = stub({});
    await appendRule(settings, ['91', 'descricao', 'igual', 'x', 'C', 'G', 'Finance', 'sim', 'o']);
    expect(decodeURIComponent(calls[0][0])).toContain("'regras'!A:I:append");
    expect(calls[0][0]).toContain('valueInputOption=RAW');
    expect(JSON.parse(String(calls[0][1]?.body))).toEqual({ values: [['91', 'descricao', 'igual', 'x', 'C', 'G', 'Finance', 'sim', 'o']] });
  });
});

describe('csv', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"');
    expect(csvCell('plain')).toBe('plain');
  });
  it('guards formulas in text but not numbers', () => {
    for (const text of ['=SUM(A1)', '+1', '-1', '@cmd']) expect(csvCell(text)).toBe(`'${text}`);
    expect(csvCell('=A,B')).toBe(`"'=A,B"`);
    expect(csvCell(-10.5)).toBe('-10.5');
  });
  it('writes the ten columns', () => {
    const rows = parseWorkbook(tabs).rows.filter((row) => row.id === 't1');
    const csv = toCsv(rows, { headers: ['Date', 'Description', 'Merchant', 'Bank', 'Account', 'Amount', 'Category', 'Group', 'Nature', 'Source'], source: (row) => row.source?.detail ?? '', nature: (row) => row.nature ?? '' });
    expect(csv.startsWith('\ufeffDate,Description,Merchant,Bank,Account,Amount,Category,Group,Nature,Source\r\n')).toBe(true);
    expect(csv.split('\r\n')[1]).toBe(`${rows[0].date},Item t1,,Conta,,-10,Alimentação,Compra no cartão,variable,#10 mcc igual 5411`);
  });
});

describe('merchant', () => {
  const withMerchant = { ...tabs, transacoes: [[...txHeader, 'estabelecimento'], [...tx('m1', { descricao: 'x1' }), 'Loja Y'], [...tx('m2', { descricao: 'x2', mcc: 5411 }), 'loja y']] };
  it('reads the merchant, offers it as a rule choice and suggests from it', () => {
    const rows = parseWorkbook(withMerchant).rows;
    expect(byId(rows, 'm1').merchant).toBe('Loja Y');
    expect(ruleChoices(byId(rows, 'm1')).map((choice) => choice.field)).toEqual(['descricao', 'estabelecimento']);
    expect(suggestFor(rows, byId(rows, 'm1'))).toEqual({ category: 'Alimentação', group: 'Compra no cartão', basis: 'merchant' });
  });
  it('a created merchant rule reclassifies matching rows', () => {
    const row = buildRuleRow(91, { field: 'estabelecimento', value: 'Loja Y' }, 'Mercado', 'Compra no cartão', 'd');
    expect(byId(parseWorkbook(withRule(withMerchant, row)).rows, 'm1').category).toBe('Mercado');
  });
  it('matches a leading-zero document rule against an older numeric cell', () => {
    const row = buildRuleRow(91, { field: 'documento_contraparte', value: '00394460005887' }, 'Mercado', 'Compra no cartão', 'd');
    expect(byId(parseWorkbook(withRule({ ...tabs, transacoes: [txHeader, tx('z', { documento_contraparte: 394460005887 })] }, row)).rows, 'z').category).toBe('Mercado');
  });
});

describe('merged transaction model', () => {
  it('keeps document, counterparty name, merchant, bill due, account and card after a rule reclassifies', () => {
    const head = [...txHeader, 'cartao_final', 'estabelecimento', 'fatura_vencimento'];
    const extra = { documento_contraparte: '22222222000191', cartao_final: '1234', estabelecimento: 'Loja X', fatura_vencimento: '2027-01-10', descricao: 'Compra Y' };
    const base = { ...tabs, transacoes: [head, [...tx('m1', extra), '1234', 'Loja X', '2027-01-10']] };
    const rule = buildRuleRow(91, { field: 'descricao', value: 'Compra Y' }, 'Mercado', 'Compra no cartão', 'd');
    const next = parseWorkbook(withRule(base, rule)).rows[0];
    expect(next.category).toBe('Mercado');
    expect(next).toMatchObject({ document: '22222222000191', counterparty: 'Mercado X', merchant: 'Loja X', billDue: '2027-01-10', accountId: 'a1', cardFinal: '1234' });
  });
});
