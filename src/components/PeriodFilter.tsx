import { For } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import type { Preset } from '../period';
import { presets } from '../period';
import { BankPicker } from './BankPicker';
import { DateRange } from './Filters';

const labels = { '7d': 'preset7d', '30d': 'preset30d', month: 'presetMonth', lastMonth: 'presetLastMonth', '90d': 'preset90d', year: 'presetYear', all: 'presetAll' } as const satisfies Record<Preset, string>;

/** Quick period presets. On a phone this is a horizontally scrollable row of 44px targets. */
export function PeriodPills(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <div class="period-pills" role="group" aria-label={s().t('periodGroup')}>
    <For each={presets}>{(preset) => <button type="button" class="pill" aria-pressed={s().filters().preset === preset ? "true" : "false"} onClick={() => s().setPreset(preset)}>{s().t(labels[preset])}</button>}</For>
  </div>;
}

/** Phone: the pills with the active range written out below. */
export function PhonePeriod(props: { store: FinanceStore }) {
  return <section class="period-phone"><PeriodPills store={props.store} /><p class="period-range">{props.store.periodText()}</p></section>;
}

/** Desktop: pills, the From/To dates and the bank filter in one panel above the summary. */
export function PeriodPanel(props: { store: FinanceStore }) {
  return <Card class="period-panel">
    <PeriodPills store={props.store} />
    <div class="period-fields"><DateRange store={props.store} /><BankPicker store={props.store} /></div>
  </Card>;
}
