import { For, Show } from 'solid-js';
import { Button } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { groups } from '../transactions';
import { Sheet } from './Sheet';

/** Edits one transaction's category and group. Drafts live in the store, so closing keeps them. */
export function EditSheet(props: { store: FinanceStore; id: string; onClose: () => void }) {
  const s = () => props.store;
  const row = () => s().transactions().find((item) => item.id === props.id);
  const error = () => s().noticeKind() === 'error' ? s().notice() : '';
  return <Sheet open={props.id !== '' && row() !== undefined} title={s().t('editTransaction')} closeLabel={s().t('closeSheet')} onClose={props.onClose}
    footer={<Show when={row()}>{(current) => <>
      <Show when={s().drafts()[current().id]}><Button variant="ghost" class="sheet-secondary" onClick={() => s().discardDraft(current())}>{s().t('discard')}</Button></Show>
      <Button class="sheet-primary" disabled={s().savingId() === current().id} onClick={() => void s().save(current()).then((saved) => { if (saved) props.onClose(); })}>{s().savingId() === current().id ? s().t('saving') : s().t('save')}</Button>
    </>}</Show>}>
    <Show when={row()}>{(current) => <>
      <div class="edit-summary">
        <strong>{current().description || '—'}</strong>
        <span>{s().date(current().date)} · {current().account || '—'}</span>
        <span class={`amount-cell ${current().amount >= 0 ? 'positive' : 'negative'}`}>{current().amount >= 0 ? '+' : '−'} {s().number(Math.abs(current().amount))}</span>
      </div>
      <Show when={error()}><p class="sheet-error" role="alert">{error()}</p></Show>
      <label class="sheet-field"><span>{s().t('category')}</span>
        <input class="table-input" list="category-options" autocomplete="off" value={s().draftFor(current()).category} onInput={(event) => s().changeDraft(current(), 'category', event.currentTarget.value)} />
        <datalist id="category-options"><For each={s().categories()}>{(category) => <option value={category} />}</For></datalist>
      </label>
      <label class="sheet-field"><span>{s().t('group')}</span>
        <select class="table-input" value={s().draftFor(current()).group} onChange={(event) => s().changeDraft(current(), 'group', event.currentTarget.value)}><For each={groups}>{(group) => <option value={group.value}>{s().t(group.label)}</option>}</For></select>
      </label>
    </>}</Show>
  </Sheet>;
}
