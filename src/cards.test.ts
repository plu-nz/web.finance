import { describe, expect, it } from 'vitest';
import type { Tabs } from './classify';
import { categoryBreakdown, flowTotals, spendingByBank } from './insights';
import { projectInstallments } from './installments';
import { detectRecurring } from './recurring';
import { withAdjustments, withRule } from './rules';
import { adjustmentRows, parseWorkbook, type Transaction } from './sheets';
import { monthlySeries, summarize } from './transactions';
import { pairTransfers } from './transfers';

const txHeader = ['transaction_id', 'account_id', 'data', 'valor', 'sentido', 'descricao', 'operation_type', 'documento_contraparte', 'mcc', 'parcela', 'total_parcelas', 'estabelecimento'];
interface Over { type?: string; document?: string; mcc?: number; installment?: [number, number]; merchant?: string }
/** Negative amounts are outflows. */
const tx = (id: string, account: string, date: string, amount: number, description: string, over: Over = {}) =>
  [id, account, date, amount, amount < 0 ? 'OUTFLOW' : 'INFLOW', description, over.type ?? 'PIX', over.document ?? '', over.mcc ?? '', over.installment?.[0] ?? '', over.installment?.[1] ?? '', over.merchant ?? ''];
const contas = [['account_id', 'connection_id', 'apelido', 'tipo'], ['card', 'bank1', 'Card', 'Cartão'], ['check', 'bank1', 'Checking', 'corrente'], ['card2', 'bank2', 'Other card', 'cartao'], ['check3', 'bank3', 'Lonely', 'corrente']];
const categorias = [['categoria', 'grupo', 'conta_no_resumo', 'ordem', 'obs'],
  ['Compras', 'Compra no cartão', 'sim', 1, ''], ['Casa e contas', 'Gasto', 'sim', 2, ''], ['Fatura de cartão', 'Gasto', 'sim', 3, ''],
  ['Entre minhas contas', 'Entre contas', 'não', 4, ''], ['Outros gastos', 'Gasto', 'sim', 5, ''], ['Outras entradas', 'Entrada', 'sim', 6, ''], ['Salário', 'Entrada', 'sim', 7, '']];
const regrasHeader = ['prioridade', 'campo', 'operador', 'valor', 'categoria', 'grupo', 'tipo', 'ativa', 'obs'];
const regras = [regrasHeader,
  [10, 'mcc', 'igual', 5411, 'Compras', 'Compra no cartão', '', 'sim', ''],
  [20, 'documento_contraparte', 'igual', '11111111000191', 'Salário', 'Entrada', '', 'sim', ''],
  [99, '(qualquer)', 'Outros gastos / Outras entradas', 'Gasto / Entrada'],
];
const tabs = (rows: unknown[][], over: Tabs = {}): Tabs => ({ transacoes: [txHeader, ...rows], contas, categorias, regras, ...over });
const parse = (rows: unknown[][], over: Tabs = {}) => parseWorkbook(tabs(rows, over));
const byId = (rows: Transaction[], id: string) => rows.find((row) => row.id === id)!;
const spent = (rows: unknown[][], over: Tabs = {}) => { const { rows: list, catalog } = parse(rows, over); return summarize(list, catalog.summary).outgoing; };
const excluded = { category: 'Fatura de cartão', group: 'Entre contas', review: false, source: { kind: 'billPayment' } };

const purchase = tx('buy', 'card', '2026-03-05', -100, 'MERCADO X', { mcc: 5411 });

