import { describe, expect, it } from 'vitest';
import { accountName, sideName, transferSides } from './account-name';
import type { Transaction } from './sheets';

const row = (extra: Partial<Transaction> = {}): Transaction => ({ id: 'r', date: '2026-12-01', month: '2026-12', account: 'Bank', description: '', type: '', group: '', category: '', amount: -1, color: '#aaaaaa', ...extra });
const own = row({ accountLabel: 'Invest', accountColor: '#bbbbbb' });
const labelled = row({ accountLabel: 'Checking' });

describe('accountName', () => {
  it('names an account with its own color by its label', () => {
    expect(accountName(own)).toEqual({ name: 'Invest', color: '#bbbbbb' });
  });
  it('names any other row by its bank', () => {
    expect(accountName(labelled)).toEqual({ name: 'Bank', color: '#aaaaaa' });
    expect(accountName(row())).toEqual({ name: 'Bank', color: '#aaaaaa' });
  });
  it('keeps the own color when the label repeats the bank name', () => {
    expect(accountName(row({ accountColor: '#bbbbbb' }))).toEqual({ name: 'Bank', color: '#bbbbbb' });
  });
});

describe('sideName', () => {
  it('uses the labels alone within one bank, falling back to the bank', () => {
    const pair = { out: labelled, in: own };
    expect(sideName(pair, pair.out)).toEqual({ name: 'Checking', color: '#aaaaaa' });
    expect(sideName(pair, pair.in)).toEqual({ name: 'Invest', color: '#bbbbbb' });
    expect(sideName({ out: row(), in: own }, row())).toEqual({ name: 'Bank', color: '#aaaaaa' });
  });
  it('follows the row rule across banks', () => {
    const pair = { out: row({ account: 'Other', accountLabel: 'Checking' }), in: own };
    expect(sideName(pair, pair.out)).toEqual({ name: 'Other', color: '#aaaaaa' });
    expect(sideName(pair, pair.in)).toEqual({ name: 'Invest', color: '#bbbbbb' });
  });
});

describe('card bill payments', () => {
  const bill = (extra: Partial<Transaction> = {}) => row({ category: 'Fatura', ...extra });
  it('shows one bank name, without the account labels', () => {
    const pair = { out: bill({ accountLabel: 'Bank conta' }), in: bill({ accountLabel: 'Bank cartão' }) };
    expect(transferSides(pair)).toEqual([{ name: 'Bank', color: '#aaaaaa' }]);
  });
  it('shows both sides when their names differ', () => {
    const pair = { out: bill({ accountLabel: 'Invest', accountColor: '#bbbbbb' }), in: bill({ accountLabel: 'Bank cartão' }) };
    expect(transferSides(pair).map((side) => side.name)).toEqual(['Invest', 'Bank']);
    expect(transferSides({ out: bill(), in: bill({ account: 'Other' }) }).map((side) => side.name)).toEqual(['Bank', 'Other']);
  });
  it('goes by the saved category of the paying side', () => {
    expect(transferSides({ out: row({ category: 'Fatura de cartão' }), in: row() })).toHaveLength(1);
    expect(transferSides({ out: row({ category: 'Transferências' }), in: row() })).toHaveLength(2);
  });
});
