import { Show } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { fill, formatPercent } from '../insights-format';
import '../styles/insights.css';

/** One or two plain sentences that say how the period went. */
export function OverviewHeadline(props: { store: FinanceStore }) {
  const s = () => props.store;
  const text = () => {
    const item = s().insights.headline();
    if (item.kind === 'empty') return s().t('headlineEmpty');
    const amount = s().number(item.amount);
    const lead = item.kind === 'surplus' ? fill(s().t('headlineSurplus'), { amount }) : item.kind === 'deficit' ? fill(s().t('headlineDeficit'), { amount }) : s().t('headlineEven');
    const top = item.top ? ` ${fill(s().t('headlineTop'), { category: item.top.category || s().t('uncategorized'), share: formatPercent(s().locale(), item.top.share) })}` : '';
    return lead + top;
  };
  return <Show when={s().connected()}><Card class="headline-card"><p class="headline">{text()}</p></Card></Show>;
}
