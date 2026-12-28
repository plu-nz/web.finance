import { createSignal } from 'solid-js';
import type { FinanceStore } from '../finance-store';

/**
 * Which transaction the edit sheet shows; a transfer is opened by its outflow. Closing returns focus to the line
 * holding the saved transaction, or else to the opener. Lines carry `data-tx-id`, and a transfer also `data-tx-in`.
 */
export function createEditOpener(store: () => FinanceStore) {
  const [editing, setEditing] = createSignal('');
  let opener = '';
  const line = (id: string) => document.querySelector<HTMLElement>(`[data-tx-id="${CSS.escape(id)}"], [data-tx-in="${CSS.escape(id)}"]`);
  function edit(id: string) { opener = id; store().dismissNotice(); setEditing(id); }
  function closeEdit(saved?: string) {
    setEditing('');
    const id = opener;
    // A saved row is rebuilt, so look it up again to give focus back to what opened the sheet.
    if (id) requestAnimationFrame(() => ((saved && line(saved)) || line(id))?.focus());
  }
  return { editing, edit, closeEdit };
}
