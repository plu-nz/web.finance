import { createEffect } from 'solid-js';
import { Button } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';

/** Asks before Finance creates the `ajustes` tab. Resolves through `store.answerConfirm`. */
export function ConfirmDialog(props: { store: FinanceStore }) {
  const s = () => props.store;
  let dialog!: HTMLDialogElement;
  createEffect(() => s().confirmOpen(), (open) => {
    if (open && !dialog.open) { dialog.returnValue = ''; dialog.showModal(); }
    else if (!open && dialog.open) dialog.close();
  });
  return <dialog class="confirm-dialog" ref={(element) => { dialog = element; }} aria-labelledby="create-title" aria-describedby="create-body" onClose={() => s().answerConfirm(dialog.returnValue === 'yes')}>
    <h2 id="create-title">{s().t('createTitle')}</h2>
    <p id="create-body">{s().t('createBody')}</p>
    <div class="confirm-actions">
      <Button variant="ghost" onClick={() => dialog.close('no')}>{s().t('createCancel')}</Button>
      <Button onClick={() => dialog.close('yes')}>{s().t('createConfirm')}</Button>
    </div>
  </dialog>;
}
