import { createMemo, createSignal, For, Show, onSettled } from 'solid-js';
import { Button, Card, SelectField, TextField } from '@plunz/storybook';
import { useLocale, type Locale } from './locale';
import { readTransactions, saveAdjustment, type Transaction } from './sheets';

interface TokenState { value: string; expiresAt: number }
interface SpreadsheetSelection { id: string; name: string }
type GroupKey = 'groupExpense' | 'groupCard' | 'groupIncome' | 'groupTransfer' | 'groupInvestment' | 'groupReserve';
const groups: Array<{ value: string; label: GroupKey }> = [
  { value: 'Gasto', label: 'groupExpense' }, { value: 'Compra no cartão', label: 'groupCard' },
  { value: 'Entrada', label: 'groupIncome' }, { value: 'Entre contas', label: 'groupTransfer' },
  { value: 'Investimento', label: 'groupInvestment' }, { value: 'Reserva', label: 'groupReserve' },
];
const sheetStorageKey = 'plunz.finance.spreadsheet';

function initialSpreadsheet(): SpreadsheetSelection | null {
  try {
    const stored = localStorage.getItem(sheetStorageKey);
    if (!stored) return null;
    const selection = JSON.parse(stored) as Partial<SpreadsheetSelection>;
    return typeof selection.id === 'string' && typeof selection.name === 'string' ? { id: selection.id, name: selection.name } : null;
  } catch { return null; }
}

