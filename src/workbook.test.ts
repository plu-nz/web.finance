import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseLegacy, parseWorkbook, readWorkbook, detectLayout, SheetsError } from './sheets';
import { buildClassifier } from './classify';
import { summarize } from './transactions';
import { contrastRatio, readableColor, validColor } from './colors';
import { keyOf, normalizeNumeric } from './cells';

const settings = { spreadsheetId: 's', accessToken: 'tok' };
const txHeader = ['transaction_id', 'account_id', 'data', 'valor', 'sentido', 'descricao', 'categoria_belvo', 'subcategoria_belvo', 'operation_type', 'documento_contraparte', 'fatura_id', 'status', 'transacted_at', 'mcc', 'cartao_final', 'parcela', 'total_parcelas'];
function tx(id: string, over: Partial<Record<string, unknown>> = {}) {
  const base: Record<string, unknown> = { transaction_id: id, account_id: 'a1', data: 46000, valor: -10, sentido: 'OUTFLOW', descricao: `Item ${id}`, operation_type: 'PAGAMENTO', documento_contraparte: '', mcc: '', categoria_belvo: '', ...over };
  return txHeader.map((name) => base[name] ?? '');
}
const regrasHeader = ['prioridade', 'campo', 'operador', 'valor', 'categoria', 'grupo', 'tipo', 'ativa', 'obs'];
const categorias = [['categoria', 'grupo', 'conta_no_resumo', 'ordem', 'obs'],
  ['Alimentação', 'Compra no cartão', 'sim', 2, ''], ['Salário', 'Entrada', 'sim', 1, ''], ['Outros gastos', 'Gasto', 'sim', 3, ''], ['Outras entradas', 'Entrada', 'sim', 4, ''],
  ['Guardado na reserva', 'Reserva', 'não', 5, ''], ['Retirado da reserva', 'Reserva', 'não', 6, ''], ['Fatura de cartão', 'Gasto', 'não', 7, '']];
const regras = [regrasHeader,
  [30, 'descricao', 'regex', '^(aplica\u00e7\u00e3o|resgate)|compra cdb', 'Aplicações', 'Investimento', '', 'sim', ''],
  [20, 'operation_type', 'igual', 'TRANSFERENCIA_SALDO_RESERVADO', 'Guardado na reserva', 'Reserva', '', 'sim', ''],
  [10, 'documento_contraparte', 'igual', 45905485852, 'Entre minhas contas', 'Entre contas', '', 'sim', ''],
  [40, 'documento_contraparte', 'igual', '11111111000191', 'Salário', 'Entrada', '', 'sim', ''],
  [60, 'operation_type', 'igual', 'PAGAMENTO_FATURA', 'Fatura de cartão', 'Gasto', '', 'sim', ''],
  [70, 'cnae', 'começa com', '(aba cnae_categoria)', 'CNPJ'],
  [80, 'mcc', 'igual', 5411, 'Alimentação', 'Compra no cartão', '', 'sim', ''],
  [85, 'descricao', 'regex', '([', 'Quebrada', 'Gasto', '', 'sim', ''],
  [86, 'descricao', 'igual', 'inativa', 'Nunca', 'Gasto', '', 'não', ''],
  [99, '(qualquer)', 'Outros gastos / Outras entradas', 'Gasto / Entrada']];
const empresas = [['cnpj', 'razao_social', 'cnae_principal', 'cnaes_secundarios', 'fonte', 'obs'], [22222222000191, 'Mercado', '4711-3/02', '', '', ''], [33333333000191, 'Sem cnae', 'a preencher', '', '', '']];
const cnae = [['prefixo_cnae', 'descricao', 'categoria', 'grupo'], [47, 'Comércio', 'Compras', 'Compra no cartão'], [4711, 'Supermercado', 'Mercado', 'Compra no cartão']];
const pessoas = [['documento', 'nome', 'relacao', 'categoria_padrao', 'obs'], ['999.888.777-66', 'Ana', 'amiga', 'Presentes', '']];
const base = { categorias, regras, empresas, cnae_categoria: cnae, pessoas };
const classify = (row: Record<string, unknown>, tabs: Record<string, unknown[][]> = base) => buildClassifier(tabs).classify(row);

afterEach(() => vi.unstubAllGlobals());

describe('number normalization', () => {
  it('ignores decimals, punctuation and leading zeros', () => {
    expect(normalizeNumeric(4.5905485852e10)).toBe('45905485852');
    expect(normalizeNumeric('5411.0')).toBe('5411');
    expect(normalizeNumeric('012')).toBe('12');
    expect(normalizeNumeric('459.054.858-52')).toBe('45905485852');
    expect(normalizeNumeric('Nubank')).toBeNull();
    expect(keyOf('ABC')).toBe('abc');
  });
});

