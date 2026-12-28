import { For, Show } from 'solid-js';
import type { FinanceStore } from '../finance-store';
import { categoryOptions } from '../edits';

/** `<option>`s of every category dropdown: the workbook catalog in `ordem`, keeping a current value it does not list. `neutral` narrows it for transfer pairs. */
export function CategoryOptions(props: { store: FinanceStore; current: string; placeholder: string; neutral?: boolean }) {
  return <>
    <Show when={!props.current}><option value="" selected>{props.placeholder}</option></Show>
    <For each={categoryOptions(props.neutral ? props.store.neutralSuggestions() : props.store.categorySuggestions(), props.current)}>{(name) => <option value={name} selected={name === props.current}>{name}</option>}</For>
  </>;
}

/** `<option>`s of a group dropdown. `selected` keeps the choice when the list is rebuilt after a programmatic change. */
export function GroupOptions(props: { store: FinanceStore; current: string; neutral?: boolean }) {
  return <For each={props.neutral ? props.store.neutralGroupOptions(props.current) : props.store.groupOptions(props.current)}>{(group) => <option value={group.value} selected={group.value === props.current}>{group.label ? props.store.t(group.label) : group.value}</option>}</For>;
}
