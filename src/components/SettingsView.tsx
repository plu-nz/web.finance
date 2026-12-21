import { Show } from 'solid-js';
import { Button, Card, SelectField } from '@plunz/storybook';
import type { Locale } from '../locale';
import type { FinanceStore } from '../finance-store';
import { LanguageOptions } from './TopBar';

/** Phone Settings tab: language, spreadsheet and account actions, refresh and the privacy note. */
export function SettingsView(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <div class="settings">
    <Card class="settings-card">
      <SelectField label={s().t('language')} value={s().preference()} onChange={(event) => s().changeLanguage(event.currentTarget.value as 'system' | Locale)}>
        <LanguageOptions store={props.store} />
      </SelectField>
    </Card>
    <Show when={s().spreadsheet() || s().token()}>
      <Card class="settings-card">
        <p class={`connection ${s().connected() ? 'is-connected' : ''}`}><i aria-hidden="true" />{s().connected() ? s().t('connected') : s().t('disconnected')}</p>
        <Show when={s().spreadsheet()}>{(sheet) => <p class="settings-sheet"><span>{s().t('spreadsheet')}</span><strong>{sheet().name}</strong></p>}</Show>
        <Show when={s().connected()}>
          <p class="settings-updated">
            <Show when={s().lastUpdated()} fallback={<span />}>{s().t('updated')} {s().lastUpdated()}</Show>
            <Button size="sm" variant="outline" disabled={s().busy()} onClick={s().refresh}>{s().busy() ? '…' : `${s().t('refresh')}`}</Button>
          </p>
        </Show>
        <div class="settings-actions">
          <Show when={s().token()}><Button variant="outline" onClick={() => void s().choose()}>{s().spreadsheet() ? s().t('chooseAnother') : s().t('selectSheet')}</Button></Show>
          <Show when={s().spreadsheet()}><Button variant="ghost" onClick={s().forgetSpreadsheet}>{s().t('forgetSheet')}</Button></Show>
          <Show when={s().token()}><Button variant="ghost" onClick={s().disconnect}>{s().t('disconnect')}</Button></Show>
        </div>
      </Card>
    </Show>
    <p class="privacy-note"><span aria-hidden="true">◈</span>{s().t('privacy')}</p>
  </div>;
}
