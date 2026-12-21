import { Show, createMemo } from 'solid-js';
import { EmptyState } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { filterTransactions } from '../transactions';
import { BudgetsCard } from './BudgetsCard';
import { RecurringCard } from './RecurringCard';
import { InstallmentsCard } from './InstallmentsCard';

/** Budgets, recurring charges and installments. Recurring and installments follow the bank filter, not the period. */
export function PlanningView(props: { store: FinanceStore }) {
  const s = () => props.store;
  // Detection needs the whole history, so only the bank filter applies.
  const rows = createMemo(() => filterTransactions(s().transactions(), { ...s().filters(), query: '', category: '', from: '', to: '' }, s().locale()));
  return <Show when={s().connected()} fallback={<Show when={s().narrow()}><EmptyState icon="history">{s().t('noPlanningData')}</EmptyState></Show>}>
    <section class="planning" aria-label={s().t('planning')}>
      <BudgetsCard store={props.store} />
      <RecurringCard store={props.store} rows={rows()} />
      <InstallmentsCard store={props.store} rows={rows()} />
    </section>
  </Show>;
}
