import { For, Match, Show, Switch, createEffect } from 'solid-js';
import type { FinanceStore } from '../finance-store';
import { analysisViews, nextView, type AnalysisView } from '../chart-nav';
import { MonthlyChart } from './MonthlyChart';
import { CategoryBreakdown } from './CategoryBreakdown';
import { BankBreakdown } from './BankBreakdown';
import { SpendingHeatmap } from './SpendingHeatmap';
import { TopDestinations } from './TopDestinations';
import { FlowChart } from './FlowChart';
import '../styles/insights.css';

const labels = { monthly: 'tabMonthly', categories: 'tabCategories', banks: 'tabBanks', daily: 'tabDaily', destinations: 'tabDestinations', flow: 'tabFlow' } as const;

/** The Overview charts, one at a time behind tabs. Only the selected view is rendered. */
export function AnalysisTabs(props: { store: FinanceStore }) {
  const s = () => props.store;
  const view = () => s().analysisView();
  let list: HTMLDivElement | undefined;
  const tabOf = (value: AnalysisView) => list?.querySelector<HTMLButtonElement>(`#analysis-tab-${value}`);
  // Scrolls only the tab row: scrollIntoView could also move the page.
  const reveal = (value: AnalysisView) => {
    const tab = tabOf(value);
    if (!list || !tab) return;
    const box = list.getBoundingClientRect(), item = tab.getBoundingClientRect();
    const edge = parseFloat(getComputedStyle(list).paddingLeft) || 0;
    if (item.left < box.left + edge) list.scrollLeft -= box.left + edge - item.left;
    else if (item.right > box.right - edge) list.scrollLeft += item.right - box.right + edge;
  };
  createEffect(view, (value) => { requestAnimationFrame(() => reveal(value)); });
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = nextView(view(), event.key);
    if (!next) return;
    event.preventDefault();
    s().setAnalysisView(next);
    tabOf(next)?.focus({ preventScroll: true });
  };
  // Before connecting there is nothing to switch between; the monthly card says why it is empty.
  return <Show when={s().connected()} fallback={<MonthlyChart store={props.store} />}>
    <div class="analysis">
      <div class="analysis-tabs" role="tablist" aria-label={s().t('analysisViews')} ref={(element) => { list = element; }} onKeyDown={onKeyDown}>
        <For each={analysisViews}>{(item) => <button type="button" role="tab" id={`analysis-tab-${item}`} aria-controls="analysis-panel" aria-selected={view() === item ? 'true' : 'false'}
          tabindex={view() === item ? 0 : -1} onClick={() => s().setAnalysisView(item)}>{s().t(labels[item])}</button>}</For>
      </div>
      <div class="analysis-panel" id="analysis-panel" role="tabpanel" aria-labelledby={`analysis-tab-${view()}`} tabindex="0">
        <Switch>
          <Match when={view() === 'monthly'}><MonthlyChart store={props.store} /></Match>
          <Match when={view() === 'categories'}><CategoryBreakdown store={props.store} /></Match>
          <Match when={view() === 'banks'}><BankBreakdown store={props.store} /></Match>
          <Match when={view() === 'daily'}><SpendingHeatmap store={props.store} /></Match>
          <Match when={view() === 'destinations'}><TopDestinations store={props.store} /></Match>
          <Match when={view() === 'flow'}><FlowChart store={props.store} /></Match>
        </Switch>
      </div>
    </div>
  </Show>;
}
