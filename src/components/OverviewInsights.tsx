import { Show } from 'solid-js';
import type { FinanceStore } from '../finance-store';
import { CategoryBreakdown } from './CategoryBreakdown';
import { BankBreakdown } from './BankBreakdown';
import { SpendingHeatmap } from './SpendingHeatmap';
import { TopDestinations } from './TopDestinations';
import { FlowChart } from './FlowChart';
import '../styles/insights.css';

/** The insight cards under the monthly chart. They all follow the period, bank and search filters. */
export function OverviewInsights(props: { store: FinanceStore }) {
  return <Show when={props.store.connected()}>
    <div class="insights">
      <CategoryBreakdown store={props.store} />
      <BankBreakdown store={props.store} />
      <SpendingHeatmap store={props.store} />
      <TopDestinations store={props.store} />
      <FlowChart store={props.store} />
    </div>
  </Show>;
}