describe('classification rules', () => {
  it('igual compares numbers and text normalized', () => {
    expect(classify({ documento_contraparte: 4.5905485852e10 }).category).toBe('Entre minhas contas');
    expect(classify({ operation_type: 'transferencia_saldo_reservado', sentido: 'OUTFLOW' }).category).toBe('Guardado na reserva');
  });
  it('regex is case-insensitive and an invalid pattern is skipped', () => {
    expect(classify({ descricao: 'APLICAÇÃO CDB' }).group).toBe('Investimento');
    expect(classify({ descricao: '([' , sentido: 'OUTFLOW' }).category).toBe('Outros gastos');
  });
  it('começa com matches prefixes, including the cnae lookup by longest prefix', () => {
    expect(classify({ documento_contraparte: '22222222000191' }).category).toBe('Mercado');
    expect(classify({ documento_contraparte: '33333333000191' }).category).toBe('Outros gastos');
  });
  it('uses the lowest priority number first', () => {
    const rows = [regrasHeader, [20, 'mcc', 'igual', 5411, 'B', 'Gasto', '', 'sim'], [10, 'mcc', 'igual', 5411, 'A', 'Gasto', '', 'sim']];
    expect(classify({ mcc: 5411.0 }, { regras: rows }).category).toBe('A');
  });
  it('skips inactive rules', () => {
    expect(classify({ descricao: 'inativa' }).category).toBe('Outros gastos');
  });
  it('picks A for outflows and B for inflows in "A / B" fallbacks', () => {
    expect(classify({ sentido: 'OUTFLOW' })).toEqual({ category: 'Outros gastos', group: 'Gasto' });
    expect(classify({ sentido: 'INFLOW', valor: 5 })).toEqual({ category: 'Outras entradas', group: 'Entrada' });
  });
  it('reads a fallback row that is not shifted', () => {
    const rows = [regrasHeader, [99, '(qualquer)', '', '', 'Resto', 'Gasto', '', 'sim', '']];
    expect(classify({}, { regras: rows })).toEqual({ category: 'Resto', group: 'Gasto' });
  });
  it('turns a reserve inflow into the withdrawal category', () => {
    expect(classify({ operation_type: 'TRANSFERENCIA_SALDO_RESERVADO', sentido: 'INFLOW' })).toEqual({ category: 'Retirado da reserva', group: 'Reserva' });
  });
  it('applies the person default after rules and before the fallback', () => {
    expect(classify({ documento_contraparte: '99988877766' })).toEqual({ category: 'Presentes', group: 'Gasto' });
    expect(classify({ documento_contraparte: '99988877766', mcc: 5411 }).category).toBe('Alimentação');
  });
  it('takes the group from categorias when a rule has none', () => {
    const rows = [regrasHeader, [1, 'mcc', 'igual', 5411, 'Alimentação', '', '', 'sim']];
    expect(classify({ mcc: 5411 }, { regras: rows, categorias }).group).toBe('Compra no cartão');
  });
  it('lets the last adjustment override the rules', () => {
    const ajustes = [['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em'], ['t1', 'Salário', 'Entrada', '', ''], ['t1', 'Alimentação', '', '', '']];
    expect(classify({ transaction_id: 't1', mcc: 5411, descricao: 'x' }, { ...base, ajustes })).toEqual({ category: 'Alimentação', group: 'Compra no cartão' });
  });
});

describe('workbook mapping', () => {
  const contas = [['account_id', 'connection_id', 'apelido', 'tipo', 'cartao_final', 'primeira_data', 'ultima_data', 'obs'], ['a1', 'c1', 'Inter cartão', 'cartão'], ['a2', 'zzz', 'Conta sem banco']];
  const instituicoes = [['connection_id', 'nome', 'cor_clara', 'cor_escura', 'ativa', 'obs'], ['c1', 'Banco Inter', '#F76E00', '#FFA35C', 'sim'], ['c2', 'Escuro', '#000', '#101010', 'sim']];
  const transacoes = [txHeader, tx('t1', { valor: -50, descricao: 'Mercado', mcc: 5411 }), tx('t2', { account_id: 'a2', valor: 100, sentido: 'INFLOW', documento_contraparte: '11111111000191' }),
    tx('t3', { valor: -30, operation_type: 'PAGAMENTO_FATURA' }), tx('', {}), tx('t5', { account_id: 'ghost', data: '2024-03-05' })];

  it('maps columns, banks, apelido and serial dates', () => {
    const { rows } = parseWorkbook({ ...base, transacoes, contas, instituicoes });
    expect(rows.map((row) => row.id)).toEqual(['t1', 't2', 't3', 't5']);
    expect(rows[0]).toMatchObject({ date: '2025-12-09', month: '2025-12', account: 'Banco Inter', accountLabel: 'Inter cartão', color: '#ffa35c', amount: -50, category: 'Alimentação' });
    expect(rows[1]).toMatchObject({ account: 'Conta sem banco', category: 'Salário', group: 'Entrada' });
    expect(rows[1].color).toBeUndefined();
    expect(rows[3]).toMatchObject({ account: '', date: '2024-03-05' });
  });
  it('counts only categories with conta_no_resumo = sim in totals', () => {
    const { rows, catalog } = parseWorkbook({ ...base, transacoes, contas, instituicoes });
    expect(summarize(rows, catalog.summary)).toMatchObject({ incoming: 100, outgoing: 60 });
    expect(summarize(rows)).toMatchObject({ outgoing: 90 });
    expect(catalog.categories[0]).toBe('Salário');
    expect(catalog.groups).toContain('Reserva');
  });
  it('reports missing headers', () => {
    expect(() => parseWorkbook({ transacoes: [['a']], contas })).toThrowError(SheetsError);
  });
});