export default function App() {
  const { locale, preference, t, changeLanguage } = useLocale();
  const [spreadsheet, setSpreadsheet] = createSignal<SpreadsheetSelection | null>(initialSpreadsheet());
  const [rememberSheet, setRememberSheet] = createSignal(true);
  const [token, setToken] = createSignal<TokenState | null>(null);
  const [transactions, setTransactions] = createSignal<Transaction[]>([]);
  const [query, setQuery] = createSignal('');
  const [monthFilter, setMonthFilter] = createSignal('');
  const [categoryFilter, setCategoryFilter] = createSignal('');
  const [accountFilter, setAccountFilter] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [savingId, setSavingId] = createSignal('');
  const [drafts, setDrafts] = createSignal<Record<string, { category: string; group: string }>>({});
  const [notice, setNotice] = createSignal('');
  const [noticeKind, setNoticeKind] = createSignal<'error' | 'success' | 'info'>('info');
  const [lastUpdated, setLastUpdated] = createSignal('');

  const connected = () => token() !== null && spreadsheet() !== null;
  const settings = () => token() && spreadsheet() ? { spreadsheetId: spreadsheet()!.id, accessToken: token()!.value } : null;
  const accounts = createMemo(() => [...new Set(transactions().map((row) => row.account).filter(Boolean))].sort());
  const categories = createMemo(() => [...new Set(transactions().map((row) => row.category).filter(Boolean))].sort());
  const months = createMemo(() => [...new Set(transactions().map((row) => row.month).filter(Boolean))].sort().reverse());
  const filtered = createMemo(() => {
    const term = query().trim().toLocaleLowerCase(locale());
    return transactions().filter((row) => (!monthFilter() || row.month === monthFilter()) && (!categoryFilter() || row.category === categoryFilter()) && (!accountFilter() || row.account === accountFilter()) && (!term || `${row.description} ${row.account}`.toLocaleLowerCase(locale()).includes(term)));
  });
  const totals = createMemo(() => {
    const incoming = filtered().filter((row) => row.group === 'Entrada').reduce((sum, row) => sum + Math.abs(row.amount), 0);
    const outgoing = filtered().filter((row) => row.group === 'Gasto' || row.group === 'Compra no cartão').reduce((sum, row) => sum + Math.abs(row.amount), 0);
    return { incoming, outgoing, balance: incoming - outgoing };
  });
  const chart = createMemo(() => {
    const data = new Map<string, { income: number; expense: number }>();
    for (const row of filtered()) {
      if (!row.month) continue;
      const item = data.get(row.month) || { income: 0, expense: 0 };
      if (row.group === 'Entrada') item.income += Math.abs(row.amount);
      else if (row.group === 'Gasto' || row.group === 'Compra no cartão') item.expense += Math.abs(row.amount);
      data.set(row.month, item);
    }
    const entries = [...data.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-8);
    const maximum = Math.max(1, ...entries.flatMap(([, item]) => [item.income, item.expense]));
    return entries.map(([month, item]) => ({ month, ...item, max: maximum }));
  });

  function number(value: number): string {
    return new Intl.NumberFormat(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  }
  function date(value: string): string {
    if (!value) return '—';
    const parsed = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat(locale(), { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(parsed);
  }
  function monthName(value: string): string {
    const parsed = new Date(`${value}-01T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat(locale(), { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(parsed);
  }
  function showNotice(text: string, kind: 'error' | 'success' | 'info' = 'info') {
    setNotice(text); setNoticeKind(kind);
  }
  function clearFinanceData() {
    setToken(null); setTransactions([]); setDrafts({}); setLastUpdated('');
  }
  function authExpired() {
    clearFinanceData(); showNotice(t('authExpired'), 'error');
  }

  async function loadRows(currentToken: TokenState, spreadsheetId = spreadsheet()?.id) {
    if (!spreadsheetId) { openPicker(currentToken); return; }
    if (currentToken.expiresAt <= Date.now() + 15_000) { authExpired(); return; }
    setBusy(true); setNotice('');
    try {
      const rows = await readTransactions({ spreadsheetId, accessToken: currentToken.value });
      if (token()?.value !== currentToken.value) return;
      setTransactions(rows.sort((a, b) => b.date.localeCompare(a.date)));
      setLastUpdated(new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' }).format(new Date()));
    } catch (error) {
      if (error instanceof Error && error.message === 'GOOGLE_AUTH') authExpired();
      else showNotice(t('loadError'), 'error');
    } finally { setBusy(false); }
  }

  function openPicker(currentToken: TokenState) {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    const apiKey = import.meta.env.VITE_GOOGLE_API_KEY;
    const appId = import.meta.env.VITE_GOOGLE_APP_ID;
    if (!clientId || !apiKey || !appId) { showNotice(t('configMissing'), 'error'); return; }
    if (!window.gapi) { showNotice(t('pickerMissing'), 'error'); return; }
    try {
      window.gapi.load('picker', () => {
        const pickerApi = window.gapi?.picker;
        if (!pickerApi) { showNotice(t('pickerMissing'), 'error'); return; }
        try {
          const view = new pickerApi.DocsView(pickerApi.ViewId.SPREADSHEETS);
          view.setMimeTypes('application/vnd.google-apps.spreadsheet');
          new pickerApi.PickerBuilder()
            .addView(view)
            .setOAuthToken(currentToken.value)
            .setDeveloperKey(apiKey)
            .setAppId(appId)
            .setCallback((result) => {
              if (result.action !== pickerApi.Action.PICKED || !result.docs?.[0]) return;
              const selection = { id: result.docs[0].id, name: result.docs[0].name || 'Google Sheet' };
              setSpreadsheet(selection);
              setTransactions([]); setDrafts({});
              if (rememberSheet()) { try { localStorage.setItem(sheetStorageKey, JSON.stringify(selection)); } catch { /* File selection is still active for this session. */ } }
              else { try { localStorage.removeItem(sheetStorageKey); } catch { /* Storage is optional. */ } }
              void loadRows(currentToken, selection.id);
            })
            .build()
            .setVisible(true);
        } catch { showNotice(t('pickerError'), 'error'); }
      });
    } catch { showNotice(t('pickerError'), 'error'); }
  }

  function connect() {
    if (!import.meta.env.VITE_GOOGLE_CLIENT_ID || !import.meta.env.VITE_GOOGLE_API_KEY || !import.meta.env.VITE_GOOGLE_APP_ID) {
      showNotice(t('configMissing'), 'error'); return;
    }
    if (token()) { openPicker(token()!); return; }
    if (!window.google?.accounts?.oauth2) { showNotice(t('clientMissing'), 'error'); return; }
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
      scope: 'https://www.googleapis.com/auth/drive.file',
      callback: (response) => {
        if (response.error) { showNotice(t('loadError'), 'error'); return; }
        const nextToken = { value: response.access_token, expiresAt: Date.now() + response.expires_in * 1000 };
        setToken(nextToken);
        if (spreadsheet()) void loadRows(nextToken, spreadsheet()!.id);
        else openPicker(nextToken);
      },
      error_callback: () => showNotice(t('loadError'), 'error'),
    });
    client.requestAccessToken({ prompt: token() ? '' : 'consent' });
  }

  function disconnect() {
    const current = token();
    if (current && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(current.value, () => {});
    clearFinanceData(); showNotice(t('disconnectedNotice'), 'info');
  }

  async function save(row: Transaction) {
    const draft = drafts()[row.id] || { category: row.category, group: row.group || 'Gasto' };
    if (!draft.category.trim()) { showNotice(t('categoryRequired'), 'error'); return; }
    const currentSettings = settings();
    if (!currentSettings) { authExpired(); return; }
    setSavingId(row.id);
    try {
      await saveAdjustment(currentSettings, row.id, draft.category.trim(), draft.group);
      setTransactions((current) => current.map((item) => item.id === row.id ? { ...item, category: draft.category.trim(), group: draft.group } : item));
      setDrafts((current) => { const next = { ...current }; delete next[row.id]; return next; });
      showNotice(t('saved'), 'success');
    } catch (error) {
      if (error instanceof Error && error.message === 'GOOGLE_AUTH') authExpired();
      else showNotice(t('saveError'), 'error');
    } finally { setSavingId(''); }
  }

  onSettled(() => {
    const timer = window.setInterval(() => {
      const current = token();
      if (current && current.expiresAt <= Date.now()) authExpired();
    }, 5000);
    return () => window.clearInterval(timer);
  });

  function changeDraft(row: Transaction, field: 'category' | 'group', value: string) {
    setDrafts((current) => ({ ...current, [row.id]: { category: current[row.id]?.category ?? row.category, group: current[row.id]?.group ?? (row.group || 'Gasto'), [field]: value } }));
  }

  return <div class="finance-app">
    <a class="skip-link" href="#main">{t('skipContent')}</a>
    <header class="topbar">
      <a href="#main" class="brand" aria-label={t('brandLabel')}><span class="brand-mark">F<span>+</span></span><span class="brand-name">Finance</span></a>
      <div class="topbar-actions">
        <span class={`connection ${connected() ? 'is-connected' : ''}`}><i aria-hidden="true" />{connected() ? `${t('connectedTo')} ${spreadsheet()?.name}` : t('disconnected')}</span>
        <SelectField label={t('language')} variant="inline" value={preference()} onChange={(event) => changeLanguage(event.currentTarget.value as 'system' | Locale)}>
          <option value="system">{t('systemLanguage')}</option><option value="en">English</option><option value="pt">Português</option><option value="es">Español</option>
        </SelectField>
        <Show when={token()} fallback={<Button size="sm" onClick={connect}>{t('connect')}</Button>}>
          <Button size="sm" variant="outline" onClick={() => openPicker(token()!)}>{spreadsheet() ? t('chooseAnother') : t('selectSheet')}</Button>
          <Button size="sm" variant="ghost" onClick={disconnect}>{t('disconnect')}</Button>
        </Show>
      </div>
    </header>

    <main id="main" class="main-content">
      <section class="page-heading" id="overview">
        <div><p class="eyebrow">{t('personalLabel')}</p><h1>{t('title')}</h1></div>
        <Show when={connected()}><div class="updated"><Show when={lastUpdated()}>{t('updated')} {lastUpdated()}</Show><Button size="sm" variant="ghost" disabled={busy()} onClick={() => { const current = token(); if (current) void loadRows(current); }}>{busy() ? '…' : `↻ ${t('refresh')}`}</Button></div></Show>
      </section>

      <Show when={notice()}><div class={`notice notice-${noticeKind()}`} role={noticeKind() === 'error' ? 'alert' : 'status'}>{notice()}</div></Show>

      <Show when={!connected()}>
        <Card class="setup-card">
          <div class="setup-copy"><span class="setup-icon" aria-hidden="true">↗</span><div><h2>{t('setupTitle')}</h2><p>{t('setupBody')}</p></div></div>
          <Show when={spreadsheet()}>{(selected) => <p class="selected-sheet">{t('selectedSheet')}: <strong>{selected().name}</strong></p>}</Show>
          <form class="setup-form" onSubmit={(event) => { event.preventDefault(); connect(); }}>
            <label class="remember-row"><input type="checkbox" checked={rememberSheet()} onChange={(event) => setRememberSheet(event.currentTarget.checked)} /><span>{t('remember')}</span></label>
            <Button type="submit" class="connect-submit">{token() ? t('selectSheet') : t('consent')}</Button>
          </form>
          <p class="privacy-note"><span aria-hidden="true">◈</span>{t('privacy')}</p>
          <p class="setup-note">{t('setupNote')}</p>
        </Card>
      </Show>

      <section class="summary-grid" aria-label={t('overview')}>
        <Card class="summary-card"><span class="summary-mark income-mark" aria-hidden="true">↗</span><p>{t('entries')}</p><strong class="positive">+ {number(totals().incoming)}</strong><small>{t('period')}</small></Card>
        <Card class="summary-card"><span class="summary-mark expense-mark" aria-hidden="true">↘</span><p>{t('expenses')}</p><strong class="negative">− {number(totals().outgoing)}</strong><small>{t('period')}</small></Card>
        <Card class="summary-card"><span class="summary-mark balance-mark" aria-hidden="true">≈</span><p>{t('net')}</p><strong class={totals().balance < 0 ? 'negative' : 'positive'}>{totals().balance < 0 ? '−' : '+'} {number(Math.abs(totals().balance))}</strong><small>{t('netHint')}</small></Card>
        <Card class="summary-card"><span class="summary-mark count-mark" aria-hidden="true">#</span><p>{t('count')}</p><strong>{new Intl.NumberFormat(locale()).format(filtered().length)}</strong><small>{t('period')}</small></Card>
      </section>

      <Card class="chart-card">
        <div class="section-title"><div><p class="eyebrow">{t('chartEyebrow')}</p><h2>{t('monthly')}</h2></div><div class="legend"><span><i class="legend-income" />{t('entries')}</span><span><i class="legend-expense" />{t('expenses')}</span></div></div>
        <div class="chart" role="img" aria-label={t('monthly')}>
          <Show when={chart().length} fallback={<p class="chart-empty">{connected() ? t('noData') : t('noConnection')}</p>}>
            <For each={chart()}>{(item) => <div class="month-column"><div class="bars"><span class="bar bar-income" style={{ height: `${item.income ? Math.max(5, item.income / item.max * 100) : 0}%` }} title={`${t('entries')}: ${number(item.income)}`} /><span class="bar bar-expense" style={{ height: `${item.expense ? Math.max(5, item.expense / item.max * 100) : 0}%` }} title={`${t('expenses')}: ${number(item.expense)}`} /></div><span class="month-label">{monthName(item.month)}</span></div>}</For>
          </Show>
        </div>
      </Card>

      <Card class="transactions-card" id="transactions">
        <div class="section-title"><div><p class="eyebrow">{t('activityEyebrow')}</p><h2>{t('activity')}</h2></div><span class="count-pill">{filtered().length}</span></div>
        <div class="filters">
          <TextField label={t('search')} value={query()} onInput={(event) => setQuery(event.currentTarget.value)} type="search" />
          <SelectField label={t('allMonths')} value={monthFilter()} onChange={(event) => setMonthFilter(event.currentTarget.value)}><option value="">{t('allMonths')}</option><For each={months()}>{(month) => <option value={month}>{monthName(month)}</option>}</For></SelectField>
          <SelectField label={t('allCategories')} value={categoryFilter()} onChange={(event) => setCategoryFilter(event.currentTarget.value)}><option value="">{t('allCategories')}</option><For each={categories()}>{(category) => <option value={category}>{category}</option>}</For></SelectField>
          <SelectField label={t('allAccounts')} value={accountFilter()} onChange={(event) => setAccountFilter(event.currentTarget.value)}><option value="">{t('allAccounts')}</option><For each={accounts()}>{(account) => <option value={account}>{account}</option>}</For></SelectField>
        </div>
        <div class="table-scroll">
          <table>
            <thead><tr><th>{t('description')}</th><th>{t('date')}</th><th>{t('account')}</th><th>{t('amount')}</th><th>{t('category')}</th><th>{t('group')}</th><th><span class="visually-hidden">{t('save')}</span></th></tr></thead>
            <tbody>
              <Show when={filtered().length} fallback={<tr><td colspan="7" class="empty-row">{connected() ? t('noRows') : t('noConnection')}</td></tr>}>
                <For each={filtered().slice(0, 250)}>{(row) => {
                  const draft = () => drafts()[row.id] || { category: row.category, group: row.group || 'Gasto' };
                  return <tr>
                    <td class="description-cell"><strong>{row.description || '—'}</strong><small>{row.id.slice(0, 10)}</small></td>
                    <td class="date-cell">{date(row.date)}</td><td>{row.account || '—'}</td>
                    <td class={`amount-cell ${row.amount >= 0 ? 'positive' : 'negative'}`}>{row.amount >= 0 ? '+' : '−'} {number(Math.abs(row.amount))}</td>
                    <td><input class="table-input" aria-label={`${t('category')}: ${row.description}`} value={draft().category} onInput={(event) => changeDraft(row, 'category', event.currentTarget.value)} /></td>
                    <td><select class="table-input group-select" aria-label={`${t('group')}: ${row.description}`} value={draft().group} onChange={(event) => changeDraft(row, 'group', event.currentTarget.value)}><For each={groups}>{(group) => <option value={group.value}>{t(group.label)}</option>}</For></select></td>
                    <td><Button size="sm" variant="ghost" disabled={savingId() === row.id} onClick={() => void save(row)}>{savingId() === row.id ? t('saving') : t('save')}</Button></td>
                  </tr>;
                }}</For>
                <Show when={filtered().length > 250}><tr><td colspan="7" class="more-row">{t('partial')}</td></tr></Show>
              </Show>
            </tbody>
          </table>
        </div>
        <div class="table-footer"><span>{filtered().length} {t('rows')}</span><span>{t('adjustmentHint')}</span></div>
      </Card>
    </main>
    <nav class="mobile-nav" aria-label={t('navigation')}><a href="#overview" class="nav-active"><span aria-hidden="true">◫</span>{t('overview')}</a><a href="#transactions"><span aria-hidden="true">⇄</span>{t('transactions')}</a></nav>
    <footer class="site-footer">PLUNZ <span>·</span> {t('privacy')}</footer>
  </div>;
}
