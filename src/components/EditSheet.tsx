import { For, Show, createEffect, createSignal } from 'solid-js';
import { Button, Sheet } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { BankAccount } from './BankName';
import { matchKey, ruleChoices } from '../rules';
import { suggestFor } from '../review';
import { CategoryOptions, GroupOptions } from './ClassifyFields';
import { TransactionDetails } from './TransactionDetails';
import { DirectionAmount } from './Amount';
import { TransferSides, type Side } from './TransferSides';
import { TransferTitle } from './TransferTitle';
import { isBillCategory } from '../cards';
import { pairKey } from '../transfers';
import { transferAmountClass } from './transfer-label';

/**
 * Shows one transaction's details and edits its category and group. A paired transfer shows both sides and one editor
 * for both, or one side alone. Drafts live in the store, so closing keeps them.
 */
export function EditSheet(props: { store: FinanceStore; id: string; onClose: (saved?: string) => void }) {
  const s = () => props.store;
  const pair = () => s().pairOf(props.id);
  // The side of a transfer being edited alone; '' shows the transfer, or the transaction itself.
  const [side, setSide] = createSignal<Side | ''>('');
  const shownId = () => { const current = pair(), alone = side(); return current && alone ? current[alone].id : props.id; };
  const transfer = () => side() ? undefined : pair();
  const titleKey = () => {
    const current = transfer();
    if (!current) return 'transactionDetails';
    return isBillCategory(current.out.category) ? 'billPaymentDetails' : 'transferDetails';
  };
  const row = () => s().transactions().find((item) => item.id === shownId());
  const error = () => s().noticeKind() === 'error' ? s().notice() : '';
  // Optional rule: create it from this correction. The choice resets for each transaction.
  const [makeRule, setMakeRule] = createSignal(false);
  const [ruleField, setRuleField] = createSignal(0);
  const resetRule = () => { setMakeRule(false); setRuleField(0); };
  createEffect(() => props.id, () => { resetRule(); setSide(''); });
  // The clicked button goes away with the view, so focus moves to its counterpart in the next one.
  function showSide(next: Side | '') {
    const previous = side();
    resetRule(); s().dismissNotice(); setSide(next);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(next ? '.plz-sheet[open] [data-plz-initial]' : `.plz-sheet[open] [data-edit-side="${previous}"]`)?.focus());
  }
  const choices = () => { const current = row(); return current && s().rulesEnabled() ? ruleChoices(current) : []; };
  const suggestion = () => { const current = row(); return current ? suggestFor(s().transactions(), current) : null; };
  return <Sheet open={props.id !== '' && row() !== undefined} title={s().t(titleKey())} closeLabel={s().t('closeSheet')} onClose={() => props.onClose()}
    footer={<Show when={transfer()} fallback={<Show when={row()}>{(current) => <>
      <Show when={s().drafts()[current().id]}><Button variant="ghost" class="sheet-secondary" onClick={() => s().discardDraft(current())}>{s().t('discard')}</Button></Show>
      <Button class="sheet-primary" disabled={s().savingId() === current().id} onClick={() => { const id = current().id; void s().save(current(), { rule: makeRule() ? choices()[ruleField()] : undefined }).then((saved) => { if (saved) props.onClose(id); }); }}>{s().savingId() === current().id ? s().t('saving') : s().t('save')}</Button>
    </>}</Show>}>{(current) => <>
      <Show when={s().drafts()[pairKey(current())]}><Button variant="ghost" class="sheet-secondary" onClick={() => s().discardPairDraft(current())}>{s().t('discard')}</Button></Show>
      <Button class="sheet-primary" disabled={s().savingId() === pairKey(current())} onClick={() => { const id = current().out.id; void s().savePair(current()).then((saved) => { if (saved) props.onClose(id); }); }}>{s().savingId() === pairKey(current()) ? s().t('saving') : s().t('save')}</Button>
    </>}</Show>}>
    <Show when={transfer()} fallback={<Show when={row()}>{(current) => <>
      <Show when={pair()}><Button size="sm" variant="ghost" class="transfer-back" onClick={() => showSide('')}><span aria-hidden="true">← </span>{s().t('backToTransfer')}</Button></Show>
      {/* Takes the initial focus, so the sheet opens at the top instead of scrolling to the first field. */}
      <div class="edit-summary" tabindex="-1" data-plz-initial="">
        <strong>{current().description || '—'}</strong>
        <span>{s().date(current().date)} · <BankAccount row={current()} /></span>
        <span class={`amount-cell ${current().amount >= 0 ? 'positive' : 'negative'}`}><DirectionAmount store={props.store} value={current().amount} /></span>
      </div>
      <Show when={s().sourceText(current())}>{(text) => <p class="why-line"><span>{s().t('sourceTitle')}</span>{text()}</p>}</Show>
      <TransactionDetails store={props.store} row={current()} />
      <Show when={error()}><p class="sheet-error" role="alert">{error()}</p></Show>
      <label class="sheet-field"><span>{s().t('category')}</span>
        <select class="table-input" value={s().draftFor(current()).category} onChange={(event) => s().changeDraft(current(), 'category', event.currentTarget.value)}><CategoryOptions store={props.store} current={s().draftFor(current()).category} placeholder={s().t('chooseCategory')} /></select>
      </label>
      <label class="sheet-field"><span>{s().t('group')}</span>
        <select class="table-input" value={s().draftFor(current()).group} onChange={(event) => s().changeDraft(current(), 'group', event.currentTarget.value)}><GroupOptions store={props.store} current={s().draftFor(current()).group} /></select>
      </label>
      <Show when={suggestion()}>{(hint) => <div class="suggestion"><span>{s().t('suggestion')}: <strong>{hint().category}</strong>{hint().group ? ` · ${hint().group}` : ''}</span>
        <Button size="sm" variant="outline" onClick={() => { s().changeDraft(current(), 'category', hint().category); if (hint().group) s().changeDraft(current(), 'group', hint().group); }}>{s().t('useSuggestion')}</Button></div>}</Show>
      <Show when={choices().length}>
        <label class="check-label rule-option"><input type="checkbox" checked={makeRule()} onChange={(event) => setMakeRule(event.currentTarget.checked)} />{s().t('applyFuture')}</label>
        <Show when={makeRule() && choices().length > 1}>
          <div class="rule-match" role="radiogroup" aria-label={s().t('applyFuture')}>
            <For each={choices()}>{(choice, index) => <label class="check-label"><input type="radio" name="rule-field" checked={ruleField() === index()} onChange={() => setRuleField(index())} /><span>{s().t(matchKey(choice.field))}<small>{choice.value}</small></span></label>}</For>
          </div>
        </Show>
        <Show when={makeRule() && choices().length === 1}><p class="rule-note">{s().t(matchKey(choices()[0].field))}: <strong>{choices()[0].value}</strong></p></Show>
      </Show>
    </>}</Show>}>{(current) => <>
      <div class="edit-summary" tabindex="-1" data-plz-initial="">
        <strong><TransferTitle pair={current()} /></strong>
        <span class={`amount-cell ${transferAmountClass(current())}`}>{s().number(Math.abs(current().out.amount))}</span>
      </div>
      <TransferSides store={props.store} pair={current()} onEdit={showSide} />
      <Show when={error()}><p class="sheet-error" role="alert">{error()}</p></Show>
      <label class="sheet-field"><span>{s().t('category')}</span>
        <select class="table-input" value={s().pairDraft(current()).category} onChange={(event) => s().changePairDraft(current(), 'category', event.currentTarget.value)}><CategoryOptions store={props.store} current={s().pairDraft(current()).category} placeholder={s().t('chooseCategory')} neutral /></select>
      </label>
      <label class="sheet-field"><span>{s().t('group')}</span>
        <select class="table-input" value={s().pairDraft(current()).group} onChange={(event) => s().changePairDraft(current(), 'group', event.currentTarget.value)}><GroupOptions store={props.store} current={s().pairDraft(current()).group} neutral /></select>
      </label>
    </>}</Show>
  </Sheet>;
}
