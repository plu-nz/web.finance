import { describe, expect, it } from 'vitest';
import { detailFields } from './details';
import type { Transaction } from './sheets';

const row: Transaction = { id: 'tx-1', date: '2026-11-12', month: '2026-11', account: 'Banco', description: 'Loja Exemplo', type: '', group: 'Gasto', category: 'Compras', amount: -10 };
const format = { t: (key: string) => key, date: (value: string) => `on ${value}` };

describe('detailFields', () => {
  it('keeps only the id when nothing else has a value', () => {
    expect(detailFields(row, format)).toEqual([{ label: 'detailId', value: 'tx-1' }]);
  });
  it('lists every field with a value in order', () => {
    const full: Transaction = { ...row, merchant: 'Exemplo Ltda', counterparty: 'Exemplo Comércio', document: '00000000000000', type: 'PURCHASE', cardFinal: '0000', installment: { number: 2, total: 6 }, billDue: '2026-12-05', refund: true };
    expect(detailFields(full, format).map((field) => [field.label, field.value])).toEqual([
      ['csvMerchant', 'Exemplo Ltda'], ['detailCounterparty', 'Exemplo Comércio'], ['detailDocument', '00000000000000'], ['detailType', 'PURCHASE'],
      ['detailCard', '0000'], ['detailInstallment', '2 installmentsOf 6'], ['detailBillDue', 'on 2026-12-05'], ['detailRefund', 'detailRefundValue'], ['detailId', 'tx-1'],
    ]);
  });
  it('skips a merchant that repeats the description', () => {
    expect(detailFields({ ...row, merchant: ' LOJA EXEMPLO ' }, format).map((field) => field.label)).toEqual(['detailId']);
  });
});
