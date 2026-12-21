import { For, Show, createSignal } from 'solid-js';
import type { FinanceStore } from '../finance-store';
import { groupByDay } from '../transactions';
import { EditSheet } from './EditSheet';
import { BankName } from './BankName';
import { LoadMore } from './LoadMore';

/** Phone layout: compact rows grouped by day. Tapping a row opens the edit sheet. */
export function TransactionList(props: { store: FinanceStore }) {
  const s = () => props.store;
  const [editing, setEditing] = createSignal('');
  let opener = '';
  function edit(id: string) { opener = id; s().dismissNotice(); setEditing(id); }
  function closeEdit() {
    setEditing('');
    const id = opener;
    // A saved row is rebuilt, so look it up again to give focus back to the row that opened the sheet.
    if (id) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-tx-id="${CSS.escape(id)}"]`)?.focus());
  }
  return <Show when={s().filtered().length} fallback={<p class="empty-row">{s().connected() ? s().t('noRows') : s().t('noConnection')}</p>}>
    <For each={groupByDay(s().page().shown)}>{(day) => <section class="tx-day" aria-label={s().date(day.date)}>
      <h3>{s().day(day.date)}</h3>
      <ul class="tx-list">
        <For each={day.rows}>{(row) => <li>
          <button type="button" class="tx-row" data-tx-id={row.id} aria-haspopup="dialog" onClick={() => edit(row.id)}>
            <strong class="tx-row-title">{row.description || '—'}</strong>
            <span class={`tx-row-amount amount-cell ${row.amount >= 0 ? 'positive' : 'negative'}`}>{row.amount >= 0 ? '+' : '−'} {s().number(Math.abs(row.amount))}</span>
            <span class="tx-row-meta"><BankName name={row.account} color={row.color} />{row.accountLabel ? ` · ${row.accountLabel}` : ''} · {s().drafts()[row.id]?.category ?? row.category}</span>
            <Show when={s().drafts()[row.id]}><span class="tx-row-pending"><i aria-hidden="true" />{s().t('pending')}</span></Show>
          </button>
        </li>}</For>
      </ul>
    </section>}</For>
    <LoadMore store={props.store} />
    <EditSheet store={props.store} id={editing()} onClose={closeEdit} />
  </Show>;
}