describe('card bill payments', () => {
  it('counts the purchase', () => {
    expect(spent([purchase])).toBe(100);
  });
  it.each(['PAGAMENTO ON LINE', 'PAGTO DEBITO AUTOMATICO', 'PAGAMENTO DE FATURA', 'Pagamento da fatura', 'Débito automático total', 'Pagamento recebido'])('keeps the received payment "%s" out', (description) => {
    const rows = parse([tx('in', 'card', '2026-03-20', 100, description, { type: 'PAGAMENTO' })]).rows;
    expect(byId(rows, 'in')).toMatchObject(excluded);
    expect(flowTotals(rows).incoming).toBe(0);
  });
  it('recognizes PAGAMENTO_FATURA on a card whatever the description says', () => {
    expect(byId(parse([tx('in', 'card', '2026-03-20', 100, 'xyz', { type: 'PAGAMENTO_FATURA' })]).rows, 'in')).toMatchObject(excluded);
  });
  it.each(['Pagamento efetuado - Fatura cartão Inter', 'Pagamento efetuado - Pagamento Fatura - FULANO', 'PAGAMENTO DE FATURA', 'Pagamento de fatura', 'Pagamento Cartão de crédito', 'Pagamento de fatura Cartão de crédito', 'Débito automático Fatura do cartão'])('keeps the covered payment "%s" out', (description) => {
    const rows = [purchase, tx('out', 'check', '2026-03-20', -100, description)];
    expect(byId(parse(rows).rows, 'out')).toMatchObject(excluded);
    expect(spent(rows)).toBe(100);
  });
  it('matches both sides across banks and counts neither', () => {
    const rows = [tx('out', 'check3', '2026-03-20', -80, 'Pagamento de fatura'), tx('in', 'card2', '2026-03-23', 80, 'Pagamento recebido', { type: 'PAGAMENTO' })];
    const parsed = parse(rows).rows;
    expect([byId(parsed, 'out'), byId(parsed, 'in')]).toMatchObject([excluded, excluded]);
    expect(spent(rows)).toBe(0);
  });
  it('does not match one received payment with two payments made', () => {
    const rows = [tx('near', 'check3', '2026-03-22', -80, 'Pagamento de fatura'), tx('far', 'check3', '2026-03-19', -80, 'Pagamento de fatura'), tx('in', 'card2', '2026-03-23', 80, 'Pagamento recebido', { type: 'PAGAMENTO' })];
    const parsed = parse(rows).rows;
    expect(byId(parsed, 'near').group).toBe('Entre contas');
    expect(byId(parsed, 'far')).toMatchObject({ category: 'Fatura de cartão', group: 'Gasto', review: false });
    expect(spent(rows)).toBe(80);
  });
  it('counts a payment whose purchases are not in the workbook', () => {
    for (const rows of [
      [tx('out', 'check3', '2026-03-20', -80, 'Pagamento de fatura')],
      [tx('old', 'card', '2026-01-01', -5, 'x'), tx('out', 'check', '2026-03-20', -80, 'Pagamento de fatura')],
    ]) {
      const { rows: parsed, catalog } = parse(rows);
      expect(byId(parsed, 'out')).toMatchObject({ category: 'Fatura de cartão', group: 'Gasto', source: { kind: 'billUncovered' } });
      expect(summarize(parsed, catalog.summary).outgoing).toBeGreaterThanOrEqual(80);
    }
  });
  it('never treats a company name or a checking inflow as a payment', () => {
    const rows = parse([purchase,
      tx('salary', 'check', '2026-03-20', 3000, 'Pix recebido ADMINISTRADORA CARTAO DE CREDITO SA', { type: 'PAGAMENTO', document: '11111111000191' }),
      tx('pix', 'check', '2026-03-21', -50, 'Pix enviado ADMINISTRADORA CARTAO DE CREDITO SA'),
      tx('back', 'check', '2026-03-22', 20, 'Pagamento recebido', { type: 'PAGAMENTO' }),
    ]).rows;
    expect(byId(rows, 'salary')).toMatchObject({ category: 'Salário', group: 'Entrada' });
    expect(byId(rows, 'pix')).toMatchObject({ category: 'Outros gastos', group: 'Gasto' });
    expect(byId(rows, 'back').group).toBe('Entrada');
  });
  it('lets an explicit adjustment win', () => {
    const header = ['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em'];
    const rows = parse([purchase, tx('out', 'check', '2026-03-20', -100, 'Pagamento de fatura')], { ajustes: [header, ['out', 'Casa e contas', 'Gasto', '', '']] }).rows;
    expect(byId(rows, 'out')).toMatchObject({ category: 'Casa e contas', group: 'Gasto', source: { kind: 'adjustment' } });
  });
  it('reclassifies after a rule or an adjustment is saved', () => {
    const source = tabs([purchase, tx('out', 'check', '2026-03-20', -100, 'Pagamento de fatura')]);
    const adjusted = withAdjustments(source, adjustmentRows(['out'], 'Casa e contas', 'Gasto'));
    expect(byId(parseWorkbook(adjusted).rows, 'out').group).toBe('Gasto');
    const ruled = withRule(source, ['1', 'descricao', 'igual', 'MERCADO X', 'Casa e contas', 'Gasto', '', 'sim', '']);
    expect(byId(parseWorkbook(ruled).rows, 'buy').category).toBe('Casa e contas');
    expect(byId(parseWorkbook(ruled).rows, 'out')).toMatchObject(excluded);
  });
});

