import { Show } from 'solid-js';
import { Button, SelectField } from '@plunz/storybook';
import { BankPicker } from './BankPicker';
import type { Locale } from '../locale';
import type { FinanceStore } from '../finance-store';

/** Desktop shows every account action; the phone header is the brand, the bank picker and a status dot. Phone actions live in Settings. */
export function TopBar(props: { store: FinanceStore }) {
  const s = () => props.store;
  const status = () => s().connected() ? `${s().t('connectedTo')} ${s().spreadsheet()?.name}` : s().t('disconnected');
  const brand = () => <a href="#main" class="brand" aria-label={s().t('brandLabel')}><span class="brand-mark">F<span>+</span></span><span class="brand-name">Finance</span></a>;
  return <Show when={!s().narrow()} fallback={
    <header class="topbar topbar-phone">
      {brand()}
      <Show when={s().connected() && s().accounts().length}><BankPicker store={props.store} compact /></Show>
      <span class={`connection ${s().connected() ? 'is-connected' : ''}`} role="img" aria-label={status()}><i aria-hidden="true" /></span>
    </header>
  }>
    <header class="topbar">
      {brand()}
      <div class="topbar-actions">
        <span class={`connection ${s().connected() ? 'is-connected' : ''}`}><i aria-hidden="true" />{status()}</span>
        <SelectField label={s().t('language')} variant="inline" value={s().preference()} onChange={(event) => s().changeLanguage(event.currentTarget.value as 'system' | Locale)}>
          <LanguageOptions store={props.store} />
        </SelectField>
        <Show when={s().token()} fallback={<Button size="sm" onClick={s().connect}>{s().t('connect')}</Button>}>
          <Button size="sm" variant="outline" onClick={() => void s().choose()}>{s().spreadsheet() ? s().t('chooseAnother') : s().t('selectSheet')}</Button>
          <Button size="sm" variant="ghost" onClick={s().disconnect}>{s().t('disconnect')}</Button>
        </Show>
      </div>
    </header>
  </Show>;
}

export function LanguageOptions(props: { store: FinanceStore }) {
  return <><option value="system">{props.store.t('systemLanguage')}</option><option value="en">English</option><option value="pt">Português</option><option value="es">Español</option></>;
}
