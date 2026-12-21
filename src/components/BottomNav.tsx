import { createSignal, onSettled } from 'solid-js';
import type { FinanceStore } from '../finance-store';

/** Phone navigation: anchor links with a scroll-spy for the current section. */
export function BottomNav(props: { store: FinanceStore }) {
  const t = (key: Parameters<FinanceStore['t']>[0]) => props.store.t(key);
  const [active, setActive] = createSignal<'overview' | 'transactions'>('overview');
  onSettled(() => {
    const scroll = () => {
      const section = document.getElementById('transactions');
      setActive(section && section.getBoundingClientRect().top < window.innerHeight * 0.5 ? 'transactions' : 'overview');
    };
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    return () => window.removeEventListener('scroll', scroll);
  });
  return <nav class="mobile-nav" aria-label={t('navigation')}>
    <a href="#overview" class={active() === 'overview' ? 'nav-active' : ''} aria-current={active() === 'overview' ? 'location' : undefined} onClick={() => setActive('overview')}><span aria-hidden="true">◫</span>{t('overview')}</a>
    <a href="#transactions" class={active() === 'transactions' ? 'nav-active' : ''} aria-current={active() === 'transactions' ? 'location' : undefined} onClick={() => setActive('transactions')}><span aria-hidden="true">⇄</span>{t('transactions')}</a>
  </nav>;
}
