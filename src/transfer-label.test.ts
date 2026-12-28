import { describe, expect, it } from 'vitest';
import { transferAmountClass, transferDescription, transferName } from './components/transfer-label';
import type { FinanceStore } from './finance-store';
import type { Key } from './locale';
import type { Transaction } from './sheets';

const texts: Partial<Record<Key, string>> = { transferName: '{description}, from {from} to {to}' };
const store = { t: (key: Key) => texts[key] ?? key, number: (value: number) => value.toFixed(2) } as unknown as FinanceStore;
const side = (account: string, category: string) => ({ account, category, amount: -10 }) as Transaction;
const pair = (category: string) => ({ out: side('One', category), in: side('Two', category) });

describe('transfer lines', () => {
  it('tells a card bill payment from a plain transfer', () => {
    expect(transferDescription(store, pair('Transferências'))).toBe('transferDescription');
    for (const category of ['Fatura', 'Fatura de cartão']) expect(transferDescription(store, pair(category))).toBe('billPaymentDescription');
  });
  it('reads as a sentence with both accounts and the amount', () => {
    expect(transferName(store, pair('Transferências'))).toBe('transferDescription, from One to Two, 10.00');
    expect(transferName(store, pair('Fatura'))).toBe('billPaymentDescription, from One to Two, 10.00');
  });
  it('names both sides of a bill payment within one bank', () => {
    expect(transferName(store, { out: side('One', 'Fatura'), in: side('One', 'Fatura') })).toBe('billPaymentDescription, from One to One, 10.00');
  });
  it('colors bill amounts apart from transfer amounts', () => {
    expect(transferAmountClass(pair('Fatura'))).toBe('transfer-amount is-bill');
    expect(transferAmountClass(pair('Transferências'))).toBe('transfer-amount');
  });
});