describe('card refunds', () => {
  const header = ['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em'];
  const refund = (id: string, date: string, amount: number, description = 'ESTORNO', over: Over = {}) => tx(id, 'card', date, amount, description, over);
  it('copies category and group from an exact match and deducts it', () => {
    const rows = [purchase, refund('back', '2026-03-10', 100)];
    const parsed = parse(rows).rows;
    expect(byId(parsed, 'back')).toMatchObject({ category: 'Compras', group: 'Compra no cartão', refund: true, review: false, amount: 100, source: { kind: 'refund' } });
    expect(spent(rows)).toBe(0);
    expect(flowTotals(parsed).incoming).toBe(0);
  });
  it('deducts a refund that a spending rule also matches', () => {
    const rows = [purchase, tx('back', 'card', '2026-03-10', 30, 'Estorno de compra', { type: 'ESTORNO', mcc: 5411 })];
    expect(byId(parse(rows).rows, 'back')).toMatchObject({ category: 'Compras', group: 'Compra no cartão', refund: true, review: false });
    expect(spent(rows)).toBe(70);
  });
  it('accepts a merchant description with operation_type PAGAMENTO', () => {
    expect(byId(parse([refund('back', '2026-03-10', 30, 'SHOPEE *LOJA', { type: 'PAGAMENTO' })]).rows, 'back').refund).toBe(true);
  });
  it('prefers the same merchant, then the latest, and uses each purchase once', () => {
    const rows = [
      tx('same', 'card', '2026-03-01', -50, 'LOJA A', { mcc: 5411 }),
      tx('later', 'card', '2026-03-03', -50, 'LOJA B'),
      tx('other', 'card2', '2026-03-04', -50, 'LOJA A'),
      tx('future', 'card', '2026-03-20', -50, 'LOJA A'),
      refund('r1', '2026-03-10', 50, 'Estorno de LOJA A'),
      refund('r2', '2026-03-11', 50, 'Estorno de LOJA A'),
      refund('r3', '2026-03-12', 50, 'Estorno de LOJA A'),
    ];
    const parsed = parse(rows).rows;
    expect([byId(parsed, 'r1').category, byId(parsed, 'r2').category]).toEqual(['Compras', 'Outros gastos']);
    expect(byId(parsed, 'r3')).toMatchObject({ category: 'Outros gastos', review: true });
  });
  it('classifies a partial refund or a missing purchase as an outflow and asks for review', () => {
    const rows = parse([purchase, refund('part', '2026-03-10', 40), refund('rule', '2026-03-11', 15, 'ESTORNO', { mcc: 9999 })]).rows;
    expect(byId(rows, 'part')).toMatchObject({ category: 'Outros gastos', group: 'Gasto', refund: true, review: true });
    expect(spent([purchase, refund('part', '2026-03-10', 40)])).toBe(60);
  });
  it('does not guess for installment purchases', () => {
    const rows = parse([tx('p1', 'card', '2026-03-01', -25, 'TV', { mcc: 5411, installment: [1, 4] }), refund('back', '2026-03-10', 25)]).rows;
    expect(byId(rows, 'back')).toMatchObject({ category: 'Outros gastos', refund: true });
  });
  it('dates the refund on its own month, even when it leaves that month negative', () => {
    const { rows, catalog } = parse([purchase, refund('back', '2026-04-10', 100), tx('small', 'card', '2026-04-12', -10, 'x')]);
    expect(monthlySeries(rows, 8, catalog.summary).map((month) => month.expense)).toEqual([100, -90]);
    expect(summarize(rows, catalog.summary).outgoing).toBe(10);
  });
  it('follows the adjusted category of the purchase', () => {
    const parsed = parse([purchase, refund('back', '2026-03-10', 100)], { ajustes: [header, ['buy', 'Casa e contas', 'Gasto', '', '']] }).rows;
    expect(byId(parsed, 'back')).toMatchObject({ category: 'Casa e contas', group: 'Gasto' });
  });
  it('lets the refund have its own adjustment', () => {
    const parsed = parse([purchase, refund('back', '2026-03-10', 100)], { ajustes: [header, ['back', 'Casa e contas', 'Gasto', '', '']] }).rows;
    expect(byId(parsed, 'back')).toMatchObject({ category: 'Casa e contas', refund: true, source: { kind: 'adjustment' } });
  });
  it.each(['CASHBACK', 'Resgate de pontos'])('keeps "%s" out of income and spending', (description) => {
    const rows = [purchase, refund('cash', '2026-03-10', 100, description)];
    const parsed = parse(rows).rows;
    expect(byId(parsed, 'cash')).toMatchObject({ category: 'Entre minhas contas', group: 'Entre contas', review: false });
    expect(byId(parsed, 'cash').refund).toBeUndefined();
    expect(flowTotals(parsed)).toMatchObject({ incoming: 0, outgoing: 100 });
  });
  it('keeps every aggregation equal to the expense total', () => {
    const { rows, catalog } = parse([purchase, tx('home', 'check', '2026-03-06', -40, 'conta'), refund('back', '2026-03-10', 30)]);
    const total = summarize(rows, catalog.summary).outgoing;
    expect(total).toBe(110);
    expect(flowTotals(rows, catalog.summary).outgoing).toBe(total);
    expect(categoryBreakdown(rows, null, catalog.summary).reduce((sum, item) => sum + item.amount, 0)).toBe(total);
    expect(spendingByBank(rows, catalog.summary).reduce((sum, item) => sum + item.amount, 0)).toBe(total);
    expect(monthlySeries(rows, 8, catalog.summary)[0].expense).toBe(total);
  });
  it('is never a recurring charge or an installment, and lowers its open bill', () => {
    const base = (id: string, month: string): Transaction => ({ id, date: `2026-${month}-05`, month: `2026-${month}`, account: 'A', description: 'Sub', type: '', group: 'Gasto', category: 'x', amount: 9, refund: true });
    const today = new Date(2026, 2, 10);
    expect(detectRecurring([base('1', '01'), base('2', '02'), base('3', '03')], today).items).toEqual([]);
    const buy: Transaction = { ...base('b', '03'), amount: -100, refund: undefined, billDue: '2026-03-20' };
    const back: Transaction = { ...base('r', '03'), amount: 30, billDue: '2026-03-20', installment: { number: 1, total: 3 } };
    const projection = projectInstallments([buy, back], today);
    expect(projection.purchases).toEqual([]);
    expect(projection.months[0].total).toBe(70);
  });
});

