import { For, Show, createEffect, createSignal } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { nextMonth } from '../chart-nav';
import { keptText, spentText } from '../insights-format';
import { Spent } from './Amount';
import { formatMonthLong } from '../format';
export function MonthlyChart(props: { store: FinanceStore }) {
  const s = () => props.store;
  const [selected, setSelected] = createSignal('');
  const shown = () => s().chart().find((item) => item.month === selected()) ?? s().chart()[s().chart().length - 1];
  let scroller: HTMLDivElement | undefined;
  // Axis labels show only the short month; the accessible name and the detail line keep month and year.
  const shortMonth = (value: string) => {
    const parsed = new Date(`${value}-01T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat(s().locale(), { month: 'short', timeZone: 'UTC' }).format(parsed).replace(/\.$/, '');
  };
  const spent = (value: number) => spentText(value, s().number, s().t('flowRefunds'));
  const label = (item: { month: string; income: number; expense: number; invested: number }) =>
    `${formatMonthLong(s().locale(), item.month)}: ${s().t('entries')} ${s().number(item.income)}, ${s().t('expenses')} ${spent(item.expense)}, ${s().t('invested')} ${s().number(item.invested)}`;
  // Months run oldest to newest, so start the chart at the newest one.
  createEffect(() => [s().chart().length], () => { if (scroller) scroller.scrollLeft = scroller.scrollWidth; });
  // Roving tabindex: arrows move the selection and the focus together; Home and End jump to the ends.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const months = s().chart().map((item) => item.month);
    const rtl = scroller ? getComputedStyle(scroller).direction === 'rtl' : false;
    const target = nextMonth(months, shown()?.month ?? '', event.key, rtl);
    if (!target) return;
    event.preventDefault();
    setSelected(target);
    const button = scroller?.querySelector<HTMLButtonElement>(`[data-month="${target}"]`);
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  return <Card class="chart-card">
    <div class="section-title"><div><p class="eyebrow">{s().t('chartEyebrow')}</p><h2>{s().t('monthly')}</h2></div><div class="legend"><span><i class="legend-income" />{s().t('entries')}</span><span><i class="legend-expense" />{s().t('expenses')}</span><span><i class="legend-invested" />{s().t('invested')}</span></div></div>
    <Show when={s().chart().length} fallback={<div class="chart"><p class="chart-empty">{s().connected() ? s().t('noData') : s().t('noConnection')}</p></div>}>
      <div class="chart" role="group" aria-label={s().t('monthly')} ref={(element) => { scroller = element; }} onKeyDown={onKeyDown}>
        <For each={s().chart()}>{(item) => <button type="button" class={`month-column ${shown()?.month === item.month ? 'is-selected' : ''}`} data-month={item.month} aria-label={label(item)} aria-pressed={shown()?.month === item.month ? 'true' : 'false'} tabindex={shown()?.month === item.month ? 0 : -1} onClick={() => setSelected(item.month)}>
          <span class="bars" aria-hidden="true"><span class="bar bar-income" style={{ height: `${item.income ? Math.max(5, item.income / item.max * 100) : 0}%` }} title={`${s().t('entries')}: ${s().number(item.income)}`} /><span class="bar-stack"><span class="bar bar-invested" style={{ height: `${item.invested ? Math.max(5, item.invested / item.max * 100) : 0}%`, 'margin-bottom': item.expense > 0 ? '2px' : undefined }} title={`${s().t('invested')}: ${s().number(item.invested)}`} /><span class="bar bar-expense" style={{ height: `${item.expense > 0 ? Math.max(5, item.expense / item.max * 100) : 0}%` }} title={`${s().t('expenses')}: ${spent(item.expense)}`} /></span></span>
          <span class="month-label" aria-hidden="true">{shortMonth(item.month)}</span>
        </button>}</For>
      </div>
      <p class="month-detail"><Show when={shown()}>{(item) => <><strong>{s().monthName(item().month)}</strong><span class="positive">{s().t('entries')} {s().number(item().income)}</span><span class="detail-expense">{s().t('expenses')} <Spent store={props.store} value={item().expense} /></span><span class="detail-invested">{s().t('invested')} {keptText(item().invested, s().number)}</span></>}</Show></p>
    </Show>
  </Card>;
}
