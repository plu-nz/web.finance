import { Match, Show, Switch, createEffect } from 'solid-js';
import { BottomNav, Button, Card } from '@plunz/storybook';
import { useLocale } from './locale';
import { createFinanceStore, type FinanceStore, type Tab } from './finance-store';
import { TopBar } from './components/TopBar';
import { SetupCard } from './components/SetupCard';
import { SummaryGrid } from './components/SummaryGrid';
import { MonthlyChart } from './components/MonthlyChart';
import { OverviewHeadline } from './components/OverviewHeadline';
import { OverviewInsights } from './components/OverviewInsights';
import { FilterBar, Filters } from './components/Filters';
import { PeriodPanel, PhonePeriod } from './components/PeriodFilter';
import { TransactionList } from './components/TransactionList';
import { TransactionTable } from './components/TransactionTable';
import { ClassifyTools } from './components/ClassifyTools';
import { SettingsView } from './components/SettingsView';
import { PlanningView } from './components/PlanningView';
import { ConfirmDialog } from './components/ConfirmDialog';

function TransactionsCard(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <Card class="transactions-card" id="transactions">
    <div class="section-title"><div><p class="eyebrow">{s().t('activityEyebrow')}</p><h2>{s().t('activity')}</h2></div><span class="count-pill">{s().visibleRows().length}</span></div>
    <Filters store={props.store} />
    <ClassifyTools store={props.store} />
    <TransactionTable store={props.store} />
    <div class="table-footer"><span>{s().visibleRows().length} {s().t('rows')}</span><span>{s().t('adjustmentHint')}</span></div>
  </Card>;
}

export default function App() {
  const store = createFinanceStore(useLocale());
  const t = store.t;
  const phoneTitle = () => store.tab() === 'overview' ? t('title') : store.tab() === 'transactions' ? t('activity') : store.tab() === 'planning' ? t('planning') : t('settings');
  const navItems = () => [
    { value: 'overview', icon: 'products' as const, label: t('overview') },
    { value: 'transactions', icon: 'move' as const, label: t('transactions') },
    { value: 'planning', icon: 'history' as const, label: t('planning') },
    { value: 'settings', icon: 'settings' as const, label: t('navSettings') },
  ];
  // The four phone tabs share 320px, so the review count is a small badge on the icon instead of text in the label.
  // The storybook nav takes plain strings, so the badge is added to the rendered item.
  createEffect(() => [store.narrow(), store.reviewCount(), store.locale()] as const, ([narrow, count]) => {
    const item = narrow ? document.querySelectorAll<HTMLElement>('.plz-bottomnav__item')[1] : undefined;
    if (!item) return;
    item.querySelector('.nav-badge')?.remove();
    item.removeAttribute('aria-label');
    if (!count) return;
    const badge = document.createElement('span');
    badge.className = 'nav-badge'; badge.setAttribute('aria-hidden', 'true'); badge.textContent = count > 99 ? '99+' : String(count);
    item.append(badge);
    item.setAttribute('aria-label', `${t('transactions')}, ${count} ${t('toReview').toLowerCase()}`);
  });
  const notice = () => <Show when={store.notice()}>
    <div class={`notice notice-${store.noticeKind()}`} role={store.noticeKind() === 'error' ? 'alert' : 'status'}>
      <span>{store.notice()}</span>
      <Show when={store.narrow()}><button type="button" class="notice-dismiss" aria-label={t('dismiss')} onClick={store.dismissNotice}>×</button></Show>
    </div>
  </Show>;

  return <div class="finance-app">
    <a class="skip-link" href="#main">{t('skipContent')}</a>
    <TopBar store={store} />

    <Show when={!store.narrow()} fallback={
      <main id="main" class={`main-content ${store.connected() ? '' : 'is-setup'}`}>
        <section class="page-heading" id="overview">
          <div><Show when={store.tab() === 'overview'}><p class="eyebrow">{t('personalLabel')}</p></Show><h1>{phoneTitle()}</h1></div>
        </section>
        {notice()}
        <Switch>
          <Match when={store.tab() === 'overview'}>
            <Show when={store.connected()} fallback={<SetupCard store={store} />}>
              <PhonePeriod store={store} />
              <OverviewHeadline store={store} />
              <SummaryGrid store={store} />
              <MonthlyChart store={store} />
              <OverviewInsights store={store} />
            </Show>
          </Match>
          <Match when={store.tab() === 'transactions'}>
            <Show when={store.connected()} fallback={<p class="empty-row">{t('noConnection')}</p>}>
              <PhonePeriod store={store} />
              <FilterBar store={store} />
              <ClassifyTools store={store} />
              <p class="tx-count">{store.count(store.visibleRows().length)} {t('rows')}</p>
              <TransactionList store={store} />
              <p class="table-footer">{t('adjustmentHint')}</p>
            </Show>
          </Match>
          <Match when={store.tab() === 'planning'}><PlanningView store={store} /></Match>
          <Match when={store.tab() === 'settings'}><SettingsView store={store} /></Match>
        </Switch>
      </main>
    }>
      <main id="main" class="main-content">
        <section class="page-heading" id="overview">
          <div><p class="eyebrow">{t('personalLabel')}</p><h1>{t('title')}</h1></div>
          <Show when={store.connected()}><div class="updated"><Show when={store.lastUpdated()}>{t('updated')} {store.lastUpdated()}</Show><Button size="sm" variant="ghost" disabled={store.busy()} onClick={store.refresh}>{store.busy() ? '…' : `↻ ${t('refresh')}`}</Button><Button size="sm" variant="ghost" onClick={store.forgetSpreadsheet}>{t('forgetSheet')}</Button></div></Show>
        </section>
        {notice()}
        <Show when={!store.connected()}><SetupCard store={store} /></Show>
        <Show when={store.connected()}><PeriodPanel store={store} /></Show>
        <OverviewHeadline store={store} />
        <SummaryGrid store={store} />
        <MonthlyChart store={store} />
        <OverviewInsights store={store} />
        <TransactionsCard store={store} />
        <PlanningView store={store} />
      </main>
    </Show>
    <Show when={store.narrow()}>
      <BottomNav label={t('navigation')} value={store.tab()} items={navItems()} onSelect={(value) => { store.setTab(value as Tab); window.scrollTo(0, 0); }} />
    </Show>
    <ConfirmDialog store={store} />
    <Show when={!store.narrow()}><footer class="site-footer">PLUNZ <span>·</span> {t('privacy')}</footer></Show>
  </div>;
}
