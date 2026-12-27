import { For, Show } from 'solid-js';
import type { FinanceStore } from '../finance-store';
import { categoryOptions } from '../edits';

/** `<option>`s of every category dropdown: the workbook catalog in `ordem`, keeping a current value it does not list. */
export function CategoryOptions(props: { store: FinanceStore; current: string; placeholder: string }) {
  return <>
    <Show when={!props.current}><option value="" selected>{props.placeholder}</option></Show>
    <For each={categoryOptions(props.store.categorySuggestions(), props.current)}>{(name) => <option value={name} selected={name === props.current}>{name}</option>}</For>
  </>;
}

/** `<option>`s of a spending nature: automatic, fixed or variable. */
export function NatureOptions(props: { store: FinanceStore; current: string; automatic: string }) {
  return <>
    <option value="" selected={props.current === ''}>{props.automatic}</option>
    <option value="fixed" selected={props.current === 'fixed'}>{props.store.t('natureFixed')}</option>
    <option value="variable" selected={props.current === 'variable'}>{props.store.t('natureVariable')}</option>
  </>;
}

/** `<option>`s of a group dropdown. `selected` keeps the choice when the list is rebuilt after a programmatic change. */
export function GroupOptions(props: { store: FinanceStore; current: string }) {
  return <For each={props.store.groupOptions(props.current)}>{(group) => <option value={group.value} selected={group.value === props.current}>{group.label ? props.store.t(group.label) : group.value}</option>}</For>;
}
