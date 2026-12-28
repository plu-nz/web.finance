import type { Transaction } from './sheets';
import type { Key } from './locale';

export interface DetailField { label: Key; value: string }

interface Formatters { t: (key: Key) => string; date: (value: string) => string }

/** The fields of one transaction that have a value, in display order. The summary of the sheet shows the rest. */
export function detailFields(row: Transaction, { t, date }: Formatters): DetailField[] {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const merchant = row.merchant && !same(row.merchant, row.description) ? row.merchant : '';
  const fields: Array<[Key, string | undefined]> = [
    ['csvMerchant', merchant],
    ['detailCounterparty', row.counterparty],
    ['detailDocument', row.document],
    ['detailType', row.type],
    ['detailCard', row.cardFinal],
    ['detailInstallment', row.installment && `${row.installment.number} ${t('installmentsOf')} ${row.installment.total}`],
    ['detailBillDue', row.billDue && date(row.billDue)],
    ['detailRefund', row.refund ? t('detailRefundValue') : ''],
    ['detailId', row.id],
  ];
  return fields.flatMap(([label, value]) => value ? [{ label, value }] : []);
}
