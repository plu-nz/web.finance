import { For, Show, createSignal } from 'solid-js';
import { Button, Sheet } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { BankName } from './BankName';

/** The global bank filter: a button showing the selection (all banks, one bank in its color, or a count) that opens a sheet with one checkbox per bank. */
export function BankPicker(props: { store: FinanceStore; compact?: boolean }) {
  const s = () => props.store;
  const [open, setOpen] = createSignal(false);
  const selected = () => s().filters().accounts;
  const summary = () => selected().length === 0 ? s().t('allAccounts') : selected().length === 1 ? selected()[0] : `${selected().length} ${s().t('banks').toLowerCase()}`;
  const color = () => selected().length === 1 ? s().colors().get(selected()[0]) : undefined;
  return <div class={`bank-picker ${props.compact ? 'is-compact' : ''}`}>
    <Show when={!props.compact}><span class='bank-picker-label'>{s().t('account')}</span></Show>
    <button type='button' class='bank-picker-button' aria-haspopup='dialog' aria-label={`${s().t('bankPickerLabel')}: ${summary()}`} onClick={() => setOpen(true)}>
      <span class='bank-picker-text' style={color() ? { color: color() } : undefined}>{summary()}</span><span aria-hidden='true' class='bank-picker-caret'>▾</span>
    </button>
    <Sheet open={open()} title={s().t('banks')} closeLabel={s().t('closeSheet')} onClose={() => setOpen(false)}
      footer={<>
        <Button variant='ghost' class='sheet-secondary' disabled={selected().length === 0} onClick={() => s().setAccounts([])}>{s().t('allAccounts')}</Button>
        <Button class='sheet-primary' onClick={() => setOpen(false)}>{s().t('showResults')} ({s().count(s().filtered().length)})</Button>
      </>}>
      <ul class='bank-options'>
        <For each={s().accounts()}>{(account) => <li><label class='bank-option'><input type='checkbox' checked={selected().includes(account)} onChange={() => s().toggleAccount(account)} /><BankName name={account} color={s().colors().get(account)} /></label></li>}</For>
      </ul>
    </Sheet>
  </div>;
}
