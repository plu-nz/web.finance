import { For, Show, createEffect, createSignal } from 'solid-js';
import { Button, Sheet } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { BankName } from './BankName';
import { matchKey, ruleChoices } from '../rules';
import { suggestFor } from '../review';
import { CategoryOptions, NatureOptions, GroupOptions } from './ClassifyFields';

/** Edits one transaction's category, group and nature. Drafts live in the store, so closing keeps them. */
export function EditSheet(props: { store: FinanceStore; id: string; onClose: () => void }) {
  const s = () => props.store;
  const row = () => s().transactions().find((item) => item.id === props.id);
  const error = () => s().noticeKind() === 'error' ? s().notice() : '';
  // Optional rule: create it from this correction. The choice resets for each transaction.
  const [makeRule, setMakeRule] = createSignal(false);
  const [ruleField, setRuleField] = createSignal(0);
  createEffect(() => props.id, () => { setMakeRule(false); setRuleField(0); });
  const choices = () => { const current = row(); return current && s().rulesEnabled() ? ruleChoices(current) : []; };
  const suggestion = () => { const current = row(); return current ? suggestFor(s().transactions(), current) : null; };
  return <Sheet open={props.id !== '' && row() !== undefined} title={s().t('editTransaction')} closeLabel={s().t('closeSheet')} onClose={props.onClose}
    footer={<Show when={row()}>{(current) => <>
      <Show when={s().drafts()[current().id]}><Button variant="ghost" class="sheet-secondary" onClick={() => s().discardDraft(current())}>{s().t('discard')}</Button></Show>
      <Button class="sheet-primary" disabled={s().savingId() === current().id} onClick={() => void s().save(current(), { rule: makeRule() ? choices()[ruleField()] : undefined }).then((saved) => { if (saved) props.onClose(); })}>{s().savingId() === current().id ? s().t('saving') : s().t('save')}</Button>
    </>}</Show>}>
    <Show when={row()}>{(current) => <>
      <div class="edit-summary">
        <strong>{current().description || '—'}</strong>
        <span>{s().date(current().date)} · <BankName name={current().account} color={current().color} />{current().accountLabel ? ` · ${current().accountLabel}` : ''}</span>
        <span class={`amount-cell ${current().amount >= 0 ? 'positive' : 'negative'}`}>{current().amount >= 0 ? '+' : '−'} {s().number(Math.abs(current().amount))}</span>
      </div>
      <Show when={s().sourceText(current())}>{(text) => <p class="why-line"><span>{s().t('sourceTitle')}</span>{text()}</p>}</Show>
      <Show when={error()}><p class="sheet-error" role="alert">{error()}</p></Show>
      <label class="sheet-field"><span>{s().t('category')}</span>
        <select class="table-input" value={s().draftFor(current()).category} onChange={(event) => s().changeDraft(current(), 'category', event.currentTarget.value)}><CategoryOptions store={props.store} current={s().draftFor(current()).category} placeholder={s().t('chooseCategory')} /></select>
      </label>
      <label class="sheet-field"><span>{s().t('group')}</span>
        <select class="table-input" value={s().draftFor(current()).group} onChange={(event) => s().changeDraft(current(), 'group', event.currentTarget.value)}><GroupOptions store={props.store} current={s().draftFor(current()).group} /></select>
      </label>
      <Show when={s().draftIsSpending(current())}>
        <label class="sheet-field"><span>{s().t('nature')}</span>
          <select class="table-input" value={s().draftNature(current())} onChange={(event) => s().changeDraft(current(), 'nature', event.currentTarget.value)}><NatureOptions store={props.store} current={s().draftNature(current())} automatic={s().automaticText(current())} /></select>
        </label>
        <Show when={s().suggestsFixed(current())}><div class="suggestion"><span>{s().t('suggestFixed')}</span>
          <Button size="sm" variant="outline" onClick={() => s().changeDraft(current(), 'nature', 'fixed')}>{s().t('useSuggestion')}</Button></div></Show>
      </Show>
      <Show when={s().draftIsIncome(current())}><p class="why-line"><span>{s().t('nature')}</span>{s().natureLabel('income')}</p></Show>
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
    </>}</Show>
  </Sheet>;
}
