import { For } from 'solid-js';
import { SelectField, TextField } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';

export function Filters(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <div class="filters">
    <TextField label={s().t('search')} value={s().filters().query} onInput={(event) => s().setFilter('query', event.currentTarget.value)} type="search" />
    <SelectField label={s().t('month')} value={s().filters().month} onChange={(event) => s().setFilter('month', event.currentTarget.value)}><option value="">{s().t('allMonths')}</option><For each={s().months()}>{(month) => <option value={month}>{s().monthName(month)}</option>}</For></SelectField>
    <SelectField label={s().t('category')} value={s().filters().category} onChange={(event) => s().setFilter('category', event.currentTarget.value)}><option value="">{s().t('allCategories')}</option><For each={s().categories()}>{(category) => <option value={category}>{category}</option>}</For></SelectField>
    <SelectField label={s().t('account')} value={s().filters().account} onChange={(event) => s().setFilter('account', event.currentTarget.value)}><option value="">{s().t('allAccounts')}</option><For each={s().accounts()}>{(account) => <option value={account}>{account}</option>}</For></SelectField>
  </div>;
}
