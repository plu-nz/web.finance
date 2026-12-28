import { For, Show, createSignal } from 'solid-js';
import { Button } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { BankName } from './BankName';
import { ruleChoices } from '../rules';
import { suggestFor } from '../review';
import { LoadMore } from './LoadMore';
import { CategoryOptions, GroupOptions } from './ClassifyFields';
import { EditSheet } from './EditSheet';
import { createEditOpener } from './edit-opener';

/** Desktop layout: an editable table. A transaction name opens the edit sheet with its details. */
export function TransactionTable(props: { store: FinanceStore }) {
  const s = () => props.store;
  const t = (key: Parameters<FinanceStore['t']>[0]) => s().t(key);
  const { editing, edit, closeEdit } = createEditOpener(s);
  return <>
  <div class="table-scroll">
    <table>
      <thead><tr><Show when={s().selecting()}><th class="select-cell"><input type="checkbox" aria-label={t('selectAll')} checked={s().page().shown.length > 0 && s().page().shown.every((row) => s().selected().has(row.id))} onChange={s().selectAllShown} /></th></Show><th>{t('description')}</th><th>{t('date')}</th><th>{t('account')}</th><th>{t('amount')}</th><th>{t('category')}</th><th>{t('group')}</th><th><span class="visually-hidden">{t('save')}</span></th></tr></thead>
      <tbody>
        <Show when={s().visibleRows().length} fallback={<tr><td colspan="8" class="empty-row">{s().connected() ? t('noRows') : t('noConnection')}</td></tr>}>
          <For each={s().page().shown}>{(row) => {
            const draft = () => s().draftFor(row);
            const [makeRule, setMakeRule] = createSignal(false);
            const choice = () => s().rulesEnabled() ? ruleChoices(row)[0] : undefined;
            const hint = () => suggestFor(s().transactions(), row);
            return <tr>
              <Show when={s().selecting()}><td class="select-cell"><input type="checkbox" aria-label={`${t('selectRow')}: ${row.description}`} checked={s().selected().has(row.id)} onChange={() => s().toggleSelected(row.id)} /></td></Show>
              <td class="description-cell"><button type="button" class="tx-name" data-tx-id={row.id} aria-haspopup="dialog" aria-label={row.description ? undefined : `${t('transactionDetails')}: ${s().date(row.date)}, ${row.amount >= 0 ? '+' : '−'} ${s().number(Math.abs(row.amount))}`} onClick={() => edit(row.id)}>{row.description || '—'}</button><small>{row.id.slice(0, 10)}</small></td>
              <td class="date-cell">{s().date(row.date)}</td><td class="bank-cell"><BankName name={row.account} color={row.color} /><Show when={row.accountLabel}><small>{row.accountLabel}</small></Show></td>
              <td class={`amount-cell ${row.amount >= 0 ? 'positive' : 'negative'}`}>{row.amount >= 0 ? '+' : '−'} {s().number(Math.abs(row.amount))}</td>
              <td title={s().sourceText(row)}><select class="table-input category-select" aria-label={`${t('category')}: ${row.description}`} value={draft().category} onChange={(event) => s().changeDraft(row, 'category', event.currentTarget.value)}><CategoryOptions store={props.store} current={draft().category} placeholder={t('chooseCategory')} /></select>
                <small class={row.review ? 'why-cell is-review' : 'why-cell'}>{s().sourceText(row)}</small>
                <Show when={hint()}>{(suggestion) => <button type="button" class="link-button" onClick={() => { s().changeDraft(row, 'category', suggestion().category); if (suggestion().group) s().changeDraft(row, 'group', suggestion().group); }}>{t('suggestion')}: {suggestion().category}</button>}</Show></td>
              <td><select class="table-input group-select" aria-label={`${t('group')}: ${row.description}`} value={draft().group} onChange={(event) => s().changeDraft(row, 'group', event.currentTarget.value)}><GroupOptions store={props.store} current={draft().group} /></select></td>
              <td><Button size="sm" variant="ghost" disabled={s().savingId() === row.id} onClick={() => void s().save(row, { rule: makeRule() ? choice() : undefined })}>{s().savingId() === row.id ? t('saving') : t('save')}</Button>
                <Show when={choice()}><label class="check-label rule-toggle" title={`${t('makeRuleHint')}: ${choice()!.value}`}><input type="checkbox" checked={makeRule()} onChange={(event) => setMakeRule(event.currentTarget.checked)} aria-label={`${t('applyFuture')}: ${row.description}`} />{t('makeRule')}</label></Show></td>
            </tr>;
          }}</For>
        </Show>
      </tbody>
    </table>
  </div>
  <LoadMore store={props.store} />
  <EditSheet store={props.store} id={editing()} onClose={closeEdit} />
  </>;
}
