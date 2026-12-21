import { For, Show } from 'solid-js';
import { Button } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { groups } from '../transactions';

/** Phone layout: one card per transaction. */
export function TransactionList(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <Show when={s().filtered().length} fallback={<p class="empty-row">{s().connected() ? s().t('noRows') : s().t('noConnection')}</p>}>
    <ul class="tx-cards">
      <For each={s().filtered().slice(0, 250)}>{(row) => {
        const draft = () => s().draftFor(row);
        return <li class="tx-card">
          <div class="tx-card-head"><strong>{row.description || '—'}</strong><span class={`amount-cell ${row.amount >= 0 ? 'positive' : 'negative'}`}>{row.amount >= 0 ? '+' : '−'} {s().number(Math.abs(row.amount))}</span></div>
          <p class="tx-card-meta">{s().date(row.date)} · {row.account || '—'}</p>
          <label class="tx-field"><span>{s().t('category')}</span><input class="table-input" value={draft().category} onInput={(event) => s().changeDraft(row, 'category', event.currentTarget.value)} /></label>
          <label class="tx-field"><span>{s().t('group')}</span><select class="table-input" value={draft().group} onChange={(event) => s().changeDraft(row, 'group', event.currentTarget.value)}><For each={groups}>{(group) => <option value={group.value}>{s().t(group.label)}</option>}</For></select></label>
          <Button class="tx-save" size="sm" variant="outline" disabled={s().savingId() === row.id} onClick={() => void s().save(row)}>{s().savingId() === row.id ? s().t('saving') : s().t('save')}</Button>
        </li>;
      }}</For>
    </ul>
    <Show when={s().filtered().length > 250}><p class="more-row">{s().t('partial')}</p></Show>
  </Show>;
}
