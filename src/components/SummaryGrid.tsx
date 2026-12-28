import { For, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { delta, type Totals } from '../insights';
import { DeltaChip } from './DeltaChip';
import { Balance, Spent } from './Amount';
import { keptText } from '../insights-format';
import '../styles/insights.css';

type Field = Exclude<keyof Totals, 'reserveCount' | 'investedCount'>;

/** Income, spending, balance, savings and investments of the period, each next to its change against earlier periods. */
export function SummaryGrid(props: { store: FinanceStore }) {
  const s = () => props.store;
  const totals = () => s().insights.totals();
  const comparison = () => s().insights.comparison();
  const cards = (): Array<{ id: string; label: string; field: Field; mark: string; tone: string; worse?: 'up' | 'down'; value: () => JSX.Element }> => {
    const t = totals();
    const list: Array<{ id: string; label: string; field: Field; mark: string; tone: string; worse?: 'up' | 'down'; value: () => JSX.Element }> = [
      { id: 'income', label: s().t('entries'), field: 'incoming', mark: '↗', tone: 'positive', worse: 'down', value: () => s().number(t.incoming) },
      { id: 'expense', label: s().t('expenses'), field: 'outgoing', mark: '↘', tone: 'negative', worse: 'up', value: () => <Spent store={props.store} value={t.outgoing} /> },
    ];
    if (t.reserveCount) list.push({ id: 'reserve', label: s().t('groupReserve'), field: 'reserve', mark: '▣', tone: 'saved', value: () => keptText(t.reserve, s().number) });
    if (t.investedCount) list.push({ id: 'invested', label: s().t('investedPeriod'), field: 'invested', mark: '△', tone: 'saved', value: () => keptText(t.invested, s().number) });
    return list;
  };
  const deltas = (field: Field) => <>
    <DeltaChip store={props.store} value={comparison().previous ? delta(totals()[field], comparison().previous![field]) : null} label={s().t('deltaPrevious')} worseWhen={field === 'outgoing' ? 'up' : field === 'incoming' || field === 'balance' ? 'down' : undefined} />
    <DeltaChip store={props.store} value={comparison().average ? delta(totals()[field], comparison().average![field]) : null} label={s().t('deltaAverage')} worseWhen={field === 'outgoing' ? 'up' : field === 'incoming' || field === 'balance' ? 'down' : undefined} />
  </>;
  return <section class={s().narrow() ? 'kpi-phone' : 'kpi-desktop'} aria-label={s().t('overview')}>
    <Show when={s().narrow()}>
      <Card class="hero-card">
        <p>{s().t('net')}</p>
        <strong class={totals().balance < 0 ? 'negative' : 'positive'}><Balance store={props.store} value={totals().balance} /></strong>
        <small>{s().t('netHint')}</small>
        <span class="kpi-deltas">{deltas('balance')}</span>
      </Card>
    </Show>
    <div class="kpi-grid">
      <For each={cards()}>{(card) => <Card class="kpi-card">
        <Show when={!s().narrow()}><span class={`summary-mark ${card.tone === 'saved' ? 'balance-mark' : card.id === 'income' ? 'income-mark' : 'expense-mark'}`} aria-hidden="true">{card.mark}</span></Show>
        <p>{card.label}</p>
        <strong class={card.tone === 'saved' ? 'saved' : card.tone}>{card.value()}</strong>
        <span class="kpi-deltas">{deltas(card.field)}</span>
      </Card>}</For>
      <Show when={!s().narrow()}>
        <Card class="kpi-card">
          <span class="summary-mark balance-mark" aria-hidden="true">≈</span>
          <p>{s().t('net')}</p>
          <strong class={totals().balance < 0 ? 'negative' : 'positive'}><Balance store={props.store} value={totals().balance} /></strong>
          <span class="kpi-deltas">{deltas('balance')}</span>
          <small>{s().t('netHint')}</small>
        </Card>
      </Show>
    </div>
  </section>;
}
