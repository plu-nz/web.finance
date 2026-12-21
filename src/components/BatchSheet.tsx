import { For, Show, createSignal } from 'solid-js';
import { Button, Sheet } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';

/** One category and group for every selected transaction, written as N rows to `ajustes` in a single request. */
export function BatchSheet(props: { store: FinanceStore; open: boolean; onClose: () => void }) {
  const s = () => props.store;
  const [category, setCategory] = createSignal('');
  const [group, setGroup] = createSignal('');
  const [withRule, setWithRule] = createSignal(false);
  const groupValue = () => group() || s().selectedRows()[0]?.group || 'Gasto';
  const error = () => s().noticeKind() === 'error' ? s().notice() : '';
  const busy = () => s().savingId() === 'batch';
  function close() { setCategory(''); setGroup(''); setWithRule(false); props.onClose(); }
  return <Sheet open={props.open && s().selected().size > 0} title={s().t('batchTitle')} closeLabel={s().t('closeSheet')} onClose={close}
    footer={<Button class="sheet-primary" disabled={busy()} onClick={() => void s().saveBatch(category(), groupValue(), withRule()).then((saved) => { if (saved) close(); })}>{busy() ? s().t('saving') : `${s().t('save')} (${s().count(s().selected().size)})`}</Button>}>
    <p class="edit-summary">{s().count(s().selected().size)} {s().t('selectedCount')}</p>
    <Show when={error()}><p class="sheet-error" role="alert">{error()}</p></Show>
    <label class="sheet-field"><span>{s().t('category')}</span>
      <input class="table-input" list="batch-category-options" autocomplete="off" value={category()} onInput={(event) => setCategory(event.currentTarget.value)} />
      <datalist id="batch-category-options"><For each={s().categorySuggestions()}>{(name) => <option value={name} />}</For></datalist>
    </label>
    <label class="sheet-field"><span>{s().t('group')}</span>
      <select class="table-input" value={groupValue()} onChange={(event) => setGroup(event.currentTarget.value)}><For each={s().groupOptions(groupValue())}>{(item) => <option value={item.value}>{item.label ? s().t(item.label) : item.value}</option>}</For></select>
    </label>
    <Show when={s().batchRule()}>{(rule) => <label class="check-label rule-option"><input type="checkbox" checked={withRule()} onChange={(event) => setWithRule(event.currentTarget.checked)} /><span>{s().t('batchRule')}<small>{rule().value}</small></span></label>}</Show>
  </Sheet>;
}
