import { createSignal } from 'solid-js';
import type { FinanceStore } from '../finance-store';

/** Which transaction the edit sheet shows. Closing it returns focus to the element with that `data-tx-id`. */
export function createEditOpener(store: () => FinanceStore) {
  const [editing, setEditing] = createSignal('');
  let opener = '';
  function edit(id: string) { opener = id; store().dismissNotice(); setEditing(id); }
  function closeEdit() {
    setEditing('');
    const id = opener;
    // A saved row is rebuilt, so look it up again to give focus back to what opened the sheet.
    if (id) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-tx-id="${CSS.escape(id)}"]`)?.focus());
  }
  return { editing, edit, closeEdit };
}
