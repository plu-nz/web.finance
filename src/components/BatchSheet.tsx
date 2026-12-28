import { For, Show, createSignal } from 'solid-js';
import { Button, Sheet } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { groupForCategory } from '../edits';
import { GroupOptions } from './ClassifyFields';
import { isNeutralGroup } from '../transfers';

/** One category and group for every selected transaction, written as N rows to `ajustes` in a single request. */
export function BatchSheet(props: { store: FinanceStore; open: boolean; onClose: () => void }) {
  const s = () => props.store;
  const [category, setCategory] = createSignal('');
  const [group, setGroup] = createSignal('');
  const [withRule, setWithRule] = createSignal(false);
  // A selected transfer pair takes neutral choices only: spending or income on both sides would count the money twice.
  const neutral = () => s().selectedPairs() > 0;
  const allowed = (value: string) => !neutral() || isNeutralGroup(value);
  const groupValue = () => {
    const value = group() || s().selectedRows()[0]?.group || 'Gasto';
    return allowed(value) ? value : 'Entre contas';
  };
  const error = () => s().noticeKind() === 'error' ? s().notice() : '';
  const busy = () => s().savingId() === 'batch';
  function close() { setCategory(''); setGroup(''); setWithRule(false); props.onClose(); }
  function chooseCategory(name: string) {
    setCategory(name);
    const mapped = groupForCategory(s().catalog(), name, (s().selectedRows()[0]?.amount ?? 0) > 0 && !s().selectedRows()[0]?.refund);
    setGroup(allowed(mapped) ? mapped : '');
  }
  return <Sheet open={props.open && s().selected().size > 0} title={s().t('batchTitle')} closeLabel={s().t('closeSheet')} onClose={close}
    footer={<Button class="sheet-primary" disabled={busy()} onClick={() => void s().saveBatch(category(), groupValue(), withRule()).then((saved) => { if (saved) close(); })}>{busy() ? s().t('saving') : `${s().t('save')} (${s().count(s().selectedLines())})`}</Button>}>
    <p class="edit-summary">{s().count(s().selectedLines())} {s().t('selectedCount')}</p>
    <Show when={neutral()}><p class="rule-note">{s().t('batchTransferHint')}</p></Show>
    <Show when={error()}><p class="sheet-error" role="alert">{error()}</p></Show>
    <label class="sheet-field"><span>{s().t('category')}</span>
      <select class="table-input" value={category()} onChange={(event) => chooseCategory(event.currentTarget.value)}>
        <option value="" selected={category() === ''}>{s().t('chooseCategory')}</option>
        <For each={neutral() ? s().neutralSuggestions() : s().categorySuggestions()}>{(name) => <option value={name} selected={name === category()}>{name}</option>}</For>
      </select>
    </label>
    <label class="sheet-field"><span>{s().t('group')}</span>
      <select class="table-input" value={groupValue()} onChange={(event) => setGroup(event.currentTarget.value)}><GroupOptions store={props.store} current={groupValue()} neutral={neutral()} /></select>
    </label>
    <Show when={s().batchRule()}>{(rule) => <label class="check-label rule-option"><input type="checkbox" checked={withRule()} onChange={(event) => setWithRule(event.currentTarget.checked)} /><span>{s().t('batchRule')}<small>{rule().value}</small></span></label>}</Show>
  </Sheet>;
}
