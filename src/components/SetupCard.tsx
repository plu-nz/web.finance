import { Show } from 'solid-js';
import { Button, Card } from '@plunz/storybook';
import { hasGrant, type FinanceStore } from '../finance-store';

export function SetupCard(props: { store: FinanceStore }) {
  const s = () => props.store;
  const t = (key: Parameters<FinanceStore['t']>[0]) => s().t(key);
  return <Card class="setup-card">
    <div class="setup-copy"><span class="setup-icon" aria-hidden="true">↗</span><div><h2>{t('setupTitle')}</h2><p>{t('setupBody')}</p></div></div>
    <Show when={s().spreadsheet()}>{(selected) => <p class="selected-sheet">{t('selectedSheet')}: <strong>{selected().name}</strong> <Button size="sm" variant="ghost" onClick={s().forgetSpreadsheet}>{t('forgetSheet')}</Button></p>}</Show>
    <form class="setup-form" onSubmit={(event) => { event.preventDefault(); s().connect(); }}>
      <label class="remember-row"><input type="checkbox" checked={s().rememberSheet()} onChange={(event) => s().setRememberSheet(event.currentTarget.checked)} /><span>{t('remember')}</span></label>
      <Button type="submit" class="connect-submit">{s().token() ? t('selectSheet') : hasGrant() ? t('continue') : t('consent')}</Button>
    </form>
    <p class="privacy-note"><span aria-hidden="true">◈</span>{t('privacy')}</p>
    <p class="setup-note">{t('setupNote')}</p>
  </Card>;
}
