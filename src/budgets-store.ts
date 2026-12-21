import { createSignal } from 'solid-js';
import { SheetsError, createBudgetsSheet, saveBudget, type SheetSettings } from './sheets';
import type { Budgets } from './budgets';
import type { NoticeKind } from './finance-store';
import type { useLocale } from './locale';

interface Deps {
  t: ReturnType<typeof useLocale>['t'];
  /** Runs a Sheets call with a fresh token (finance-store `authed`). */
  authed: <T>(run: (settings: SheetSettings) => Promise<T>) => Promise<T>;
  hasSettings: () => boolean;
  authExpired: () => void;
  showNotice: (text: string, kind?: NoticeKind) => void;
  reportSheetError: (error: unknown, fallback: 'loadError' | 'saveError') => void;
}

/** Monthly budgets from `orcamentos`, and saving them. Create it once inside the finance store. */
export function createBudgets(deps: Deps) {
  const [budgets, setBudgets] = createSignal<Budgets>(new Map());
  const [saving, setSaving] = createSignal(false);
  const [createOpen, setCreateOpen] = createSignal(false);
  let createResolve: ((accepted: boolean) => void) | null = null;

  const askCreate = () => new Promise<boolean>((resolve) => { createResolve = resolve; setCreateOpen(true); });
  /** Called by the dialog when it closes, whatever the reason. */
  function answerCreate(accepted: boolean) {
    setCreateOpen(false);
    createResolve?.(accepted); createResolve = null;
  }

  /** Sets (or, with a null limit, removes) the monthly limit of a category. Resolves true when it was written. */
  async function saveLimit(category: string, limit: number | null): Promise<boolean> {
    const name = category.trim();
    if (!name) return false;
    if (!deps.hasSettings()) { deps.authExpired(); return false; }
    setSaving(true);
    try {
      let created = false;
      try {
        await deps.authed((settings) => saveBudget(settings, name, limit));
      } catch (error) {
        if (!(error instanceof SheetsError) || error.code !== 'MISSING_BUDGETS_SHEET') throw error;
        if (!(await askCreate())) { deps.showNotice(deps.t('budgetCreateDeclined'), 'info'); return false; }
        await deps.authed(async (settings) => { await createBudgetsSheet(settings); await saveBudget(settings, name, limit); });
        created = true;
      }
      setBudgets((current) => {
        const next = new Map(current);
        if (limit && limit > 0) next.set(name.toLowerCase(), { category: name, limit }); else next.delete(name.toLowerCase());
        return next;
      });
      deps.showNotice(created ? deps.t('budgetCreated') : deps.t(limit ? 'budgetSaved' : 'budgetRemoved'), 'success');
      return true;
    } catch (error) { deps.reportSheetError(error, 'saveError'); return false; }
    finally { setSaving(false); }
  }

  return { budgets, setBudgets, budgetSaving: saving, budgetCreateOpen: createOpen, answerBudgetCreate: answerCreate, saveBudgetLimit: saveLimit };
}
