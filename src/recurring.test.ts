import { describe, expect, it } from 'vitest';
import { addMonths, detectRecurring, normalizeName } from './recurring';
import type { Transaction } from './sheets';

let n = 0;
const tx = (date: string, description: string, amount: number, extra: Partial<Transaction> = {}): Transaction => ({
  id: `t${n += 1}`, date, month: date.slice(0, 7), account: 'A', description, type: '', group: 'Gasto', category: 'Assinaturas', amount, ...extra,
});
const today = new Date(2026, 11, 21);

describe('normalizeName', () => {
  it('drops digits, punctuation, case and accents', () => {
    expect(normalizeName('NETFLIX.COM 12/26 *São')).toBe('netflix com sao');
  });
});
describe('addMonths', () => {
  it('clamps to the last day and crosses the year', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
  });
});

describe('detectRecurring', () => {
  const netflix = [tx('2026-09-10', 'Netflix 09', -39.9), tx('2026-10-10', 'Netflix 10', -39.9), tx('2026-11-10', 'Netflix 11', -39.9), tx('2026-12-10', 'Netflix 12', -39.9)];

  it('finds a monthly charge with its totals and next date', () => {
    const { items, monthly, yearly } = detectRecurring(netflix, today);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ name: 'Netflix 12', typical: 39.9, lastDate: '2026-12-10', nextDate: '2027-01-10', months: 4, priceChanged: false });
    expect(monthly).toBeCloseTo(39.9);
    expect(yearly).toBeCloseTo(39.9 * 12);
  });
  it('needs three distinct months', () => {
    expect(detectRecurring(netflix.slice(0, 2), today).items).toHaveLength(0);
    const sameMonth = [tx('2026-10-01', 'Gym', -50), tx('2026-10-15', 'Gym', -50), tx('2026-11-01', 'Gym', -50)];
    expect(detectRecurring(sameMonth, today).items).toHaveLength(0);
  });
  it('tolerates amounts within 15% of the median and ignores outliers', () => {
    const rows = [tx('2026-09-10', 'Energia', -100), tx('2026-10-10', 'Energia', -110), tx('2026-11-10', 'Energia', -90), tx('2026-12-10', 'Energia', -400)];
    const [item] = detectRecurring(rows, today).items;
    expect(item.months).toBe(3);
    expect(item.typical).toBe(100);
  });
  it('tolerates one missing month but not two', () => {
    const one = [tx('2026-06-10', 'Seguro', -80), tx('2026-07-10', 'Seguro', -80), tx('2026-09-10', 'Seguro', -80), tx('2026-10-10', 'Seguro', -80), tx('2026-11-10', 'Seguro', -80)];
    expect(detectRecurring(one, today).items).toHaveLength(1);
    const two = [tx('2026-05-10', 'Seguro', -80), tx('2026-07-10', 'Seguro', -80), tx('2026-09-10', 'Seguro', -80), tx('2026-11-10', 'Seguro', -80)];
    expect(detectRecurring(two, today).items).toHaveLength(0);
  });
  it('rejects irregular cadence', () => {
    const rows = [tx('2026-10-01', 'Padaria', -30), tx('2026-10-12', 'Padaria', -30), tx('2026-11-03', 'Padaria', -30), tx('2026-11-20', 'Padaria', -30)];
    expect(detectRecurring(rows, today).items).toHaveLength(0);
  });
  it('flags a price change above 10% on the newest charge', () => {
    const rows = [tx('2026-09-05', 'Spotify', -20), tx('2026-10-05', 'Spotify', -20), tx('2026-11-05', 'Spotify', -20), tx('2026-12-05', 'Spotify', -23)];
    const [item] = detectRecurring(rows, today).items;
    expect(item.priceChanged).toBe(true);
    expect(item.change).toBeCloseTo(0.15);
    expect(item.lastAmount).toBe(23);
  });
  it('keeps a larger price rise as the newest charge of the series', () => {
    const rows = [tx('2026-09-05', 'Plano', -50), tx('2026-10-05', 'Plano', -50), tx('2026-11-05', 'Plano', -50), tx('2026-12-05', 'Plano', -70)];
    const [item] = detectRecurring(rows, today).items;
    expect(item).toMatchObject({ lastDate: '2026-12-05', lastAmount: 70, priceChanged: true });
  });
  it('does not flag small changes', () => {
    const rows = [tx('2026-09-05', 'Plano', -100), tx('2026-10-05', 'Plano', -100), tx('2026-11-05', 'Plano', -100), tx('2026-12-05', 'Plano', -105)];
    expect(detectRecurring(rows, today).items[0].priceChanged).toBe(false);
  });
  it('separates payees by counterparty document', () => {
    const rows = [
      ...[9, 10, 11].map((m) => tx(`2026-${m < 10 ? '0' : ''}${m}-05`, 'PIX Maria', -100, { counterparty: '111' })),
      ...[9, 10, 11].map((m) => tx(`2026-${m < 10 ? '0' : ''}${m}-07`, 'PIX Maria', -300, { counterparty: '222' })),
    ];
    expect(detectRecurring(rows, today).items.map((item) => item.typical).sort()).toEqual([100, 300]);
  });
  it('ignores income and series that stopped more than two months ago', () => {
    const income = netflix.map((row) => ({ ...row, group: 'Entrada' }));
    expect(detectRecurring(income, today).items).toHaveLength(0);
    const old = [tx('2026-01-10', 'Antigo', -10), tx('2026-02-10', 'Antigo', -10), tx('2026-03-10', 'Antigo', -10)];
    expect(detectRecurring(old, today).items).toHaveLength(0);
  });
  it('skips habits with several charges a month and installment purchases', () => {
    const habit = [9, 10, 11].flatMap((m) => [tx(`2026-${m < 10 ? '0' : ''}${m}-03`, 'Mercado', -100), tx(`2026-${m < 10 ? '0' : ''}${m}-17`, 'Mercado', -100)]);
    expect(detectRecurring(habit, today).items).toHaveLength(0);
    const parts = [9, 10, 11].map((m) => tx(`2026-${m < 10 ? '0' : ''}${m}-03`, 'TV', -100, { installment: { number: m - 8, total: 6 } }));
    expect(detectRecurring(parts, today).items).toHaveLength(0);
  });
  it('groups by merchant when present and shows it as the name', () => {
    const rows = [['2026-09-05', 'COMPRA 111'], ['2026-10-05', 'COMPRA 222'], ['2026-11-05', 'PAG*XYZ']].map(([date, description]) => tx(date, description, -30, { merchant: 'Gym Club' }));
    const [item] = detectRecurring(rows, today).items;
    expect(item.name).toBe('Gym Club');
    expect(item.months).toBe(3);
  });
  it('orders by monthly amount', () => {
    const rows = [...netflix, ...[9, 10, 11].map((m) => tx(`2026-${m < 10 ? '0' : ''}${m}-20`, 'Aluguel', -1500))];
    expect(detectRecurring(rows, today).items.map((item) => item.name)).toEqual(['Aluguel', 'Netflix 12']);
  });
});
