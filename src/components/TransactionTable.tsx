import { For, Show } from 'solid-js';
import { Button } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { BankName } from './BankName';
import { LoadMore } from './LoadMore';

/** Desktop layout: an editable table. */
export function TransactionTable(props: { store: FinanceStore }) {
  const s = () => props.store;
  const t = (key: Parameters<FinanceStore['t']>[0]) => s().t(key);
  return <>
  <div class="table-scroll">
    <table>
      <thead><tr><th>{t('description')}</th><th>{t('date')}</th><th>{t('account')}</th><th>{t('amount')}</th><th>{t('category')}</th><th>{t('group')}</th><th><span class="visually-hidden">{t('save')}</span></th></tr></thead>
      <tbody>
        <Show when={s().filtered().length} fallback={<tr><td colspan="7" class="empty-row">{s().connected() ? t('noRows') : t('noConnection')}</td></tr>}>
          <For each={s().page().shown}>{(row) => {
            const draft = () => s().draftFor(row);
            return <tr>
              <td class="description-cell"><strong>{row.description || '—'}</strong><small>{row.id.slice(0, 10)}</small></td>
              <td class="date-cell">{s().date(row.date)}</td><td class="bank-cell"><BankName name={row.account} color={row.color} /><Show when={row.accountLabel}><small>{row.accountLabel}</small></Show></td>
              <td class={`amount-cell ${row.amount >= 0 ? 'positive' : 'negative'}`}>{row.amount >= 0 ? '+' : '−'} {s().number(Math.abs(row.amount))}</td>
              <td><input class="table-input" aria-label={`${t('category')}: ${row.description}`} value={draft().category} onInput={(event) => s().changeDraft(row, 'category', event.currentTarget.value)} /></td>
              <td><select class="table-input group-select" aria-label={`${t('group')}: ${row.description}`} value={draft().group} onChange={(event) => s().changeDraft(row, 'group', event.currentTarget.value)}><For each={s().groupOptions(draft().group)}>{(group) => <option value={group.value}>{group.label ? t(group.label) : group.value}</option>}</For></select></td>
              <td><Button size="sm" variant="ghost" disabled={s().savingId() === row.id} onClick={() => void s().save(row)}>{s().savingId() === row.id ? t('saving') : t('save')}</Button></td>
            </tr>;
          }}</For>
        </Show>
      </tbody>
    </table>
  </div>
  <LoadMore store={props.store} />
  </>;
}
