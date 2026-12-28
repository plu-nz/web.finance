import { createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { useLocale } from './locale';
import { clearSession, restoreSession, saveSession } from './session';
import { SheetsError, adjustmentRows, appendRule, createAdjustmentsSheet, parseWorkbook, readWorkbook, saveAdjustments, type SheetSettings, type Transaction } from './sheets';
import { groupForCategory } from './edits';
import { emptyCatalog, type Catalog, type SourceKind, type Tabs } from './classify';
import { buildRuleRow, canCreateRules, isoDay, nextRulePriority, sharedRuleChoice, withAdjustments, withRule, type RuleChoice } from './rules';
import { needsReview, reviewCount as countReview } from './review';
import { downloadText, toCsv } from './export';
import { presetRange, type Preset } from './period';
import { bankColors, defaultFilters, filterTransactions, distinct, groupChoices, monthlySeries, pageSize, paginate, summarize, type Draft, type Filters } from './transactions';
import { createBudgets } from './budgets-store';
import { createInsights } from './insights-store';
import type { AnalysisView } from './chart-nav';
import { isNeutralGroup, itemIds, listItems, neutralCategories, pairKey, pairTransfers, pairsById, type ListItem, type TransferPair } from './transfers';
import { formatCount, formatDate, formatDay, formatMonth, formatNumber, formatTime } from './format';

export interface TokenState { value: string; expiresAt: number }
export interface SpreadsheetSelection { id: string; name: string }
export type NoticeKind = 'error' | 'success' | 'info';
/** Phone destinations. The desktop layout shows overview and transactions together. */
export type Tab = 'overview' | 'transactions' | 'planning' | 'settings';

const sheetStorageKey = 'plunz.finance.spreadsheet';
// Non-secret marker that this browser already granted access, so GIS can reuse the grant without a consent prompt.
const grantStorageKey = 'plunz.finance.granted';
/** Phones and narrow windows get the touch layout; keep in sync with the media queries in style.css. */
export const narrowQuery = '(max-width: 649px)';

type TokenFailure = 'client' | 'popup' | 'oauth';
class TokenRequestError extends Error {
  readonly kind: TokenFailure;
  constructor(kind: TokenFailure) { super(kind); this.kind = kind; }
}
export function hasGrant(): boolean {
  try { return localStorage.getItem(grantStorageKey) === '1'; } catch { return false; }
}
function markGrant(granted: boolean) {
  try { if (granted) localStorage.setItem(grantStorageKey, '1'); else localStorage.removeItem(grantStorageKey); } catch { /* Storage is optional. */ }
}

function initialSpreadsheet(): SpreadsheetSelection | null {
  try {
    const stored = localStorage.getItem(sheetStorageKey);
    if (!stored) return null;
    const selection = JSON.parse(stored) as Partial<SpreadsheetSelection>;
    return typeof selection.id === 'string' && typeof selection.name === 'string' ? { id: selection.id, name: selection.name } : null;
  } catch { return null; }
}

/**
 * Owns the Google session, Sheets access, transactions, filters and drafts.
 * The access token lives in memory and sessionStorage only; transactions and drafts are never persisted.
 * Create it once inside the App component.
 */
export function createFinanceStore(i18n: ReturnType<typeof useLocale>) {
  const { locale, t } = i18n;
  const [spreadsheet, setSpreadsheet] = createSignal<SpreadsheetSelection | null>(initialSpreadsheet());
  const [rememberSheet, setRememberSheet] = createSignal(true);
  const [token, setToken] = createSignal<TokenState | null>(restoreSession());
  const [transactions, setTransactions] = createSignal<Transaction[]>([]);
  const [catalog, setCatalog] = createSignal<Catalog>(emptyCatalog);
  const [filters, setFilters] = createSignal<Filters>(defaultFilters(new Date()));
  const [busy, setBusy] = createSignal(false);
  const [savingId, setSavingId] = createSignal('');
  const [drafts, setDrafts] = createSignal<Record<string, Draft>>({});
  const [notice, setNotice] = createSignal('');
  const [noticeKind, setNoticeKind] = createSignal<NoticeKind>('info');
  const [lastUpdated, setLastUpdated] = createSignal('');
  // Read synchronously so a phone never renders the desktop layout first.
  const [narrow, setNarrow] = createSignal(window.matchMedia(narrowQuery).matches);
  const [tab, setTab] = createSignal<Tab>('overview');
  // The Overview chart tab. Memory only, so it survives the phone's bottom tabs and nothing is stored.
  const [analysisView, setAnalysisView] = createSignal<AnalysisView>('monthly');
  const [confirmOpen, setConfirmOpen] = createSignal(false);
  const [visible, setVisible] = createSignal(pageSize);
  // Classification: raw workbook cells (to reclassify locally), the review filter and the batch selection.
  const [tabs, setTabs] = createSignal<Tabs | null>(null);
  const [reviewOnly, setReviewOnly] = createSignal(false);
  const [selecting, setSelecting] = createSignal(false);
  const [selected, setSelected] = createSignal(new Set<string>());
  let confirmResolve: ((accepted: boolean) => void) | null = null;
  let pendingToken: Promise<TokenState> | null = null;
  let silentFailedFor = '';

  const connected = () => token() !== null && spreadsheet() !== null;
  const settings = () => token() && spreadsheet() ? { spreadsheetId: spreadsheet()!.id, accessToken: token()!.value } : null;
  const accounts = createMemo(() => distinct(transactions(), 'account'));
  const categories = createMemo(() => distinct(transactions(), 'category'));
  const filtered = createMemo(() => filterTransactions(transactions(), filters(), locale()));
  const colors = createMemo(() => bankColors(transactions()));
  /** Category suggestions: the workbook's `categorias` when present, otherwise the categories in use. */
  const categorySuggestions = createMemo(() => catalog().categories.length ? catalog().categories : categories());
  const groupOptions = (current: string) => groupChoices(catalog().groups, current);
  const totals = createMemo(() => summarize(filtered(), catalog().summary));
  // The chart shows months, so it ignores the period but keeps the other filters.
  const chart = createMemo(() => monthlySeries(filterTransactions(transactions(), { ...filters(), from: '', to: '' }, locale()), 8, catalog().summary));
  // Rows the transactions list shows: the filters, narrowed to the ones still to review when that toggle is on.
  const visibleRows = createMemo(() => reviewOnly() ? filtered().filter(needsReview) : filtered());
  // Own-account transfers are paired over every loaded row, then listed as one line. Totals and the CSV stay raw.
  const pairs = createMemo(() => pairTransfers(transactions()));
  const pairOfId = createMemo(() => pairsById(pairs()));
  const pairOf = (id: string): TransferPair | undefined => pairOfId().get(id);
  const lines = createMemo(() => listItems(visibleRows(), pairOfId()));
  const page = createMemo(() => paginate(lines(), visible()));
  const reviewCount = createMemo(() => countReview(transactions()));
  const rulesEnabled = createMemo(() => canCreateRules(tabs()));
  const insights = createInsights({ transactions, filters, locale, filtered, summary: () => catalog().summary });
  // A new filter starts again from the first page.
  createEffect(() => [filters(), reviewOnly()], () => { setVisible(pageSize); });
  const loadMore = () => setVisible((current) => current + pageSize);

  const number = (value: number) => formatNumber(locale(), value);
  const count = (value: number) => formatCount(locale(), value);
  const date = (value: string) => formatDate(value);
  const day = (value: string) => formatDay(locale(), value);
  const monthName = (value: string) => formatMonth(locale(), value);

  function setFilter(key: 'query' | 'category', value: string) { setFilters((current) => ({ ...current, [key]: value })); }
  /** Selects the banks to show; an empty list is all banks. */
  function setAccounts(accounts: string[]) { setFilters((current) => ({ ...current, accounts })); }
  function toggleAccount(account: string) {
    setFilters((current) => ({ ...current, accounts: current.accounts.includes(account) ? current.accounts.filter((item) => item !== account) : [...current.accounts, account] }));
  }
  function setPreset(preset: Preset) { setFilters((current) => ({ ...current, preset, ...presetRange(preset, new Date()) })); }
  /** Editing a date makes the range custom; emptying both dates is the same as "all". */
  function setRange(side: 'from' | 'to', value: string) {
    setFilters((current) => {
      const next = { ...current, [side]: value };
      return next.from || next.to ? { ...next, preset: '' as const } : { ...next, preset: 'all' as const };
    });
  }
  /** Clears category, bank and a custom range. Presets are chosen in the pill row and stay. */
  function clearFilters() {
    setFilters((current) => ({ ...current, category: '', accounts: [], ...(current.preset === '' ? { preset: 'all' as const, from: '', to: '' } : {}) }));
  }
  /** The active period as text, for example "22 Nov 2026 – 21 Dec 2026". */
  const periodText = () => {
    const { from, to } = filters();
    if (from && to) return `${date(from)} – ${date(to)}`;
    if (from) return `${t('since')} ${date(from)}`;
    if (to) return `${t('until')} ${date(to)}`;
    return t('allTime');
  };

  let noticeTimer = 0;
  function showNotice(text: string, kind: NoticeKind = 'info') {
    window.clearTimeout(noticeTimer);
    setNotice(text); setNoticeKind(kind);
    // Confirmations fade away; errors and information stay until dismissed or replaced.
    if (kind === 'success') noticeTimer = window.setTimeout(() => setNotice(''), 6_000);
  }
  function dismissNotice() { setNotice(''); }
  /** Single entry point for token changes so sessionStorage always matches the in-memory token. */
  function storeToken(next: TokenState | null) {
    setToken(next);
    if (next) saveSession(next); else clearSession();
  }
  function clearFinanceData() {
    storeToken(null); setTransactions([]); setCatalog(emptyCatalog); setTabs(null); planning.setBudgets(new Map()); setSelected(new Set<string>()); setDrafts({}); setLastUpdated('');
  }
  function authExpired() {
    clearFinanceData(); showNotice(t('authExpired'), 'error');
  }

  function requestToken(prompt: '' | 'consent'): Promise<TokenState> {
    if (pendingToken) return pendingToken;
    const request = new Promise<TokenState>((resolve, reject) => {
      const oauth = window.google?.accounts?.oauth2;
      if (!oauth) { reject(new TokenRequestError('client')); return; }
      const client = oauth.initTokenClient({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
        scope: 'https://www.googleapis.com/auth/drive.file',
        callback: (response) => {
          if (response.error || !response.access_token) { reject(new TokenRequestError('oauth')); return; }
          markGrant(true);
          resolve({ value: response.access_token, expiresAt: Date.now() + response.expires_in * 1000 });
        },
        error_callback: (error) => reject(new TokenRequestError(error.type === 'popup_closed' || error.type === 'popup_failed_to_open' ? 'popup' : 'oauth')),
      });
      client.requestAccessToken({ prompt });
    });
    pendingToken = request.finally(() => { pendingToken = null; });
    return pendingToken;
  }
  function tokenFailure(error: unknown) {
    const kind = error instanceof TokenRequestError ? error.kind : 'oauth';
    showNotice(t(kind === 'client' ? 'clientMissing' : kind === 'popup' ? 'oauthClosed' : 'oauthError'), 'error');
  }
  /** Returns a usable token, trying one silent re-request when the current one is about to expire. */
  async function freshToken(known?: TokenState): Promise<TokenState | null> {
    // Signal writes flush lazily, so callers that just received a token pass it in.
    const current = known ?? token();
    if (!current) return null;
    if (current.expiresAt - Date.now() > 60_000) return current;
    if (silentFailedFor !== current.value) {
      try { const next = await requestToken(''); storeToken(next); return next; } catch { silentFailedFor = current.value; }
    }
    return current.expiresAt > Date.now() + 5_000 ? current : null;
  }
  /** Runs a Sheets call with a fresh token, retrying once with a silent token after an HTTP 401. */
  async function authed<T>(run: (settings: SheetSettings) => Promise<T>, spreadsheetId = spreadsheet()?.id, known?: TokenState): Promise<T> {
    const current = await freshToken(known);
    if (!current || !spreadsheetId) throw new SheetsError('AUTH');
    try {
      return await run({ spreadsheetId, accessToken: current.value });
    } catch (error) {
      if (!(error instanceof SheetsError) || error.code !== 'AUTH') throw error;
      let next: TokenState;
      try { next = await requestToken(''); } catch { throw error; }
      storeToken(next);
      return await run({ spreadsheetId, accessToken: next.value });
    }
  }
  function reportSheetError(error: unknown, fallback: 'loadError' | 'saveError') {
    if (error instanceof SheetsError) {
      if (error.code === 'AUTH') { authExpired(); return; }
      if (error.code === 'NO_ACCESS') { showNotice(t('sheetNoAccess'), 'error'); return; }
      if (error.code === 'MISSING_TRANSACTIONS_SHEET') { showNotice(t('sheetMissingTab'), 'error'); return; }
      if (error.code === 'MISSING_HEADERS') { showNotice(`${t('sheetMissingHeaders')}: ${error.missing.join(', ')}.`, 'error'); return; }
    }
    showNotice(t(fallback), 'error');
  }

  // Planning: budgets from `orcamentos`. Created after the helpers it needs; the clear and load paths above call it later.
  const planning = createBudgets({ t, authed, hasSettings: () => settings() !== null, authExpired, showNotice, reportSheetError });

  async function loadRows(currentToken: TokenState, spreadsheetId = spreadsheet()?.id) {
    if (!spreadsheetId) { openPicker(currentToken); return; }
    setBusy(true); setNotice('');
    try {
      const workbook = await authed((current) => readWorkbook(current), spreadsheetId, currentToken);
      if (!token()) return;
      setCatalog(workbook.catalog); setTabs(workbook.tabs ?? null); planning.setBudgets(workbook.budgets);
      // A preset follows the calendar, so a refresh recomputes it for today.
      if (filters().preset) setPreset(filters().preset as Preset);
      setTransactions(workbook.rows.sort((a, b) => b.date.localeCompare(a.date)));
      setLastUpdated(formatTime(locale(), new Date()));
    } catch (error) { reportSheetError(error, 'loadError'); }
    finally { setBusy(false); }
  }
  function refresh() {
    const current = token();
    if (current) void loadRows(current);
  }

  function openPicker(currentToken: TokenState) {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    const apiKey = import.meta.env.VITE_GOOGLE_API_KEY;
    const appId = import.meta.env.VITE_GOOGLE_APP_ID;
    if (!clientId || !apiKey || !appId) { showNotice(t('configMissing'), 'error'); return; }
    if (!window.gapi) { showNotice(t('pickerMissing'), 'error'); return; }
    const reportPickerError = (error: unknown) => {
      const detail = error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown error';
      console.error('[Finance] Google Picker failed:', detail.replaceAll(apiKey, '[API key]').replaceAll(currentToken.value, '[access token]'));
      showNotice(t('pickerError'), 'error');
    };
    try {
      window.gapi.load('picker', () => {
        const pickerApi = window.google?.picker;
        if (!pickerApi) { showNotice(t('pickerMissing'), 'error'); return; }
        try {
          const view = new pickerApi.DocsView(pickerApi.ViewId.SPREADSHEETS);
          view.setMimeTypes('application/vnd.google-apps.spreadsheet');
          new pickerApi.PickerBuilder()
            .addView(view)
            .setOAuthToken(currentToken.value)
            .setDeveloperKey(apiKey)
            .setAppId(appId)
            .setOrigin(window.location.origin)
            .setCallback((result) => {
              if (result.action !== pickerApi.Action.PICKED || !result.docs?.[0]) return;
              const selection = { id: result.docs[0].id, name: result.docs[0].name || 'Google Sheet' };
              setSpreadsheet(selection);
              setTransactions([]); setCatalog(emptyCatalog); setTabs(null); planning.setBudgets(new Map()); setSelected(new Set<string>()); setDrafts({});
              if (rememberSheet()) { try { localStorage.setItem(sheetStorageKey, JSON.stringify(selection)); } catch { /* File selection is still active for this session. */ } }
              else { try { localStorage.removeItem(sheetStorageKey); } catch { /* Storage is optional. */ } }
              void loadRows(currentToken, selection.id);
            })
            .build()
            .setVisible(true);
        } catch (error) { reportPickerError(error); }
      });
    } catch (error) { reportPickerError(error); }
  }

  async function choose() {
    const current = await freshToken();
    if (current) openPicker(current); else authExpired();
  }

  function connect() {
    if (!import.meta.env.VITE_GOOGLE_CLIENT_ID || !import.meta.env.VITE_GOOGLE_API_KEY || !import.meta.env.VITE_GOOGLE_APP_ID) {
      showNotice(t('configMissing'), 'error'); return;
    }
    if (token()) { void choose(); return; }
    requestToken(hasGrant() ? '' : 'consent').then((next) => {
      storeToken(next); silentFailedFor = '';
      if (spreadsheet()) void loadRows(next, spreadsheet()!.id);
      else openPicker(next);
    }, tokenFailure);
  }

  function disconnect() {
    const current = token();
    if (current && window.google?.accounts?.oauth2) { window.google.accounts.oauth2.revoke(current.value, () => {}); markGrant(false); }
    clearFinanceData(); showNotice(t('disconnectedNotice'), 'info');
  }

  function forgetSpreadsheet() {
    clearSession(); setSpreadsheet(null); setTransactions([]); setCatalog(emptyCatalog); setTabs(null); planning.setBudgets(new Map()); setSelected(new Set<string>()); setDrafts({}); setLastUpdated('');
    try { localStorage.removeItem(sheetStorageKey); } catch { /* Storage is optional. */ }
    showNotice(t('forgottenNotice'), 'info');
  }

  function askCreateSheet(): Promise<boolean> {
    return new Promise((resolve) => { confirmResolve = resolve; setConfirmOpen(true); });
  }
  /** Called by the confirm dialog when it closes, whatever the reason. */
  function answerConfirm(accepted: boolean) {
    setConfirmOpen(false);
    confirmResolve?.(accepted); confirmResolve = null;
  }

  const draftFor = (row: Transaction): Draft => drafts()[row.id] || { category: row.category, group: row.group || 'Gasto' };
  /** Choosing a category also sets its group from `categorias`, when known; the group stays editable. */
  function changeDraft(row: Transaction, field: keyof Draft, value: string) {
    const group = field === 'category' ? groupForCategory(catalog(), value, row.amount > 0 && !row.refund) : '';
    setDrafts((current) => {
      const draft = current[row.id] ?? { category: row.category, group: row.group || 'Gasto' };
      return { ...current, [row.id]: { ...draft, [field]: value, ...(group ? { group } : {}) } };
    });
  }

  function discardDraft(row: Transaction) {
    setDrafts((current) => { const next = { ...current }; delete next[row.id]; return next; });
  }
  /** Drops the drafts of saved rows, including the drafts of pairs they belong to. */
  function clearDrafts(ids: string[]) {
    const saved = new Set(ids);
    setDrafts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.split('\n').some((id) => saved.has(id)))));
  }

  // One category and group for both sides of a transfer, limited to neutral groups so the money is not counted twice.
  const neutralSuggestions = () => neutralCategories(categorySuggestions(), catalog());
  const neutralGroupOptions = (current: string) => groupOptions(current).filter((group) => isNeutralGroup(group.value) && !group.value.includes(' / '));
  const pairDraft = (pair: TransferPair): Draft => drafts()[pairKey(pair)] || { category: pair.out.category, group: pair.out.group };
  function changePairDraft(pair: TransferPair, field: keyof Draft, value: string) {
    const mapped = field === 'category' ? groupForCategory(catalog(), value, false) : '';
    const next = { ...pairDraft(pair), [field]: value, ...(isNeutralGroup(mapped) ? { group: mapped } : {}) };
    setDrafts((current) => ({ ...current, [pairKey(pair)]: next }));
  }
  function discardPairDraft(pair: TransferPair) {
    setDrafts((current) => { const next = { ...current }; delete next[pairKey(pair)]; return next; });
  }
  const hasDraft = (item: ListItem) => !!(item.kind === 'transfer' && drafts()[pairKey(item.pair)]) || itemIds(item).some((id) => drafts()[id]);

  /**
   * Appends the adjustments (and an optional rule) and returns the outcome. Keeps the create-on-first-save flow for
   * the `ajustes` tab. A rule that fails after the adjustments were written is reported in `ruleError`, not thrown.
   */
  async function commit(ids: string[], category: string, group: string, rule?: RuleChoice): Promise<{ status: 'saved' | 'created' | 'declined'; ruleRow?: string[]; ruleError?: unknown }> {
    let created = false;
    try {
      await authed((current) => saveAdjustments(current, ids, category, group));
    } catch (error) {
      if (!(error instanceof SheetsError) || error.code !== 'MISSING_ADJUSTMENTS_SHEET') throw error;
      if (!(await askCreateSheet())) return { status: 'declined' };
      await authed(async (current) => { await createAdjustmentsSheet(current); await saveAdjustments(current, ids, category, group); });
      created = true;
    }
    let ruleRow: string[] | undefined, ruleError: unknown;
    if (rule && rulesEnabled()) {
      const row = buildRuleRow(nextRulePriority(tabs()?.regras), rule, category, group, isoDay());
      try { await authed((current) => appendRule(current, row)); ruleRow = row; } catch (error) { ruleError = error; }
    }
    applyLocally(ids, category, group, ruleRow);
    return { status: created ? 'created' : 'saved', ruleRow, ruleError };
  }
  /** Reclassifies every row with the new adjustments and rule, so similar rows update without reading the sheet again. */
  function applyLocally(ids: string[], category: string, group: string, ruleRow?: string[]) {
    const current = tabs();
    if (current?.transacoes) {
      const next = withAdjustments(ruleRow ? withRule(current, ruleRow) : current, adjustmentRows(ids, category, group));
      setTabs(next);
      setTransactions(parseWorkbook(next).rows.sort((a, b) => b.date.localeCompare(a.date)));
    } else {
      const set = new Set(ids);
      setTransactions((rows) => rows.map((item) => set.has(item.id) ? { ...item, category, group, review: false, source: { kind: 'adjustment' as const, detail: '' } } : item));
    }
  }
  function reportCommit(result: Awaited<ReturnType<typeof commit>>, plain: string) {
    if (result.ruleError) {
      const error = result.ruleError;
      if (error instanceof SheetsError && (error.code === 'AUTH' || error.code === 'NO_ACCESS')) reportSheetError(error, 'saveError');
      else showNotice(t('ruleSaveError'), 'error');
      return;
    }
    showNotice(result.status === 'created' ? t('createdNotice') : result.ruleRow ? t('ruleSaved') : plain, 'success');
  }

  /** Saves a row's draft as an adjustment, with an optional rule. Resolves true when it was written. */
  async function save(row: Transaction, options: { rule?: RuleChoice } = {}): Promise<boolean> {
    const draft = draftFor(row);
    const category = draft.category.trim();
    if (!category) { showNotice(t('categoryRequired'), 'error'); return false; }
    if (!settings()) { authExpired(); return false; }
    setSavingId(row.id);
    try {
      const result = await commit([row.id], category, draft.group, options.rule);
      if (result.status === 'declined') { showNotice(t('createDeclined'), 'info'); return false; }
      clearDrafts([row.id]);
      reportCommit(result, t('saved'));
      return !result.ruleError;
    } catch (error) { reportSheetError(error, 'saveError'); return false; }
    finally { setSavingId(''); }
  }

  // Batch classification and export.
  const selectedRows = createMemo(() => transactions().filter((row) => selected().has(row.id)));
  const batchRule = createMemo(() => rulesEnabled() ? sharedRuleChoice(selectedRows()) : null);
  function startSelecting(on: boolean) { setSelecting(on); if (!on) setSelected(new Set<string>()); }
  const isSelected = (item: ListItem) => itemIds(item).every((id) => selected().has(id));
  /** Selects or clears a whole line: both sides of a transfer. */
  function toggleSelected(item: ListItem) { toggleIds(itemIds(item)); }
  function toggleIds(ids: string[]) {
    setSelected((current) => ids.every((id) => current.has(id)) ? new Set([...current].filter((id) => !ids.includes(id))) : new Set([...current, ...ids]));
  }
  const selectedPairs = createMemo(() => pairs().filter((pair) => selected().has(pair.out.id) && selected().has(pair.in.id)).length);
  const selectedLines = () => selected().size - selectedPairs();
  const allShownSelected = () => page().shown.length > 0 && page().shown.every(isSelected);
  /** Selects every line of the shown pages, or clears them all when they are all selected already. */
  function selectAllShown() { toggleIds(page().shown.flatMap(itemIds)); }
  async function saveBatch(category: string, group: string, withRule: boolean): Promise<boolean> {
    const name = category.trim();
    const ids = selectedRows().map((row) => row.id);
    if (!name) { showNotice(t('categoryRequired'), 'error'); return false; }
    if (!ids.length) return false;
    if (selectedPairs() && !isNeutralGroup(group)) return false;
    if (!settings()) { authExpired(); return false; }
    setSavingId('batch');
    try {
      const result = await commit(ids, name, group, withRule ? batchRule() ?? undefined : undefined);
      if (result.status === 'declined') { showNotice(t('createDeclined'), 'info'); return false; }
      clearDrafts(ids);
      setSelected(new Set<string>()); setSelecting(false);
      reportCommit(result, `${count(ids.length)} ${t('batchSaved')}`);
      return !result.ruleError;
    } catch (error) { reportSheetError(error, 'saveError'); return false; }
    finally { setSavingId(''); }
  }
  /** Writes one category and group to both sides of a transfer in a single request. Resolves true when written. */
  async function savePair(pair: TransferPair): Promise<boolean> {
    const draft = pairDraft(pair);
    const category = draft.category.trim();
    if (!category) { showNotice(t('categoryRequired'), 'error'); return false; }
    if (!isNeutralGroup(draft.group)) return false;
    if (!settings()) { authExpired(); return false; }
    const ids = [pair.out.id, pair.in.id];
    setSavingId(pairKey(pair));
    try {
      const result = await commit(ids, category, draft.group);
      if (result.status === 'declined') { showNotice(t('createDeclined'), 'info'); return false; }
      clearDrafts(ids);
      reportCommit(result, t('saved'));
      return true;
    } catch (error) { reportSheetError(error, 'saveError'); return false; }
    finally { setSavingId(''); }
  }
  const sourceKeys = { adjustment: 'sourceAdjustment', rule: 'sourceRule', cnae: 'sourceCnae', person: 'sourcePerson', fallback: 'sourceFallback', legacy: 'sourceLegacy', billPayment: 'sourceBillPayment', billUncovered: 'sourceBillUncovered', cardCredit: 'sourceCardCredit', refund: 'sourceRefund' } as const satisfies Record<SourceKind, Parameters<typeof t>[0]>;
  /**
   * "Rule: #10 mcc igual 5411", localized label plus workbook detail. Empty when the row has no source. The date that
   * leads an adjustment note is shown like every other date, unless the CSV asks for it as written.
   */
  function sourceText(row: Transaction, noteDate = date): string {
    if (!row.source) return '';
    const label = t(row.source.kind === 'refund' && !row.refund ? 'sourceCardReturn' : sourceKeys[row.source.kind]);
    const detail = row.source.kind === 'adjustment' ? row.source.detail.replace(/^\d{4}-\d{2}-\d{2}/, noteDate) : row.source.detail;
    return detail ? `${label}: ${detail}` : label;
  }
  function exportCsv() {
    const csv = toCsv(visibleRows(), { headers: [t('date'), t('description'), t('csvMerchant'), t('csvBank'), t('csvAccount'), t('amount'), t('category'), t('group'), t('csvSource')], source: (row) => sourceText(row, (iso) => iso) });
    downloadText(`finance-${isoDay()}.csv`, csv);
  }

  onSettled(() => {
    const restored = token(); const sheet = spreadsheet();
    if (restored && sheet) void loadRows(restored, sheet.id);
  });
  onSettled(() => {
    const timer = window.setInterval(() => {
      const current = token();
      if (current && current.expiresAt - Date.now() < 120_000) void freshToken().then((fresh) => { if (!fresh && token()) authExpired(); });
    }, 30_000);
    return () => window.clearInterval(timer);
  });
  onSettled(() => {
    const media = window.matchMedia(narrowQuery);
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  });

  return {
    ...i18n, number, count, date, day, monthName,
    spreadsheet, rememberSheet, setRememberSheet, token, transactions, filters, setFilter, setAccounts, toggleAccount, setPreset, setRange, periodText, clearFilters,
    busy, savingId, drafts, notice, noticeKind, dismissNotice, lastUpdated, narrow, tab, setTab, analysisView, setAnalysisView, confirmOpen,
    connected, accounts, categories, categorySuggestions, groupOptions, colors, filtered, totals, chart, insights, page, loadMore,
    visibleRows, lines, pairOf, reviewOnly, setReviewOnly, reviewCount, rulesEnabled, selecting, startSelecting, selected, selectedRows, selectedPairs, selectedLines, isSelected, toggleSelected, allShownSelected, selectAllShown, batchRule, saveBatch,
    neutralSuggestions, neutralGroupOptions, pairDraft, changePairDraft, discardPairDraft, savePair, hasDraft, sourceText, exportCsv,
    catalog, ...planning,
    connect, choose, disconnect, forgetSpreadsheet, refresh, save, draftFor, changeDraft, discardDraft, answerConfirm,
  };
}
export type FinanceStore = ReturnType<typeof createFinanceStore>;
