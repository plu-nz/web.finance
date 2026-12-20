# Finance agent instructions

Read this file and `README.md` before changing the product. For shared behavior, also read the PLUNZ architecture, localization, package-manager, and mobile-first decisions in `~/Plunz/decisions/`.

## Architecture

- `src/App.tsx` owns the dashboard UI and temporary browser state.
- `src/sheets.ts` maps the workbook's `classificado` and `ajustes` tabs to typed transactions and appends category adjustments through the Google Sheets API.
- `src/locale.ts` and `src/locale-preference.ts` own English, Portuguese, Spanish, system-language selection, and the shared PLUNZ locale cookie.
- `src/style.css` contains responsive product styles layered over the pinned `@plunz/storybook` styles.
- `public/` contains product icons. Vite generates the PWA manifest and service worker.
- Google OAuth runs in the browser with Google Identity Services. Google Picker selects the spreadsheet, with the `drive.file` scope limited to that selected file. The access token and financial rows stay in memory and are cleared on disconnect or expiry. Do not persist, log, or service-worker-cache tokens or spreadsheet values.

## Conventions and dependencies

- Write repository content and source code in English. Localize all user-facing text in English, Portuguese, and Spanish.
- Use pnpm only. Commit `pnpm-lock.yaml`; do not add npm, yarn, or Bun lockfiles.
- Keep the frontend static and avoid a server or database unless a documented product need requires one.
- Keep monetary values numeric and do not infer or display a currency symbol: the `classificado` tab does not include a currency column.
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