describe('colors', () => {
  it('accepts only #RGB and #RRGGBB', () => {
    expect(validColor('#FFA35C')).toBe('#ffa35c');
    expect(validColor('#abc')).toBe('#aabbcc');
    for (const bad of ['red', 'url(x)', '#12', '#12345', 'expression(1)', '#ffa35c;color:red', 7, null]) expect(validColor(bad)).toBe('');
  });
  it('keeps readable colors and lightens dark ones', () => {
    expect(readableColor('#FFA35C')).toBe('#ffa35c');
    const lightened = readableColor('#0A007C');
    expect(lightened).not.toBe('#0a007c');
    expect(contrastRatio(lightened, '#252525')).toBeGreaterThanOrEqual(4.5);
    expect(readableColor('nope')).toBe('');
  });
  it('the sample dark colors pass on every surface', () => {
    for (const color of ['#B37BFF', '#FFA35C', '#52D0FF', '#6C8CFF', '#5CE69E', '#FBEA68']) expect(contrastRatio(readableColor(color), '#252525')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('layout detection and reading', () => {
  it('detects the workbook, the legacy layout or neither', () => {
    expect(detectLayout(['transacoes', 'contas', 'classificado'])).toBe('workbook');
    expect(detectLayout(['classificado', 'ajustes'])).toBe('legacy');
    expect(detectLayout(['transacoes'])).toBeNull();
  });
  function sheetApi(tabs: Record<string, unknown[][]>) {
    return vi.fn(async (input: URL) => {
      const url = new URL(String(input));
      const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
      if (!url.pathname.endsWith('values:batchGet')) return json({ sheets: Object.keys(tabs).map((title) => ({ properties: { title } })) });
      return json({ valueRanges: url.searchParams.getAll('ranges').map((range) => ({ values: tabs[range.split('!')[0].replaceAll("'", '')] })) });
    });
  }
  it('reads the new model in one batch with serial dates', async () => {
    const api = sheetApi({ transacoes: [txHeader, tx('t1')], contas: [['account_id', 'connection_id', 'apelido'], ['a1', 'c1', 'X']], categorias });
    vi.stubGlobal('fetch', api);
    const { rows } = await readWorkbook(settings);
    expect(rows).toHaveLength(1);
    const batch = api.mock.calls.map(([url]) => new URL(String(url))).filter((url) => url.pathname.endsWith('batchGet'));
    expect(batch).toHaveLength(1);
    expect(batch[0].searchParams.get('valueRenderOption')).toBe('UNFORMATTED_VALUE');
    expect(batch[0].searchParams.get('dateTimeRenderOption')).toBe('SERIAL_NUMBER');
    expect(batch[0].searchParams.getAll('ranges').some((range) => range.includes('regras'))).toBe(false);
  });
  it('keeps the legacy classificado mapping and colors it from instituicoes', async () => {
    const header = ['Transaction ID', 'Data', 'Mês (AAAA-MM)', 'Banco/Conexão', 'Descrição', 'Tipo Original', 'Operation Type', 'Contraparte', 'Documento', 'Cartão/Fatura', 'Valor com Sinal', 'Grupo', 'Categoria'];
    vi.stubGlobal('fetch', sheetApi({ classificado: [header, ['t1', 45292, '', 'nubank', 'Compra', 'Débito', '', '', '', '', -5, 'Gasto', 'Mercado']], instituicoes: [['connection_id', 'nome', 'cor_clara', 'cor_escura'], ['c', 'Nubank', '#7E0ACA', '#B37BFF']] }));
    const { rows } = await readWorkbook(settings);
    expect(rows[0]).toMatchObject({ id: 't1', date: '2024-01-01', account: 'nubank', group: 'Gasto', category: 'Mercado', amount: -5, color: '#b37bff' });
    expect(parseLegacy({ classificado: [header, ['t1', 45292, '', 'Outro', 'C', '', '', '', '', '', -5, 'Gasto', 'M']] }).rows[0].color).toBeUndefined();
  });
  it('names the expected tabs when neither layout exists', async () => {
    vi.stubGlobal('fetch', sheetApi({ other: [] }));
    await expect(readWorkbook(settings)).rejects.toMatchObject({ code: 'MISSING_TRANSACTIONS_SHEET' });
  });
  it.each([[401, 'AUTH'], [403, 'NO_ACCESS'], [404, 'NO_ACCESS'], [500, 'READ']])('maps HTTP %i to %s', async (status, code) => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status })));
    await expect(readWorkbook(settings)).rejects.toMatchObject({ code });
  });
});
