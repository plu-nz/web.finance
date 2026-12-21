import { Show } from 'solid-js';
import { Button, Card } from '@plunz/storybook';
import { useLocale } from './locale';
import { createFinanceStore } from './finance-store';
import { TopBar } from './components/TopBar';
import { SetupCard } from './components/SetupCard';
import { SummaryGrid } from './components/SummaryGrid';
import { MonthlyChart } from './components/MonthlyChart';
import { Filters } from './components/Filters';
import { TransactionList } from './components/TransactionList';
import { TransactionTable } from './components/TransactionTable';
import { BottomNav } from './components/BottomNav';
import { ConfirmDialog } from './components/ConfirmDialog';

export default function App() {
  const store = createFinanceStore(useLocale());
  const t = store.t;
  return <div class="finance-app">
    <a class="skip-link" href="#main">{t('skipContent')}</a>
    <TopBar store={store} />

    <main id="main" class="main-content">
      <section class="page-heading" id="overview">
        <div><p class="eyebrow">{t('personalLabel')}</p><h1>{t('title')}</h1></div>
        <Show when={store.connected()}><div class="updated"><Show when={store.lastUpdated()}>{t('updated')} {store.lastUpdated()}</Show><Button size="sm" variant="ghost" disabled={store.busy()} onClick={store.refresh}>{store.busy() ? '…' : `↻ ${t('refresh')}`}</Button><Button size="sm" variant="ghost" onClick={store.forgetSpreadsheet}>{t('forgetSheet')}</Button></div></Show>
      </section>

      <Show when={store.notice()}><div class={`notice notice-${store.noticeKind()}`} role={store.noticeKind() === 'error' ? 'alert' : 'status'}>{store.notice()}</div></Show>

      <Show when={!store.connected()}><SetupCard store={store} /></Show>
      <SummaryGrid store={store} />
      <MonthlyChart store={store} />

      <Card class="transactions-card" id="transactions">
        <div class="section-title"><div><p class="eyebrow">{t('activityEyebrow')}</p><h2>{t('activity')}</h2></div><span class="count-pill">{store.filtered().length}</span></div>
        <Filters store={store} />
        <Show when={!store.narrow()} fallback={<TransactionList store={store} />}><TransactionTable store={store} /></Show>
        <div class="table-footer"><span>{store.filtered().length} {t('rows')}</span><span>{t('adjustmentHint')}</span></div>
      </Card>
    </main>
    <BottomNav store={store} />
    <ConfirmDialog store={store} />
    <footer class="site-footer">PLUNZ <span>·</span> {t('privacy')}</footer>
  </div>;
}
