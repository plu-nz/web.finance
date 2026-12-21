# Components

Presentational Solid components for the Finance dashboard. Each takes the `store` created by [finance-store.ts](../finance-store.ts) and holds no session or Sheets logic.

- [TopBar.tsx](TopBar.tsx) is the brand, connection status, language and account actions.
- [SetupCard.tsx](SetupCard.tsx) is the sign-in and spreadsheet selection card.
- [SummaryGrid.tsx](SummaryGrid.tsx) shows income, expenses, net balance and the transaction count.
- [MonthlyChart.tsx](MonthlyChart.tsx) is the monthly bar chart: each month is a button in a roving-tabindex group (arrows, Home and End move the selection) with its totals in the accessible name, plus a visible detail line for the selected month.
- [Filters.tsx](Filters.tsx) holds the desktop inline filters and the phone `FilterBar` (search, filter button, removable chips, filter sheet).
- [TransactionList.tsx](TransactionList.tsx) is the phone list, grouped by day, and [TransactionTable.tsx](TransactionTable.tsx) the desktop table.
- [LoadMore.tsx](LoadMore.tsx) reveals the next batch of 50 transactions.
- [Sheet.tsx](Sheet.tsx) is a modal bottom sheet on the native dialog element that follows the on-screen keyboard; [EditSheet.tsx](EditSheet.tsx) uses it to edit a transaction's category and group.
- [BottomNav.tsx](BottomNav.tsx) is the phone navigation between Overview, Transactions, and Settings; [SettingsView.tsx](SettingsView.tsx) is the Settings tab.
- [ConfirmDialog.tsx](ConfirmDialog.tsx) asks before the `ajustes` tab is created.

Return to the [source overview](../README.md).
