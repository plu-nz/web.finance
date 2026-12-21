import { Show, createSignal } from 'solid-js';
import { Button } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { BatchSheet } from './BatchSheet';

/** Quick filter for rows still to review, plus the selection mode (batch classify) and the CSV export of the filtered rows. */
export function ClassifyTools(props: { store: FinanceStore }) {
  const s = () => props.store;
  const [open, setOpen] = createSignal(false);
  return <div class="classify-tools">
    <div class="classify-row">
      <Show when={s().reviewCount() > 0 || s().reviewOnly()}>
        <button type="button" class="chip review-chip" aria-pressed={s().reviewOnly() ? 'true' : 'false'} onClick={() => s().setReviewOnly(!s().reviewOnly())}>{s().t('toReview')} ({s().count(s().reviewCount())})</button>
      </Show>
      <Button size="sm" variant="outline" aria-pressed={s().selecting() ? 'true' : 'false'} disabled={!s().visibleRows().length && !s().selecting()} onClick={() => s().startSelecting(!s().selecting())}>{s().selecting() ? s().t('selectDone') : s().t('select')}</Button>
      <Button size="sm" variant="ghost" disabled={!s().visibleRows().length} onClick={s().exportCsv}>{s().t('exportCsv')}</Button>
    </div>
    <Show when={s().selecting()}>
      <div class="classify-row select-bar">
        <label class="check-label"><input type="checkbox" checked={s().page().shown.length > 0 && s().page().shown.every((row) => s().selected().has(row.id))} onChange={s().selectAllShown} />{s().t('selectAll')}</label>
        <span class="select-count" role="status">{s().count(s().selected().size)} {s().t('selectedCount')}</span>
        <Button size="sm" disabled={!s().selected().size} aria-haspopup="dialog" onClick={() => setOpen(true)}>{s().t('classifySelected')}</Button>
      </div>
    </Show>
    <BatchSheet store={props.store} open={open()} onClose={() => setOpen(false)} />
  </div>;
}
