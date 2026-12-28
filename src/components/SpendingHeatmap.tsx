import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { moveHeat } from '../insights';
import { spentText } from '../insights-format';
import { Spent } from './Amount';
import '../styles/insights.css';

/**
 * Daily spending in calendar weeks, darker orange for a bigger day. One cell is a tab stop; arrow keys move between days, and the
 * selected day's total is written below the grid. A table of the days is available for screen readers and print.
 */
export function SpendingHeatmap(props: { store: FinanceStore }) {
  const s = () => props.store;
  const map = () => s().insights.heatmap();
  const [picked, setPicked] = createSignal('');
  const lastDate = () => { const weeks = map().weeks; for (let c = weeks.length - 1; c >= 0; c--) for (let r = 6; r >= 0; r--) if (weeks[c][r]) return weeks[c][r]!.date; return ''; };
  const spot = createMemo(() => {
    const weeks = map().weeks, wanted = picked() || lastDate();
    for (let col = 0; col < weeks.length; col++) for (let row = 0; row < 7; row++) if (weeks[col][row]?.date === wanted) return { col, row };
    return { col: 0, row: 0 };
  });
  const current = () => map().weeks[spot().col]?.[spot().row] ?? null;
  const monthName = (date: string) => new Intl.DateTimeFormat(s().locale(), { month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)).replace(/\.$/, '');
  const weekdays = () => {
    // Row 0 is Monday; January 5 1970 was a Monday.
    return Array.from({ length: 7 }, (_, row) => new Intl.DateTimeFormat(s().locale(), { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(1970, 0, 5 + row))));
  };
  const monthLabels = () => {
    let last = '';
    return map().weeks.map((week) => {
      const cell = week.find((item) => item);
      const month = cell ? cell.date.slice(0, 7) : '';
      if (!cell || month === last) return '';
      last = month;
      return monthName(cell.date);
    });
  };
  const describe = (cell: { date: string; amount: number }) => `${s().date(cell.date)}: ${cell.amount ? spentText(cell.amount, s().number, s().t('flowRefunds')) : s().t('heatNone')}`;
  let scroller: HTMLDivElement | undefined;
  createEffect(() => [map().weeks.length], () => { requestAnimationFrame(() => { if (scroller) scroller.scrollLeft = scroller.scrollWidth; }); });
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = moveHeat(map().weeks, spot(), event.key);
    if (next.col === spot().col && next.row === spot().row && !['Home', 'End'].includes(event.key)) { if (event.key.startsWith('Arrow')) event.preventDefault(); return; }
    const cell = map().weeks[next.col]?.[next.row];
    if (!cell) return;
    event.preventDefault();
    setPicked(cell.date);
    const button = scroller?.querySelector<HTMLButtonElement>(`[data-date="${cell.date}"]`);
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  return <Card class="insight-card heat-card">
    <div class="section-title"><div><p class="eyebrow">{s().t('insightsEyebrow')}</p><h2>{s().t('dailySpending')}</h2></div></div>
    <Show when={map().active} fallback={<p class="empty-row">{s().t('noSpending')}</p>}>
      <p class="insight-hint">{map().trimmed ? s().t('heatLast12') : `${s().date(map().range.from)} – ${s().date(map().range.to)}`}</p>
      <div class="heat">
        <div class="heat-weekdays" aria-hidden="true"><span class="heat-month" />
          <For each={weekdays()}>{(name) => <span class="heat-day-name">{name}</span>}</For>
        </div>
        <div class="heat-scroll" ref={(el) => { scroller = el; }} role="group" aria-label={s().t('dailySpending')} onKeyDown={onKeyDown}>
          <div class="heat-weeks">
            <For each={map().weeks}>{(week, col) => <div class="heat-week">
              <span class="heat-month" aria-hidden="true">{monthLabels()[col()]}</span>
              <For each={week}>{(cell, row) => <Show when={cell} fallback={<span class="heat-cell heat-blank" aria-hidden="true" />}>
                {(item) => <button type="button" class={`heat-cell heat-l${item().level}`} data-date={item().date} tabindex={spot().col === col() && spot().row === row() ? 0 : -1} aria-label={describe(item())}
                  aria-current={current()?.date === item().date ? 'true' : undefined} onClick={() => setPicked(item().date)} onPointerEnter={() => setPicked(item().date)} />}
              </Show>}</For>
            </div>}</For>
          </div>
        </div>
      </div>
      <div class="heat-foot">
        <p class="heat-detail" aria-live="polite"><Show when={current()}>{(cell) => <>{s().date(cell().date)}: <Show when={cell().amount} fallback={s().t('heatNone')}><Spent store={props.store} value={cell().amount} /></Show></>}</Show></p>
        <div class="heat-legend" aria-hidden="true"><span>{s().t('heatLess')}</span><i class="heat-l0" /><i class="heat-l1" /><i class="heat-l2" /><i class="heat-l3" /><i class="heat-l4" /><span>{s().t('heatMore')}</span></div>
      </div>
      <p class="insight-total"><span>{s().t('periodSpending')}</span><strong><Spent store={props.store} value={map().total} /></strong></p>
      <details class="alt-table">
        <summary>{s().t('showTable')}</summary>
        <div class="alt-scroll"><table><thead><tr><th>{s().t('date')}</th><th>{s().t('amount')}</th></tr></thead>
          <tbody><For each={map().days}>{(cell) => <tr><td>{s().date(cell.date)}</td><td><Spent store={props.store} value={cell.amount} /></td></tr>}</For></tbody></table></div>
      </details>
    </Show>
  </Card>;
}
