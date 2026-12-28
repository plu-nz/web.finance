import { For, Show, createMemo, createSignal } from 'solid-js';
import { Badge, Button, Card, Meter, Sheet } from '@plunz/storybook';
import { spentText } from '../insights-format';
import { Spent } from './Amount';
import type { FinanceStore } from '../finance-store';
import { budgetReport, parseLimit, type BudgetLine, type BudgetStatus } from '../budgets';
import { BudgetCreateDialog } from './BudgetCreateDialog';
import { CategoryOptions } from './ClassifyFields';

const labels = { ok: 'budgetOk', near: 'budgetNear', over: 'budgetOver' } as const satisfies Record<BudgetStatus, string>;
const tones = { ok: 'success', near: 'warning', over: 'danger' } as const satisfies Record<BudgetStatus, 'success' | 'warning' | 'danger'>;

/** Monthly limits per category with progress for the current calendar month, and the sheet that edits them. */
export function BudgetsCard(props: { store: FinanceStore }) {
  const s = () => props.store;
  const report = createMemo(() => budgetReport(s().transactions(), s().budgets(), new Date(), s().catalog().summary));
  const [open, setOpen] = createSignal(false);
  const [existing, setExisting] = createSignal(false);
  const [category, setCategory] = createSignal('');
  const [limit, setLimit] = createSignal('');
  const [error, setError] = createSignal('');
  let opener: HTMLElement | null = null;

  function edit(target: string, current: number | null, from: HTMLElement | null) {
    opener = from; s().dismissNotice();
    setCategory(target); setLimit(current ? String(current) : ''); setExisting(current !== null); setError(''); setOpen(true);
  }
  function close() {
    setOpen(false);
    const back = opener;
    if (back) requestAnimationFrame(() => back.focus());
  }
  async function save() {
    const amount = parseLimit(limit());
    if (!category().trim() || amount <= 0) { setError(s().t('budgetInvalid')); return; }
    setError('');
    if (await s().saveBudgetLimit(category(), amount)) close();
  }
  async function remove() {
    if (await s().saveBudgetLimit(category(), null)) close();
  }
  const left = (item: BudgetLine) => item.limit - item.spent;
  const row = (item: BudgetLine) => <>
    <span class="budget-head"><strong>{item.category || s().t('budgetTotal')}</strong><Badge tone={tones[item.status]}>{s().t(labels[item.status])}</Badge></span>
    <Meter label={`${item.category || s().t('budgetTotal')}: ${s().t(labels[item.status])}`} value={Math.max(0, item.spent)} max={item.limit} tone={tones[item.status]}
      valueText={`${spentText(item.spent, s().number, s().t('flowRefunds'))} ${s().t('budgetOf')} ${s().number(item.limit)}`} />
    <span class="budget-figures">
      <span><Spent store={props.store} value={item.spent} /> {s().t('budgetOf')} {s().number(item.limit)}</span>
      <span class={left(item) < 0 ? 'negative' : ''}>{left(item) < 0 ? `${s().t('budgetOverBy')} ${s().number(-left(item))}` : `${s().t('budgetLeft')} ${s().number(left(item))}`}</span>
    </span>
    <span class={`budget-projection ${item.projected > item.limit ? 'negative' : ''}`}>{s().t('budgetProjected')} <Spent store={props.store} value={item.projected} /></span>
  </>;

  return <Card class="planning-card budgets-card" id="budgets">
    <div class="section-title">
      <div><p class="eyebrow">{s().t('budgetDay')} {report().day}/{report().days}</p><h2>{s().t('budgets')}</h2></div>
      <Button size="sm" class="plan-action" onClick={(event) => edit('', null, event.currentTarget)}>{s().t('budgetAdd')}</Button>
    </div>
    <Show when={report().lines.length} fallback={<p class="plan-empty">{s().t('budgetEmpty')}</p>}>
      <p class="plan-hint">{s().t('budgetsHint')}</p>
      <ul class="budget-list">
        <For each={report().lines}>{(item) => <li>
          <button type="button" class={`budget-row budget-${item.status}`} aria-haspopup="dialog" aria-label={`${s().t('budgetEdit')}: ${item.category}`} onClick={(event) => edit(item.category, item.limit, event.currentTarget)}>{row(item)}</button>
        </li>}</For>
        <Show when={report().total}>{(total) => <li class="budget-total budget-row" aria-label={s().t('budgetTotal')}>{row(total())}</li>}</Show>
      </ul>
      <Show when={report().unbudgeted > 0}><p class="plan-hint">{s().t('budgetUnbudgeted')}: {s().number(report().unbudgeted)}</p></Show>
    </Show>

    <Sheet open={open()} title={existing() ? s().t('budgetEdit') : s().t('budgetAdd')} closeLabel={s().t('closeSheet')} onClose={close}
      footer={<>
        <Show when={existing()}><Button variant="ghost" class="sheet-secondary" disabled={s().budgetSaving()} onClick={() => void remove()}>{s().t('budgetRemove')}</Button></Show>
        <Button class="sheet-primary" disabled={s().budgetSaving()} onClick={() => void save()}>{s().budgetSaving() ? s().t('saving') : s().t('budgetSave')}</Button>
      </>}>
      <Show when={error()}><p class="sheet-error" role="alert">{error()}</p></Show>
      <label class="sheet-field"><span>{s().t('budgetCategory')}</span>
        <select class="table-input" disabled={existing()} value={category()} onChange={(event) => setCategory(event.currentTarget.value)}><CategoryOptions store={props.store} current={category()} placeholder={s().t('chooseCategory')} /></select>
      </label>
      <label class="sheet-field"><span>{s().t('budgetLimit')}</span>
        <input class="table-input" type="text" inputmode="decimal" autocomplete="off" value={limit()} onInput={(event) => setLimit(event.currentTarget.value)} />
      </label>
    </Sheet>
    <BudgetCreateDialog store={props.store} />
  </Card>;
}
