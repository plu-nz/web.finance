import { For, Show, createEffect, createSignal } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';

export function MonthlyChart(props: { store: FinanceStore }) {
  const s = () => props.store;
  const [selected, setSelected] = createSignal('');
  const shown = () => s().chart().find((item) => item.month === selected()) ?? s().chart()[s().chart().length - 1];
  let scroller: HTMLDivElement | undefined;
  // Axis labels show only the short month; the detail line and the screen-reader table keep month and year.
  const shortMonth = (value: string) => {
    const parsed = new Date(`${value}-01T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat(s().locale(), { month: 'short', timeZone: 'UTC' }).format(parsed).replace(/\.$/, '');
  };
  // Months run oldest to newest, so start the phone chart at the newest one.
  createEffect(() => [s().chart().length, s().narrow()], () => { if (s().narrow() && scroller) scroller.scrollLeft = scroller.scrollWidth; });
  return <Card class="chart-card">
    <div class="section-title"><div><p class="eyebrow">{s().t('chartEyebrow')}</p><h2>{s().t('monthly')}</h2></div><div class="legend"><span><i class="legend-income" />{s().t('entries')}</span><span><i class="legend-expense" />{s().t('expenses')}</span></div></div>
    <Show when={s().chart().length} fallback={<div class="chart"><p class="chart-empty">{s().connected() ? s().t('noData') : s().t('noConnection')}</p></div>}>
      <div class="chart" aria-hidden="true" ref={(element) => { scroller = element; }}>
        <For each={s().chart()}>{(item) => <div class={`month-column ${shown()?.month === item.month ? 'is-selected' : ''}`} onClick={() => setSelected(item.month)}><div class="bars"><span class="bar bar-income" style={{ height: `${item.income ? Math.max(5, item.income / item.max * 100) : 0}%` }} title={`${s().t('entries')}: ${s().number(item.income)}`} /><span class="bar bar-expense" style={{ height: `${item.expense ? Math.max(5, item.expense / item.max * 100) : 0}%` }} title={`${s().t('expenses')}: ${s().number(item.expense)}`} /></div><span class="month-label">{shortMonth(item.month)}</span></div>}</For>
      </div>
      <Show when={s().narrow() && shown()}>{(item) =>
        <p class="month-detail" aria-hidden="true"><strong>{s().monthName(item().month)}</strong><span class="positive">+ {s().number(item().income)}</span><span class="negative">− {s().number(item().expense)}</span></p>
      }</Show>
      <div class="visually-hidden"><table>
        <caption>{s().t('monthly')}</caption>
        <thead><tr><th scope="col">{s().t('monthColumn')}</th><th scope="col">{s().t('entries')}</th><th scope="col">{s().t('expenses')}</th></tr></thead>
        <tbody><For each={s().chart()}>{(item) => <tr><th scope="row">{s().monthName(item.month)}</th><td>{s().number(item.income)}</td><td>{s().number(item.expense)}</td></tr>}</For></tbody>
      </table></div>
    </Show>
  </Card>;
}
