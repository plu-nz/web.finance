# Source

- [App.tsx](App.tsx) composes the dashboard: the desktop page, or the phone header, tab views and bottom navigation.
- [finance-store.ts](finance-store.ts) owns Google OAuth, Picker, the token session, Sheets loading and saving, filters, drafts and notices.
- [transactions.ts](transactions.ts) holds the pure filtering, totals, monthly series, day grouping and pagination helpers; [transactions.test.ts](transactions.test.ts) covers them.
- [edits.ts](edits.ts) holds the category dropdown options and the group of a chosen category; [edits.test.ts](edits.test.ts) covers them and the signed spending totals. [leftover-columns.test.ts](leftover-columns.test.ts) covers sheets written by an earlier version.
- [cards.ts](cards.ts) keeps card bill payments out of the totals and turns card refunds into negative spending; [cards.test.ts](cards.test.ts) covers it.
- [period.ts](period.ts) holds the period presets and inclusive range math; [period.test.ts](period.test.ts) covers month, year and leap-year boundaries.
- [budgets.ts](budgets.ts) parses `orcamentos` (last row per category wins, a blank limit removes it) and computes monthly progress and the month-end projection; [budgets-store.ts](budgets-store.ts) holds the budgets signal and saves them, asking before the tab is created; [budgets.test.ts](budgets.test.ts) covers them.
- [recurring.ts](recurring.ts) detects monthly charges and price changes; [recurring.test.ts](recurring.test.ts) covers it.
- [installments.ts](installments.ts) projects the remaining installments into future months and cards; [installments.test.ts](installments.test.ts) covers it; [planning-sheets.test.ts](planning-sheets.test.ts) covers the `orcamentos` request bodies and parsing.
- [styles/](styles/README.md) holds feature stylesheets next to `style.css`.
- [chart-nav.ts](chart-nav.ts) picks the month a keyboard key moves to in the monthly chart and the views of the Overview chart tabs; [chart-nav.test.ts](chart-nav.test.ts) covers it.
- [format.ts](format.ts) formats numbers and months for the active locale, and dates as `dd/mm/yyyy`; [format.test.ts](format.test.ts) covers it.
- [components/](components/README.md) holds the presentational components, including the phone sheets and tabs.
- [sheets.ts](sheets.ts) detects the workbook layout, maps `transacoes` (or legacy `classificado`) to transactions and calls the Google Sheets REST API; [classify.ts](classify.ts) classifies transactions from `ajustes`, `regras`, `pessoas` and the fallback; [cells.ts](cells.ts) normalizes raw cell values; [colors.ts](colors.ts) validates bank colors and adjusts their contrast; [workbook.test.ts](workbook.test.ts) covers them.
- [rules.ts](rules.ts) picks the priority and builds the `regras` row for a rule created from a correction; [review.ts](review.ts) finds rows to review and suggests from history; [export.ts](export.ts) builds the CSV export; [classification.test.ts](classification.test.ts) covers them with source attribution and the write requests.
- [session.ts](session.ts) keeps the short-lived access token in this tab's `sessionStorage`; [session.test.ts](session.test.ts) covers it.
- [sheets.test.ts](sheets.test.ts) covers sheet parsing, error mapping, and request shapes with Vitest.
- [transfers.ts](transfers.ts) pairs the two sides of a transfer between own accounts, builds the list lines and limits what a pair may be classified as; [transfers.test.ts](transfers.test.ts) covers it.
- [account-name.ts](account-name.ts) picks the name and color a row or a transfer side shows for its account; [account-name.test.ts](account-name.test.ts) covers it.
- [details.ts](details.ts) lists the transaction fields the details sheet shows; [details.test.ts](details.test.ts) covers it.
- [locale.ts](locale.ts) contains localized product copy and system-language detection.
- [locale-preference.ts](locale-preference.ts) reads and writes the shared PLUNZ locale cookie and local fallback.
- [insights.ts](insights.ts) holds the pure Overview insight math (category totals, comparisons with the previous and the three earlier equal-length periods, reserve and invested nets, bank breakdown, daily heatmap, top recipients and money flow, with its layout and its top-to-bottom steps); [insights-store.ts](insights-store.ts) derives them from the filters; [insights-format.ts](insights-format.ts) formats percentages, deltas and unsigned amounts; [insights.test.ts](insights.test.ts) covers them.
- [style.css](style.css) contains responsive Finance styles layered over the shared Tinta design system.
- [main.tsx](main.tsx) mounts the SolidJS application.
- [env.d.ts](env.d.ts) defines Vite environment and Google Identity Services browser types.

Return to the [product overview](../README.md).
