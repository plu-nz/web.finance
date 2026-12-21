import { describe, expect, it } from 'vitest';
import { projectInstallments } from './installments';
import type { Transaction } from './sheets';

let n = 0;
const tx = (date: string, description: string, amount: number, number: number, total: number, extra: Partial<Transaction> = {}): Transaction => ({
  id: `t${n += 1}`, date, month: date.slice(0, 7), account: 'Banco', accountId: 'c1', accountLabel: 'Visa', cardFinal: '1234', description, type: '', group: 'Compra no cartão', category: 'Compras', amount, installment: { number, total }, ...extra,
});
const today = new Date(2026, 10, 20); // November 2026

describe('projectInstallments', () => {
  it('projects the remaining installments from the newest row only', () => {
    const rows = [tx('2026-09-12', 'TV 01/04', -100, 1, 4), tx('2026-10-12', 'TV 02/04', -100, 2, 4), tx('2026-11-12', 'TV 03/04', -100, 3, 4)];
    const report = projectInstallments(rows, today);
    expect(report.purchases).toHaveLength(1);
    expect(report.purchases[0]).toMatchObject({ number: 3, total: 4, remaining: 1, amount: 100, nextMonth: '2026-12', card: 'Visa 1234' });
    expect(report.months).toEqual([{ month: '2026-12', total: 100, cards: [{ card: 'Visa 1234', total: 100 }] }]);
    expect(report.remaining).toBe(100);
  });
  it('crosses the year end', () => {
    const report = projectInstallments([tx('2026-11-28', 'Sofá', -250, 2, 6)], today);
    expect(report.months.map((month) => month.month)).toEqual(['2026-12', '2027-01', '2027-02', '2027-03']);
    expect(report.remaining).toBe(1000);
  });
  it('drops finished purchases and months already past', () => {
    const finished = tx('2026-11-01', 'Fim', -50, 4, 4);
    const stale = tx('2026-05-01', 'Velho', -50, 2, 4);
    expect(projectInstallments([finished, stale], today).purchases).toHaveLength(0);
    const lagging = tx('2026-08-01', 'Atrasado', -50, 2, 6);
    expect(projectInstallments([lagging], today).months.map((month) => month.month)).toEqual(['2026-11', '2026-12']);
  });
  it('adds purchases per month and per card without double counting', () => {
    const rows = [
      tx('2026-10-10', 'Loja A', -100, 1, 3), tx('2026-11-10', 'Loja A', -100, 2, 3),
      tx('2026-11-11', 'Loja B', -40, 1, 2, { accountId: 'c2', accountLabel: 'Master', cardFinal: '9999' }),
    ];
    const [december] = projectInstallments(rows, today).months;
    expect(december).toMatchObject({ month: '2026-12', total: 140 });
    expect(december.cards).toEqual([{ card: 'Visa 1234', total: 100 }, { card: 'Master 9999', total: 40 }]);
  });
  it('keeps two identical purchases apart', () => {
    const rows = [tx('2026-10-01', 'Loja', -10, 1, 3), tx('2026-10-02', 'Loja', -10, 1, 3), tx('2026-11-01', 'Loja', -10, 2, 3)];
    const report = projectInstallments(rows, today);
    expect(report.purchases.map((item) => item.number).sort()).toEqual([1, 2]);
  });
  it('ignores rows without installments and non-spending rows', () => {
    const plain = tx('2026-11-01', 'Simples', -10, 1, 1);
    delete plain.installment;
    const income = tx('2026-11-01', 'Estorno', 10, 1, 3, { group: 'Entrada' });
    expect(projectInstallments([plain, income], today).purchases).toHaveLength(0);
  });
  it('follows the bill due date and reports it per card', () => {
    const row = tx('2026-11-28', 'Sofá', -250, 2, 4, { billDue: '2026-12-10' });
    const report = projectInstallments([row], today);
    expect(report.months).toEqual([
      { month: '2026-12', total: 250, cards: [{ card: 'Visa 1234', total: 250, due: '2026-12-10' }] },
      { month: '2027-01', total: 250, cards: [{ card: 'Visa 1234', total: 250, due: '2027-01-10' }] },
      { month: '2027-02', total: 250, cards: [{ card: 'Visa 1234', total: 250, due: '2027-02-10' }] },
    ]);
  });
  it('sums open card bills per card and month, counting an installment parcela once', () => {
    const rows = [
      tx('2026-11-28', 'Sofá', -250, 2, 4, { billDue: '2026-12-10' }),
      tx('2026-11-20', 'Mercado', -80, 1, 1, { billDue: '2026-12-10' }),
      tx('2026-11-21', 'Posto', -60, 1, 1, { billDue: '2026-12-10', accountId: 'c2', accountLabel: 'Master', cardFinal: '9999' }),
      tx('2026-11-25', 'Café', -10, 1, 1, { billDue: '2026-11-05' }),
    ].map((row) => row.installment?.total === 1 ? { ...row, installment: undefined } : row);
    const report = projectInstallments(rows, today);
    const [december, january] = report.months;
    expect(december).toMatchObject({ month: '2026-12', total: 390 });
    expect(december.cards).toEqual([{ card: 'Visa 1234', total: 330, due: '2026-12-10' }, { card: 'Master 9999', total: 60, due: '2026-12-10' }]);
    // The sofa parcela 2 is in December only; parcela 3 is January's. The bill due before today is ignored.
    expect(january).toMatchObject({ month: '2027-01', total: 250 });
    expect(report.months).toHaveLength(3);
  });
  it('estimates no open bill without a due date', () => {
    expect(projectInstallments([tx('2026-11-20', 'Mercado', -80, 1, 1, { installment: undefined })], today).months).toEqual([]);
  });
});
