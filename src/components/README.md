# Components

Presentational Solid components for the Finance dashboard. Each takes the `store` created by [finance-store.ts](../finance-store.ts) and holds no session or Sheets logic.

- [TopBar.tsx](TopBar.tsx) is the brand, connection status, language and account actions.
- [SetupCard.tsx](SetupCard.tsx) is the sign-in and spreadsheet selection card.
- [SummaryGrid.tsx](SummaryGrid.tsx) shows income, expenses, net balance and the transaction count.
- [MonthlyChart.tsx](MonthlyChart.tsx) is the monthly bar chart with a screen-reader table.
- [Filters.tsx](Filters.tsx) holds the search and the month, category and account filters.
- [TransactionList.tsx](TransactionList.tsx) is the phone list and [TransactionTable.tsx](TransactionTable.tsx) the desktop table.
- [BottomNav.tsx](BottomNav.tsx) is the phone navigation.
- [ConfirmDialog.tsx](ConfirmDialog.tsx) asks before the `ajustes` tab is created.

Return to the [source overview](../README.md).
