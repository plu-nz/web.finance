# Components

Presentational Solid components for the Finance dashboard. Each takes the `store` created by [finance-store.ts](../finance-store.ts) and holds no session or Sheets logic.

- [TopBar.tsx](TopBar.tsx) is the brand, connection status, language and account actions.
- [SetupCard.tsx](SetupCard.tsx) is the sign-in and spreadsheet selection card.
- [SummaryGrid.tsx](SummaryGrid.tsx) shows income, expenses, savings, investments and net balance, each with its change against earlier periods ([DeltaChip.tsx](DeltaChip.tsx)).
- [Amount.tsx](Amount.tsx) draws amounts without + or −: color tells the direction and visually hidden words say it to assistive technology.
- [AnalysisTabs.tsx](AnalysisTabs.tsx) is the Overview analysis area: a tab list (arrows, Home and End) that renders one chart at a time. The selected tab lives in the store, so it is kept in memory only.
- [CategoryBreakdown.tsx](CategoryBreakdown.tsx) (tap a category to open its transactions) and [BankBreakdown.tsx](BankBreakdown.tsx) share [BarList.tsx](BarList.tsx) with [TopDestinations.tsx](TopDestinations.tsx), the ten largest recipients net of refunds.
- [SpendingHeatmap.tsx](SpendingHeatmap.tsx) is net spending per day in calendar weeks (arrows move between days), and [FlowChart.tsx](FlowChart.tsx) the money flow as an SVG Sankey diagram, or below 650px as stacked steps of [BarList.tsx](BarList.tsx) bars (came in, total, where it went); the heatmap and the diagram have a table alternative.
- [MonthlyChart.tsx](MonthlyChart.tsx) is the monthly bar chart: each month is a button in a roving-tabindex group (arrows, Home and End move the selection) with income, expenses and invested in the accessible name (the invested segment stacks on the orange expenses), plus a visible detail line for the selected month.
- [Filters.tsx](Filters.tsx) holds the desktop inline filters (search, category), the date range inputs, and the phone `FilterBar` (search, filter button, removable chips, filter sheet with dates and category).
- [PeriodFilter.tsx](PeriodFilter.tsx) is the period pill row (a labelled group of `aria-pressed` buttons), the phone variant with the active range, and the desktop panel with pills, From/To dates and the bank select.
- [TransactionList.tsx](TransactionList.tsx) is the phone list, grouped by day, and [TransactionTable.tsx](TransactionTable.tsx) the read-only desktop table.
- [BankName.tsx](BankName.tsx) draws a bank name in its institution color.
- [BankPicker.tsx](BankPicker.tsx) is the global multi-bank filter: a button (all banks, one bank in its color, or a count) that opens a sheet of checkboxes. It sits in the phone header and in the desktop period panel.
- [LoadMore.tsx](LoadMore.tsx) reveals the next batch of 50 transactions.
- [EditSheet.tsx](EditSheet.tsx) uses the shared `Sheet` from `@plunz/storybook` (a modal bottom sheet that follows the on-screen keyboard; the owner sets `open`) to show a transaction's details and edit its category and group. Phone rows and desktop rows (by click, or the name by keyboard) open it through [edit-opener.ts](edit-opener.ts), which returns focus on close. [TransactionDetails.tsx](TransactionDetails.tsx) lists the fields that have a value ([details.ts](../details.ts)). For a paired transfer ([transfers.ts](../transfers.ts)) the sheet shows [TransferSides.tsx](TransferSides.tsx) with one editor for both, and the list and table draw it as one line with [TransferTitle.tsx](TransferTitle.tsx), described, named for screen readers and given its amount color (blue, or orange for a bill payment) by [transfer-label.ts](transfer-label.ts).
- [ClassifyTools.tsx](ClassifyTools.tsx) holds the "To review" quick filter, the selection mode and the CSV export; [BatchSheet.tsx](BatchSheet.tsx) classifies the selected transactions in one write. [EditSheet.tsx](EditSheet.tsx) also shows why a category was chosen, a history suggestion and the optional rule.
- [ClassifyFields.tsx](ClassifyFields.tsx) holds the category and group dropdown options used by every editor.
- [SettingsView.tsx](SettingsView.tsx) is the Settings tab. The phone navigation between Overview, Transactions, Planning, and Settings is the shared `BottomNav` rendered in [App.tsx](../App.tsx); the review count on the Transactions tab is a small badge added there.
- [PlanningView.tsx](PlanningView.tsx) is the Planning tab (and the desktop section after the transactions): [BudgetsCard.tsx](BudgetsCard.tsx) (monthly limits, progress, and the `Sheet` that edits them), [BudgetCreateDialog.tsx](BudgetCreateDialog.tsx) (asks before `orcamentos` is created), [RecurringCard.tsx](RecurringCard.tsx) and [InstallmentsCard.tsx](InstallmentsCard.tsx).
- [ConfirmDialog.tsx](ConfirmDialog.tsx) asks before the `ajustes` tab is created.

Return to the [source overview](../README.md).
