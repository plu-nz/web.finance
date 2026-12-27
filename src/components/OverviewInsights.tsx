import { Show } from 'solid-js';
import type { FinanceStore } from '../finance-store';
import { CategoryBreakdown } from './CategoryBreakdown';
import { BankBreakdown } from './BankBreakdown';
import { NatureBreakdown } from './NatureBreakdown';
import '../styles/insights.css';

/** The insight cards under the monthly chart. They all follow the period, bank, search and nature filters. */
export function OverviewInsights(props: { store: FinanceStore }) {
  return <Show when={props.store.connected()}>
    <div class="insights">
      <NatureBreakdown store={props.store} />
      <CategoryBreakdown store={props.store} />
      <BankBreakdown store={props.store} />
    </div>
  </Show>;
}
