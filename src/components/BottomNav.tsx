import { For } from 'solid-js';
import { Icon, type IconName } from '@plunz/storybook';
import type { FinanceStore, Tab } from '../finance-store';

const items: Array<{ tab: Tab; icon: IconName; label: 'overview' | 'transactions' | 'settings' }> = [
  { tab: 'overview', icon: 'products', label: 'overview' },
  { tab: 'transactions', icon: 'move', label: 'transactions' },
  { tab: 'settings', icon: 'settings', label: 'settings' },
];

/** Phone navigation: three destinations switched by state. The current one carries aria-current="page". */
export function BottomNav(props: { store: FinanceStore }) {
  const s = () => props.store;
  return <nav class="mobile-nav" aria-label={s().t('navigation')}>
    <For each={items}>{(item) =>
      <button type="button" class={s().tab() === item.tab ? 'nav-active' : ''} aria-current={s().tab() === item.tab ? 'page' : undefined}
        onClick={() => { s().setTab(item.tab); window.scrollTo(0, 0); }}>
        <Icon name={item.icon} size={22} />{s().t(item.label)}
      </button>
    }</For>
  </nav>;
}
