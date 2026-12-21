import { For, Show, createSignal } from 'solid-js';
import { Button, SelectField, Sheet, TextField } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { activeFilterCount, type Filters as FilterState } from '../transactions';


/** Desktop: every filter inline. */
export function Filters(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <div class="filters">
    <TextField label={s().t('search')} value={s().filters().query} onInput={(event) => s().setFilter('query', event.currentTarget.value)} type="search" />
    <SelectField label={s().t('month')} value={s().filters().month} onChange={(event) => s().setFilter('month', event.currentTarget.value)}><option value="">{s().t('allMonths')}</option><For each={s().months()}>{(month) => <option value={month}>{s().monthName(month)}</option>}</For></SelectField>
    <SelectField label={s().t('category')} value={s().filters().category} onChange={(event) => s().setFilter('category', event.currentTarget.value)}><option value="">{s().t('allCategories')}</option><For each={s().categories()}>{(category) => <option value={category}>{category}</option>}</For></SelectField>
    <SelectField label={s().t('account')} value={s().filters().account} onChange={(event) => s().setFilter('account', event.currentTarget.value)}><option value="">{s().t('allAccounts')}</option><For each={s().accounts()}>{(account) => <option value={account} style={s().colors().get(account) ? { color: s().colors().get(account) } : undefined}>{account}</option>}</For></SelectField>
  </div>;
}

/** Phone: search stays visible; the other filters sit behind a button, and active ones show as removable chips. */
export function FilterBar(props: { store: FinanceStore }) {
  const s = () => props.store;
  const [open, setOpen] = createSignal(false);
  const chips = () => (['month', 'category', 'account'] as const)
    .filter((key) => s().filters()[key])
    .map((key) => ({ key, label: key === 'month' ? s().monthName(s().filters().month) : s().filters()[key] }));
  return <>
    <div class="filter-bar">
      <TextField label={s().t('search')} value={s().filters().query} onInput={(event) => s().setFilter('query', event.currentTarget.value)} type="search" />
      <Button variant="outline" class="filters-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>{s().t('filters')}{activeFilterCount(s().filters()) ? ` (${activeFilterCount(s().filters())})` : ''}</Button>
    </div>
    <Show when={chips().length}>
      <ul class="chips" aria-label={s().t('filters')}>
        <For each={chips()}>{(chip) => <li><button type="button" class="chip" aria-label={`${s().t('removeFilter')}: ${chip.label}`} onClick={() => s().setFilter(chip.key as keyof FilterState, '')}><span style={chip.key === 'account' && s().colors().get(chip.label) ? { color: s().colors().get(chip.label) } : undefined}>{chip.label}</span><span aria-hidden="true">×</span></button></li>}</For>
      </ul>
    </Show>
    <Sheet open={open()} title={s().t('filters')} closeLabel={s().t('closeSheet')} onClose={() => setOpen(false)}
      footer={<>
        <Button variant="ghost" class="sheet-secondary" disabled={!activeFilterCount(s().filters())} onClick={s().clearFilters}>{s().t('clearFilters')}</Button>
        <Button class="sheet-primary" onClick={() => setOpen(false)}>{s().t('showResults')} ({s().count(s().filtered().length)})</Button>
      </>}>
      <SelectField label={s().t('month')} value={s().filters().month} onChange={(event) => s().setFilter('month', event.currentTarget.value)}><option value="">{s().t('allMonths')}</option><For each={s().months()}>{(month) => <option value={month}>{s().monthName(month)}</option>}</For></SelectField>
      <SelectField label={s().t('category')} value={s().filters().category} onChange={(event) => s().setFilter('category', event.currentTarget.value)}><option value="">{s().t('allCategories')}</option><For each={s().categories()}>{(category) => <option value={category}>{category}</option>}</For></SelectField>
      <SelectField label={s().t('account')} value={s().filters().account} onChange={(event) => s().setFilter('account', event.currentTarget.value)}><option value="">{s().t('allAccounts')}</option><For each={s().accounts()}>{(account) => <option value={account} style={s().colors().get(account) ? { color: s().colors().get(account) } : undefined}>{account}</option>}</For></SelectField>
    </Sheet>
  </>;
}
