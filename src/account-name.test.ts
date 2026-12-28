import { describe, expect, it } from 'vitest';
import { accountName, sideName } from './account-name';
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
  const names = (out: Transaction, into: Transaction) => [out, into].map((side) => sideName({ out, in: into }, side).name);
  it('names both sides by bank, without the account labels, even within one bank', () => {
    expect(names(bill({ accountLabel: 'Bank conta' }), bill({ accountLabel: 'Bank cartão' }))).toEqual(['Bank', 'Bank']);
    expect(names(bill(), bill({ account: 'Other' }))).toEqual(['Bank', 'Other']);
  });
  it('keeps the label of an account with its own color', () => {
    expect(names(bill({ accountLabel: 'Invest', accountColor: '#bbbbbb' }), bill({ accountLabel: 'Bank cartão' }))).toEqual(['Invest', 'Bank']);
  });
  it('goes by the saved category of the paying side', () => {
    const card = row({ accountLabel: 'Bank cartão' });
    expect(names(row({ category: 'Fatura de cartão', accountLabel: 'Bank conta' }), card)).toEqual(['Bank', 'Bank']);
    expect(names(row({ category: 'Transferências', accountLabel: 'Bank conta' }), card)).toEqual(['Bank conta', 'Bank cartão']);
  });
});
