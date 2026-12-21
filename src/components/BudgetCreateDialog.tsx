import { createEffect } from 'solid-js';
import { Button } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';

/** Asks before Finance creates the `orcamentos` tab. Resolves through `store.answerBudgetCreate`. */
export function BudgetCreateDialog(props: { store: FinanceStore }) {
  const s = () => props.store;
  let dialog!: HTMLDialogElement;
  createEffect(() => s().budgetCreateOpen(), (open) => {
    if (open && !dialog.open) { dialog.returnValue = ''; dialog.showModal(); }
    else if (!open && dialog.open) dialog.close();
  });
  return <dialog class="confirm-dialog" ref={(element) => { dialog = element; }} aria-labelledby="budget-create-title" aria-describedby="budget-create-body" onClose={() => s().answerBudgetCreate(dialog.returnValue === 'yes')}>
    <h2 id="budget-create-title">{s().t('budgetCreateTitle')}</h2>
    <p id="budget-create-body">{s().t('budgetCreateBody')}</p>
    <div class="confirm-actions">
      <Button variant="ghost" onClick={() => dialog.close('no')}>{s().t('createCancel')}</Button>
      <Button onClick={() => dialog.close('yes')}>{s().t('createConfirm')}</Button>
    </div>
  </dialog>;
}
