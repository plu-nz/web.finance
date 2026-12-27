# Finance agent instructions

Read this file and `README.md` before changing the product. For shared behavior, also read the PLUNZ architecture, localization, package-manager, and mobile-first decisions in `~/Plunz/decisions/`.

## Architecture

- `src/App.tsx` composes the dashboard: the desktop page (650px and wider) or the phone header, tab views, and bottom navigation.
- `src/finance-store.ts` owns Google OAuth, Picker, the token session, Sheets loading and saving, filters, drafts, and notices. Components in `src/components/` take its `store` and hold no session or Sheets logic.
- `src/transactions.ts` and `src/format.ts` hold the pure, tested filtering, totals, grouping, pagination, and formatting helpers.
- `src/sheets.ts` detects the workbook layout (`transacoes` and `contas`, or legacy `classificado`), reads the tabs in one batch, maps them to typed transactions and appends category and nature adjustments through the Google Sheets API. `src/classify.ts` is the pure classification engine (ajustes, regras, pessoas, fallback), `src/cells.ts` normalizes raw cells and `src/colors.ts` validates bank colors and enforces contrast.
- `src/nature.ts` parses the optional `natureza` column and its defaults, `src/cards.ts` applies the card-account rules (bill payments, refunds, cashback) in `parseWorkbook`, and `src/edits.ts` decides what an edit writes. All are pure and tested. The resolution order and the card rules are in `README.md`; keep them there and in the tests.
- Sum spending with `spendingOf` (`src/transactions.ts`), never `Math.abs(amount)`: a card refund is negative. Recurring and installment detection skip refunds.
- Writes never require the `natureza` column unless a nature is saved; adding its header needs the user's confirmation and writes that one cell only.
- A transaction has one model: `document` (counterparty document), `counterparty` (display name from `empresas`/`pessoas`), `merchant`, `billDue`, `accountId`, `cardFinal`, `installment`, `nature`, `refund`, `source` and `review`, all mapped in `parseWorkbook`. After a rule or adjustment is saved, `parseWorkbook` runs again on the kept raw tabs so no field is lost.
- `src/locale.ts` and `src/locale-preference.ts` own English, Portuguese, Spanish, system-language selection, and the shared PLUNZ locale cookie.
- `src/style.css` contains responsive product styles layered over the pinned `@plunz/storybook` styles.
- `public/` contains product icons. Vite generates the PWA manifest and service worker.
- Google OAuth runs in the browser with Google Identity Services. Google Picker selects the spreadsheet, with the `drive.file` scope limited to that selected file. Financial rows stay in memory only and are never persisted. The access token is kept in memory and in this tab's `sessionStorage` (`src/session.ts`) until it expires (at most one hour), and is removed on disconnect, expiry, or forgetting the spreadsheet. Never put the token in `localStorage`, log it, or service-worker-cache tokens or spreadsheet values.

## Conventions and dependencies

- Write repository content and source code in English. Localize all user-facing text in English, Portuguese, and Spanish.
- Use pnpm only. Commit `pnpm-lock.yaml`; do not add npm, yarn, or Bun lockfiles.
- Keep the frontend static and avoid a server or database unless a documented product need requires one.
- Keep monetary values numeric and do not infer or display a currency symbol: the workbook does not include a currency column.
- Keep each directory indexed by a `README.md`.
- Follow nearby Solid 2 conventions. Before editing Solid code, read `node_modules/solid-js/CHEATSHEET.md`.
- Do not add a Google OAuth client secret to this app. The OAuth client ID, Picker API key, and Cloud project number are public browser configuration in `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_API_KEY`, and `VITE_GOOGLE_APP_ID`.

## Commands and completion checks

- Install: `pnpm install --frozen-lockfile`.
- Develop: `pnpm dev`.
- Check and build: `pnpm build`.
- Test: `pnpm test`.
- Before completion, check TypeScript and production build, keyboard and screen-reader use, a 320px phone layout, locale selection, OAuth consent and expiry, category writes, and that no financial data or token enters storage or the service-worker cache.
- Do not deploy or publish without the user's authorization.
