import { Show } from 'solid-js';
import type { FinanceStore } from '../finance-store';
import type { Delta } from '../insights';
import { describeDelta } from '../insights-format';

/**
 * A change against an earlier period: arrow, percent and what it is compared with. `worseWhen` is the direction that is bad news
 * (spending going up), so the color never carries the meaning alone: the arrow and the numbers do.
 */
export function DeltaChip(props: { store: FinanceStore; value: Delta | null | undefined; label: string; worseWhen?: 'up' | 'down' }) {
  const view = () => props.value ? describeDelta(props.value, props.store.locale(), { fresh: props.store.t('deltaNew') }) : null;
  const tone = (direction: 'up' | 'down' | 'flat' | 'new') => {
    if (direction === 'flat' || !props.worseWhen) return 'neutral';
    return (direction === 'down' ? 'down' : 'up') === props.worseWhen ? 'bad' : 'good';
  };
  return <Show when={view()}>{(item) => <span class={`delta delta-${tone(item().tone)}`}><span class="delta-arrow">{item().arrow}</span> {item().text} <span class="delta-label">{props.label}</span></span>}</Show>;
}
