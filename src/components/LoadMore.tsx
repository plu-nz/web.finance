import { Show } from 'solid-js';
import { Button } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';

/** Reveals the next batch of transactions. */
export function LoadMore(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <Show when={s().page().remaining > 0}>
    <div class="load-more"><Button variant="outline" onClick={s().loadMore}>{s().t('loadMore')} ({s().count(s().page().remaining)})</Button></div>
  </Show>;
}
