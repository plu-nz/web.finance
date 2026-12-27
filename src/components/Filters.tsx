import { For, Show, createSignal } from 'solid-js';
import { Button, SelectField, Sheet, TextField } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { activeFilterCount } from '../transactions';
import type { Nature } from '../nature';

const natures: Nature[] = ['income', 'fixed', 'variable', 'undefined'];

function CategorySelect(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <SelectField label={s().t('category')} value={s().filters().category} onChange={(event) => s().setFilter('category', event.currentTarget.value)}><option value="">{s().t('allCategories')}</option><For each={s().categories()}>{(category) => <option value={category}>{category}</option>}</For></SelectField>;
}
function NatureSelect(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <SelectField label={s().t('nature')} value={s().filters().nature} onChange={(event) => s().setFilter('nature', event.currentTarget.value)}><option value="">{s().t('allNatures')}</option><For each={natures}>{(nature) => <option value={nature}>{s().natureLabel(nature)}</option>}</For></SelectField>;
}
/** The From and To date inputs of the period filter. Editing one makes the range custom. */
export function DateRange(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <>
    <TextField label={s().t('dateFrom')} type="date" value={s().filters().from} onInput={(event) => s().setRange('from', event.currentTarget.value)} />
    <TextField label={s().t('dateTo')} type="date" value={s().filters().to} onInput={(event) => s().setRange('to', event.currentTarget.value)} />
  </>;
}

/** Desktop: search, category and nature inline; period and bank live in the period panel. */
export function Filters(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <div class="filters">
    <TextField label={s().t('search')} value={s().filters().query} onInput={(event) => s().setFilter('query', event.currentTarget.value)} type="search" />
    <CategorySelect store={props.store} />
    <NatureSelect store={props.store} />
  </div>;
}

/** Phone: search stays visible; the other filters sit behind a button, and active ones show as removable chips. */
export function FilterBar(props: { store: FinanceStore }) {
  const s = () => props.store;
  const [open, setOpen] = createSignal(false);
  const chips = () => [
    ...(s().filters().preset === '' && (s().filters().from || s().filters().to) ? [{ key: 'period' as const, label: s().periodText() }] : []),
    ...(s().filters().category ? [{ key: 'category' as const, label: s().filters().category }] : []),
    ...(s().filters().nature ? [{ key: 'nature' as const, label: s().natureLabel(s().filters().nature as Nature) }] : []),
    ...s().filters().accounts.map((account) => ({ key: 'account' as const, label: account })),
  ];
  return <>
    <div class="filter-bar">
      <TextField label={s().t('search')} value={s().filters().query} onInput={(event) => s().setFilter('query', event.currentTarget.value)} type="search" />
      <Button variant="outline" class="filters-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>{s().t('filters')}{activeFilterCount(s().filters()) ? ` (${activeFilterCount(s().filters())})` : ''}</Button>
    </div>
    <Show when={chips().length}>
      <ul class="chips" aria-label={s().t('filters')}>
        <For each={chips()}>{(chip) => <li><button type="button" class="chip" aria-label={`${s().t('removeFilter')}: ${chip.label}`} onClick={() => chip.key === 'period' ? s().setPreset('all') : (chip.key === 'account' ? s().toggleAccount(chip.label) : s().setFilter(chip.key, ''))}><span style={chip.key === 'account' && s().colors().get(chip.label) ? { color: s().colors().get(chip.label) } : undefined}>{chip.label}</span><span aria-hidden="true">×</span></button></li>}</For>
      </ul>
    </Show>
    <Sheet open={open()} title={s().t('filters')} closeLabel={s().t('closeSheet')} onClose={() => setOpen(false)}
      footer={<>
        <Button variant="ghost" class="sheet-secondary" disabled={!activeFilterCount(s().filters())} onClick={s().clearFilters}>{s().t('clearFilters')}</Button>
        <Button class="sheet-primary" onClick={() => setOpen(false)}>{s().t('showResults')} ({s().count(s().filtered().length)})</Button>
      </>}>
      <div class="sheet-dates"><DateRange store={props.store} /></div>
      <CategorySelect store={props.store} />
      <NatureSelect store={props.store} />
    </Sheet>
  </>;
}
