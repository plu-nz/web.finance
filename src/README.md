# Source

- [App.tsx](App.tsx) composes the dashboard: the desktop page, or the phone header, tab views and bottom navigation.
- [finance-store.ts](finance-store.ts) owns Google OAuth, Picker, the token session, Sheets loading and saving, filters, drafts and notices.
- [transactions.ts](transactions.ts) holds the pure filtering, totals, monthly series, day grouping and pagination helpers; [transactions.test.ts](transactions.test.ts) covers them.
- [period.ts](period.ts) holds the period presets and inclusive range math; [period.test.ts](period.test.ts) covers month, year and leap-year boundaries.
- [chart-nav.ts](chart-nav.ts) picks the month a keyboard key moves to in the monthly chart; [chart-nav.test.ts](chart-nav.test.ts) covers it.
- [format.ts](format.ts) formats numbers, dates and months for the active locale; [format.test.ts](format.test.ts) covers it.
- [components/](components/README.md) holds the presentational components, including the phone sheets and tabs.
- [sheets.ts](sheets.ts) detects the workbook layout, maps `transacoes` (or legacy `classificado`) to transactions and calls the Google Sheets REST API; [classify.ts](classify.ts) classifies transactions from `ajustes`, `regras`, `pessoas` and the fallback; [cells.ts](cells.ts) normalizes raw cell values; [colors.ts](colors.ts) validates bank colors and adjusts their contrast; [workbook.test.ts](workbook.test.ts) covers them.
- [session.ts](session.ts) keeps the short-lived access token in this tab's `sessionStorage`; [session.test.ts](session.test.ts) covers it.
- [sheets.test.ts](sheets.test.ts) covers sheet parsing, error mapping, and request shapes with Vitest.
- [locale.ts](locale.ts) contains localized product copy and system-language detection.
- [locale-preference.ts](locale-preference.ts) reads and writes the shared PLUNZ locale cookie and local fallback.
- [insights.ts](insights.ts) holds the pure Overview insight math (category totals, comparisons with the previous and the three earlier equal-length periods, reserve and invested nets, the daily heatmap, rankings, bank breakdown and the flow diagram layout); [insights-store.ts](insights-store.ts) derives them from the filters; [insights-format.ts](insights-format.ts) formats deltas and fills localized templates; [insights.test.ts](insights.test.ts) covers them.
- [styles/](styles/README.md) holds CSS that is split out of `style.css`.
- [style.css](style.css) contains responsive Finance styles layered over the shared Tinta design system.
- [main.tsx](main.tsx) mounts the SolidJS application.
- [env.d.ts](env.d.ts) defines Vite environment and Google Identity Services browser types.

Return to the [product overview](../README.md).