describe('bank account refunds', () => {
  const shop = '22222222000191';
  const rules = { regras: [regrasHeader, [10, 'documento_contraparte', 'igual', shop, 'Compras / Outras entradas', 'Compra no cartão / Entrada', '', 'sim', ''], ...regras.slice(2)] };
  const paid = (id: string, date: string, amount: number, document = shop) => tx(id, 'check', date, -amount, 'Pix enviado LOJA', { document });
  const back = (id: string, date: string, amount: number, description = 'Reembolso de Pix enviado', document = shop) => tx(id, 'check', date, amount, description, { document });
  const totals = (rows: unknown[][]) => { const { rows: list, catalog } = parse(rows, rules); return summarize(list, catalog.summary); };

  it.each(['Reembolso Compra garantida', 'Reembolso de transferência enviada LOJA', 'Devolução de Pix enviado', 'Estorno de compra', 'Transferência enviada LOJA'])('deducts "%s" instead of counting income', (description) => {
    const rows = [paid('buy', '2026-03-05', 100), back('ret', '2026-03-06', 100, description)];
    expect(totals(rows)).toEqual({ incoming: 0, outgoing: 0, balance: 0 });
    expect(byId(parse(rows, rules).rows, 'ret')).toMatchObject({ category: 'Compras', refund: true, review: false, source: { kind: 'refund' } });
  });
  it('deducts several partial refunds of one payment', () => {
    expect(totals([paid('buy', '2026-03-05', 100), back('a', '2026-03-06', 70), back('b', '2026-03-07', 30)])).toMatchObject({ incoming: 0, outgoing: 0 });
  });
  it('matches by amount when the refund has no document', () => {
    const rows = [paid('buy', '2026-03-05', 100), back('ret', '2026-03-05', 100, 'Reembolso de transferência enviada', '')];
    expect(byId(parse(rows, rules).rows, 'ret')).toMatchObject({ category: 'Compras', refund: true });
  });
  it('asks for review when an explicit refund has no payment', () => {
    expect(byId(parse([back('ret', '2026-03-06', 40, 'Reembolso Compra garantida', '')], rules).rows, 'ret')).toMatchObject({ category: 'Outros gastos', refund: true, review: true });
  });
  it('leaves a returned transfer without a payment, and other inflows, as income', () => {
    const rows = [paid('buy', '2026-03-05', 100), back('late', '2026-08-06', 100, 'Transferência enviada LOJA'), back('other', '2026-03-06', 50, 'Transferência enviada OUTRA', '33333333000191'), back('pix', '2026-03-06', 100, 'Pix recebido LOJA'), back('work', '2026-03-07', 100, 'Reembolso de despesas')];
    expect(totals(rows)).toMatchObject({ incoming: 350, outgoing: 100 });
  });
  it('lets an adjustment win over the refund', () => {
    const rows = [tx('pay', 'check', '2026-03-05', 900, 'Reembolso de Pix enviado', { document: '11111111000191' }), paid('buy', '2026-03-05', 100), back('ret', '2026-03-06', 100)];
    const ajustes = [['transaction_id', 'categoria', 'grupo', 'motivo', 'criado_em'], ['pay', 'Salário', 'Entrada', '', ''], ['ret', 'Entre minhas contas', 'Entre contas', '', '']];
    const parsed = parse(rows, { ...rules, ajustes }).rows;
    expect(byId(parsed, 'pay')).toMatchObject({ category: 'Salário', group: 'Entrada' });
    expect(byId(parsed, 'pay').refund).toBeUndefined();
    expect(byId(parsed, 'ret').refund).toBeUndefined();
  });
});

