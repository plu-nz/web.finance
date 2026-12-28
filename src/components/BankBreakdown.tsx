import { Show } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { formatPercent } from '../insights-format';
import { BarList, type BarItem } from './BarList';
import { Spent } from './Amount';
import '../styles/insights.css';

/** Spending per bank or card in the bank's own color, with the accounts inside a bank that has several. */
export function BankBreakdown(props: { store: FinanceStore }) {
  const s = () => props.store;
  const items = (): BarItem[] => {
    const rows = s().insights.banks();
    const max = Math.max(0, ...rows.map((row) => row.amount)) || 1;
    return rows.map((row) => ({
      id: row.bank || '—',
      label: <span class="bank-name" style={row.color ? { color: row.color } : undefined}>{row.bank || '—'}</span>,
      amountText: row.amount > 0 ? `${s().number(row.amount)} · ${formatPercent(s().locale(), row.share)}` : <Spent store={props.store} value={row.amount} />,
      ratio: row.amount / max,
      color: row.color,
      sub: row.accounts.map((account) => ({ label: account.label || row.bank || '—', amountText: <Spent store={props.store} value={account.amount} />, ratio: row.amount > 0 ? account.amount / row.amount : 0 })),
    }));
  };
  return <Card class="insight-card">
    <div class="section-title"><div><p class="eyebrow">{s().t('insightsEyebrow')}</p><h2>{s().t('spendingByBank')}</h2></div></div>
    <Show when={items().length} fallback={<p class="empty-row">{s().t('noSpending')}</p>}>
      <BarList label={s().t('spendingByBank')} items={items()} limit={6} moreLabel={s().t('showAll')} lessLabel={s().t('showLess')} />
    </Show>
  </Card>;
}
