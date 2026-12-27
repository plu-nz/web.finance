import type { Transaction } from './sheets';

/** Quotes a CSV cell. Text starting with = + - @ (or a control character) gets a leading quote so spreadsheets do not run it as a formula. */
export function csvCell(value: string | number): string {
  let text = typeof value === 'number' ? String(value) : value;
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export interface CsvLabels { headers: [string, string, string, string, string, string, string, string, string, string]; source: (row: Transaction) => string; nature: (row: Transaction) => string }

/** CSV text (CRLF lines, UTF-8 BOM for Excel): date, description, merchant, bank, account, amount, category, group, nature, source. */
export function toCsv(rows: Transaction[], labels: CsvLabels): string {
  const lines = [labels.headers.map(csvCell), ...rows.map((row) => [
    csvCell(row.date), csvCell(row.description), csvCell(row.merchant ?? ''), csvCell(row.account), csvCell(row.accountLabel ?? ''), csvCell(row.amount),
    csvCell(row.category), csvCell(row.group), csvCell(labels.nature(row)), csvCell(labels.source(row)),
  ])];
  return `\ufeff${lines.map((line) => line.join(',')).join('\r\n')}\r\n`;
}

/** Downloads text as a file from memory; nothing is stored. */
export function downloadText(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.rel = 'noopener';
  document.body.append(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
