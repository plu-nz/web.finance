import { describe, expect, it } from 'vitest';
import { emptyCatalog } from './classify';
import { parseWorkbook, type Transaction } from './sheets';
import { emptyFilters, filterTransactions, paginate, summarize } from './transactions';
import { isNeutralGroup, itemIds, listItems, neutralCategories, pairTransfers, pairsById, type TransferPair } from './transfers';

const tx = (id: string, amount: number, accountId: string, extra: Partial<Transaction> = {}): Transaction => ({
  id, date: '2026-12-10', month: '2026-12', account: `Bank ${accountId}`, accountId, description: id, type: '', group: 'Entre contas', category: 'Entre minhas contas', amount, ...extra,
});
const bill = { category: 'Fatura de cartão' };
const ids = (pairs: TransferPair[]) => pairs.map((pair) => `${pair.out.id}>${pair.in.id}`).sort();

describe('pairTransfers', () => {
  it('pairs the same amount between two accounts on the same day', () => {
    expect(ids(pairTransfers([tx('o', -10.1, 'a'), tx('i', 10.1, 'b')]))).toEqual(['o>i']);
    expect(pairTransfers([tx('o', -10, 'a'), tx('i', 10, 'b', { date: '2026-12-11' })])).toEqual([]);
    expect(pairTransfers([tx('o', -10, 'a'), tx('i', 10.01, 'b')])).toEqual([]);
  });
  it('allows a bill payment to arrive up to 3 days apart', () => {
    expect(pairTransfers([tx('o', -10, 'a', bill), tx('i', 10, 'b', { ...bill, date: '2026-12-13' })])).toHaveLength(1);
    expect(pairTransfers([tx('o', -10, 'a', bill), tx('i', 10, 'b', { ...bill, date: '2026-12-14' })])).toEqual([]);
  });
  it('leaves other rows alone', () => {
    const out = tx('o', -10, 'a');
    for (const extra of [{ accountId: 'a' }, { accountId: undefined }, { group: 'Gasto' }, { category: 'Aplicação' }, { category: 'Fatura de cartão' }, { source: { kind: 'cardCredit' as const, detail: '' } }]) {
      expect(pairTransfers([out, tx('i', 10, 'b', extra)])).toEqual([]);
    }
  });
  it('pairs repeated equal amounts one to one, closest dates first, in any input order', () => {
    const rows = [
      tx('o1', -10, 'a', { ...bill, date: '2026-12-01' }), tx('o2', -10, 'a', { ...bill, date: '2026-12-03' }), tx('o3', -10, 'a', { ...bill, date: '2026-12-03' }),
      tx('i1', 10, 'b', { ...bill, date: '2026-12-03' }), tx('i2', 10, 'b', { ...bill, date: '2026-12-04' }),
    ];
    const expected = ['o2>i1', 'o3>i2'];
    expect(ids(pairTransfers(rows))).toEqual(expected);
    expect(ids(pairTransfers([...rows].reverse()))).toEqual(expected);
    expect(ids(pairTransfers([rows[3], rows[2], rows[4], rows[0], rows[1]]))).toEqual(expected);
  });
  it('pairs a bill payment read from the workbook', () => {
    const { rows } = parseWorkbook({
      transacoes: [['transaction_id', 'account_id', 'data', 'valor', 'sentido', 'descricao', 'operation_type'],
        ['paid', 'bank', '2026-12-01', -500, 'OUTFLOW', 'Pagamento de fatura', 'PAGAMENTO_FATURA'], ['received', 'card', '2026-12-02', 500, 'INFLOW', 'Pagamento recebido', 'PAGAMENTO_FATURA']],
      contas: [['account_id', 'connection_id', 'apelido', 'tipo'], ['bank', 'k', 'Conta', 'corrente'], ['card', 'k', 'Cartão', 'cartão']],
    });
    expect(ids(pairTransfers(rows))).toEqual(['paid>received']);
  });
});

describe('listItems', () => {
  const rows = [tx('other', -5, 'a', { group: 'Gasto', category: 'Mercado' }), tx('o', -10, 'a', bill), tx('later', -1, 'a', { group: 'Gasto' }), tx('i', 10, 'b', { ...bill, date: '2026-12-08' })];
  const pairs = pairsById(pairTransfers(rows));
  const lines = (matching: Transaction[]) => listItems(matching, pairs).map((item) => `${itemIds(item).join('+')}@${item.date}`);
  const filtered = (filters: Partial<typeof emptyFilters>) => filterTransactions(rows, { ...emptyFilters, ...filters }, 'en');

  it('shows a pair once, when either side matches, where the first matching side is', () => {
    expect(lines(rows)).toEqual(['other@2026-12-10', 'o+i@2026-12-10', 'later@2026-12-10']);
    expect(lines(filtered({ accounts: ['Bank b'] }))).toEqual(['o+i@2026-12-08']);
    expect(lines(filtered({ accounts: ['Bank a'] }))).toEqual(['other@2026-12-10', 'o+i@2026-12-10', 'later@2026-12-10']);
    expect(lines(filtered({ query: 'i', accounts: ['Bank b'] }))).toEqual(['o+i@2026-12-08']);
    expect(lines(filtered({ from: '2026-12-01', to: '2026-12-09', preset: '' }))).toEqual(['o+i@2026-12-08']);
  });
  it('keeps a pair on one page and keeps line objects stable', () => {
    const page = paginate(listItems(rows, pairs), 2);
    expect(page.shown.flatMap(itemIds)).toEqual(['other', 'o', 'i']);
    expect(page.remaining).toBe(1);
    expect(listItems(rows, pairs)[1]).toBe(page.shown[1]);
  });
  it('does not touch the rows or their totals', () => {
    const before = structuredClone(rows), totals = summarize(rows);
    listItems(rows, pairsById(pairTransfers(rows)));
    expect(rows).toEqual(before);
    expect(summarize(rows)).toEqual(totals);
    expect(totals).toEqual({ incoming: 0, outgoing: 6, balance: -6 });
  });
});

describe('neutral choices', () => {
  it('rejects groups that count as income or spending', () => {
    for (const group of ['Entre contas', 'Investimento', 'Reserva']) expect(isNeutralGroup(group)).toBe(true);
    for (const group of ['', 'Gasto', 'Entrada', 'Compra no cartão', 'Gasto / Entrada', 'Investimento / Entrada']) expect(isNeutralGroup(group)).toBe(false);
  });
  it('offers only categories in a neutral group of the catalog', () => {
    const catalog = { ...emptyCatalog, groupOf: new Map([['mercado', 'Gasto'], ['salário', 'Entrada'], ['aplicação', 'Investimento'], ['pix', 'Gasto / Entrada']]) };
    expect(neutralCategories(['Mercado', 'Salário', 'Aplicação', 'Pix', 'Desconhecida'], catalog)).toEqual(['Aplicação']);
  });
});
