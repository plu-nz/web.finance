import { For } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { formatPercent } from '../insights-format';
import '../styles/insights.css';

/** Income and fixed, variable and undefined spending of the period, plus fixed spending as a share of income. */
export function NatureBreakdown(props: { store: FinanceStore }) {
  const s = () => props.store;
  const items = () => {
    const totals = s().insights.natures();
    return [
      { label: s().natureLabel('income'), value: s().number(totals.income) },
      { label: s().natureLabel('fixed'), value: s().number(totals.fixed) },
      { label: s().natureLabel('variable'), value: s().number(totals.variable) },
      { label: s().natureLabel('undefined'), value: s().number(totals.undefined) },
      { label: s().t('natureShare'), value: totals.fixedShare === null ? '—' : formatPercent(s().locale(), totals.fixedShare) },
    ];
  };
  return <Card class="insight-card nature-card">
    <div class="section-title"><div><p class="eyebrow">{s().t('insightsEyebrow')}</p><h2>{s().t('natureHeading')}</h2></div></div>
    <dl class="nature-grid">
      <For each={items()} keyed={(item) => item.label}>{(item) => <div><dt>{item().label}</dt><dd>{item().value}</dd></div>}</For>
    </dl>
  </Card>;
}
