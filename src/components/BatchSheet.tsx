import { For, Show, createSignal } from 'solid-js';
import { Button, Sheet } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { groupForCategory } from '../edits';
import type { SpendingNature } from '../nature';
import { NatureOptions, GroupOptions } from './ClassifyFields';

/** One category, group and nature for every selected transaction, written as N rows to `ajustes` in a single request. */
export function BatchSheet(props: { store: FinanceStore; open: boolean; onClose: () => void }) {
  const s = () => props.store;
  const [category, setCategory] = createSignal('');
  const [group, setGroup] = createSignal('');
  const [withRule, setWithRule] = createSignal(false);
  const [nature, setNature] = createSignal<'keep' | '' | SpendingNature>('keep');
  const groupValue = () => group() || s().selectedRows()[0]?.group || 'Gasto';
  const error = () => s().noticeKind() === 'error' ? s().notice() : '';
  const busy = () => s().savingId() === 'batch';
  function close() { setCategory(''); setGroup(''); setWithRule(false); setNature('keep'); props.onClose(); }
  function chooseCategory(name: string) {
    setCategory(name);
    setGroup(groupForCategory(s().catalog(), name, (s().selectedRows()[0]?.amount ?? 0) > 0 && !s().selectedRows()[0]?.refund));
  }
  const edit = () => { const chosen = nature(); return { category: category(), group: groupValue(), nature: chosen === 'keep' ? undefined : chosen }; };
  return <Sheet open={props.open && s().selected().size > 0} title={s().t('batchTitle')} closeLabel={s().t('closeSheet')} onClose={close}
    footer={<Button class="sheet-primary" disabled={busy()} onClick={() => void s().saveBatch(edit(), withRule()).then((saved) => { if (saved) close(); })}>{busy() ? s().t('saving') : `${s().t('save')} (${s().count(s().selected().size)})`}</Button>}>
    <p class="edit-summary">{s().count(s().selected().size)} {s().t('selectedCount')}</p>
    <Show when={error()}><p class="sheet-error" role="alert">{error()}</p></Show>
    <label class="sheet-field"><span>{s().t('category')}</span>
      <select class="table-input" value={category()} onChange={(event) => chooseCategory(event.currentTarget.value)}>
        <option value="" selected={category() === ''}>{s().t('keepCategory')}</option>
        <For each={s().categorySuggestions()}>{(name) => <option value={name} selected={name === category()}>{name}</option>}</For>
      </select>
    </label>
    <Show when={category()}><label class="sheet-field"><span>{s().t('group')}</span>
      <select class="table-input" value={groupValue()} onChange={(event) => setGroup(event.currentTarget.value)}><GroupOptions store={props.store} current={groupValue()} /></select>
    </label></Show>
    <label class="sheet-field"><span>{s().t('nature')}</span>
      <select class="table-input" value={nature()} onChange={(event) => setNature(event.currentTarget.value as 'keep' | '' | SpendingNature)}>
        <option value="keep" selected={nature() === 'keep'}>{s().t('keepNature')}</option>
        <NatureOptions store={props.store} current={nature()} automatic={s().t('natureAuto')} />
      </select>
    </label>
    <p class="rule-note">{s().t('natureBatchHint')}</p>
    <Show when={category() && s().batchRule()}>{(_) => <label class="check-label rule-option"><input type="checkbox" checked={withRule()} onChange={(event) => setWithRule(event.currentTarget.checked)} /><span>{s().t('batchRule')}<small>{s().batchRule()?.value}</small></span></label>}</Show>
  </Sheet>;
}
