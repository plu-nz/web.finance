import { Show } from 'solid-js';
import { Button, SelectField } from '@plunz/storybook';
import type { Locale } from '../locale';
import type { FinanceStore } from '../finance-store';

export function TopBar(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <header class="topbar">
    <a href="#main" class="brand" aria-label={s().t('brandLabel')}><span class="brand-mark">F<span>+</span></span><span class="brand-name">Finance</span></a>
    <div class="topbar-actions">
      <span class={`connection ${s().connected() ? 'is-connected' : ''}`}><i aria-hidden="true" />{s().connected() ? `${s().t('connectedTo')} ${s().spreadsheet()?.name}` : s().t('disconnected')}</span>
      <SelectField label={s().t('language')} variant="inline" value={s().preference()} onChange={(event) => s().changeLanguage(event.currentTarget.value as 'system' | Locale)}>
        <option value="system">{s().t('systemLanguage')}</option><option value="en">English</option><option value="pt">Português</option><option value="es">Español</option>
      </SelectField>
      <Show when={s().token()} fallback={<Button size="sm" onClick={s().connect}>{s().t('connect')}</Button>}>
        <Button size="sm" variant="outline" onClick={() => void s().choose()}>{s().spreadsheet() ? s().t('chooseAnother') : s().t('selectSheet')}</Button>
        <Button size="sm" variant="ghost" onClick={s().disconnect}>{s().t('disconnect')}</Button>
      </Show>
    </div>
  </header>;
}