describe('short category names', () => {
  const short = categorias.map((row) => row.map((cell) => cell === 'Fatura de cartão' ? 'Fatura' : cell === 'Entre minhas contas' ? 'Transferências' : cell));
  const rows = [
    purchase,
    tx('pay', 'check', '2026-03-20', -100, 'Pagamento de fatura'),
    tx('in', 'card', '2026-03-21', 100, 'PAGAMENTO ON LINE', { type: 'PAGAMENTO' }),
    tx('cash', 'card', '2026-03-22', 5, 'Cashback', { type: 'OUTROS' }),
  ];
  it('uses the names of the workbook and pairs and counts exactly as with the long names', () => {
    const before = parse(rows), after = parse(rows, { categorias: short });
    expect(byId(after.rows, 'pay')).toMatchObject({ category: 'Fatura', group: 'Entre contas' });
    expect(byId(after.rows, 'in').category).toBe('Fatura');
    expect(byId(after.rows, 'cash').category).toBe('Transferências');
    expect(pairTransfers(after.rows).map((pair) => [pair.out.id, pair.in.id])).toEqual([['pay', 'in']]);
    expect(pairTransfers(before.rows)).toHaveLength(1);
    expect(summarize(after.rows, after.catalog.summary)).toEqual(summarize(before.rows, before.catalog.summary));
  });
});
