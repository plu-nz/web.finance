# Finance

Finance is a private personal-finance dashboard that reads transactions from the user's own Google Sheet and records category changes in that sheet. It is a PLUNZ product built for a personal workbook, not a financial account aggregator.

## Privacy and Google Sheets

The app is a browser-only SPA. Google Identity Services signs the user in, then Google Picker lets them select one spreadsheet. Finance requests the `drive.file` scope, which grants access to the file selected through Picker. Spreadsheet rows remain in memory only and are never persisted. The access token (`drive.file` scope, valid for at most one hour) is kept in memory and in this tab's `sessionStorage` so a page reload does not require signing in again; it is removed on disconnect, expiry, or **Forget spreadsheet**, and closing the tab discards it. The app does not send either to a PLUNZ server. The file ID and name may be kept in local storage when the user chooses **Remember this spreadsheet** (checked by default); **Forget spreadsheet** removes them. A non-secret marker that this browser already granted access is also kept, so returning users are not asked for consent again. When the stored token has expired, the setup card shows **Continue**, which renews access with one click and loads the remembered spreadsheet. Tokens are never written to `localStorage`.

For setup, enable the Google Sheets API, Google Drive API, and Google Picker API in one Google Cloud project. Configure the OAuth consent screen, create a Web application OAuth client, and add `http://localhost:5173` and `https://finance.plu.nz` as authorized JavaScript origins. Create an API key and restrict it to the Google Picker and Google Drive APIs. The key is used only by Picker; Sheets and Drive calls use the OAuth access token, not the key. Add the local app origin, production app origin, and `https://docs.google.com/*` to its website restrictions. Get the Cloud project number for the Picker app ID. Put the OAuth client ID, API key, and project number in `.env.local` as `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_API_KEY`, and `VITE_GOOGLE_APP_ID`. These browser values are public; never add a client secret.

Google classifies `drive.file` as a non-sensitive, per-file scope. While the OAuth app is in Testing, add the Google account as a test user. See Google's [Sheets scope list](https://developers.google.com/workspace/sheets/api/scopes?hl=en), [Drive scope guide](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), and [Picker setup](https://developers.google.com/workspace/drive/picker/guides/web-picker?hl=en). The app reads the workbook layout documented below. It displays signed numeric amounts without a currency symbol because the workbook has no currency column.

## Features

- Entry, expense and net-balance summary.
- Amounts have no + or − sign; color tells them apart (green for income, red for spending, green again when refunds exceed the purchases, red for a negative balance), with hidden words for assistive technology. Savings and investments, which use one color, keep − when money was taken out. Percent changes and the CSV export keep their signs.
- Monthly entry and expense chart.
- Overview insights, all following the period, bank (one or several), search filters: income, expense, savings, investment and net cards with change against the previous period and the average of the three before it (shown when the history reaches back far enough); spending by category (tap one to open its transactions); and spending by bank and account. The category list ignores the category filter so every category stays visible.
- Charts under the summary cards, one at a time behind tabs (Monthly first; the choice is kept in memory only): the monthly chart, spending by category, spending by bank, a daily spending heatmap, the ten recipients of the most money and a money-flow diagram. Spending is always net of refunds and never includes own transfers or paired card bill payments, so the figures agree with the summary cards. A category or recipient that refunds leave at or below zero gets no bar, rank or link, and a day gets no heat; its value stays in the totals (refunds beyond purchases are shown on their own). The heatmap covers at most 12 months. The heatmap and the flow diagram have table alternatives. Below 650px the flow reads top to bottom instead, with no sideways scrolling: what came in, the total, then where it went with each group's categories, every bar on the same scale.
- Full dates are shown as `dd/mm/yyyy` in every language; the CSV export keeps `yyyy-mm-dd`.
- A global period filter: presets for 7 days, 30 days (the default), this month, last month, 90 days, this year and all, plus custom From and To dates. Ranges are inclusive and use local calendar days. It applies to the totals, the transaction list and the counts; the monthly chart ignores it but respects the other filters. The period is kept in memory only. Search, category and bank filters sit beside it, and bank names are drawn in their institution color.
- A global bank filter: all banks by default, or any selection of banks, from the phone header or the desktop period panel; it narrows the Overview and the Transactions list alike.
- Classification: every category shows why it was chosen (adjustment, rule, CNAE, person or fallback). A "To review" filter and a count on the Transactions tab list fallback rows, with a suggestion from the history; an edit can also create a `regras` row (by description, merchant or document) so similar rows are reclassified at once, and several transactions can be classified in one write. The list exports to CSV.
- Categories are chosen from a dropdown, never typed: the `categorias` catalog in `ordem` (without the tab, the categories in use), keeping a current value it does not list. Choosing a category also sets its group, which stays editable.
- Planning tab: monthly budgets per category (`orcamentos`) with progress and a month-end projection, recurring charges and subscriptions detected in the history (price changes flagged), and installments plus open card bills (by `fatura_vencimento`) projected into the coming months.
- Category and group edits appended to `ajustes` (raw values, so text is never interpreted as a formula), with the newest row taking effect.
- Silent token renewal before expiry and after an HTTP 401, with a clear sign-in prompt only when that fails.
- A transfer between your own accounts, including a card bill payment, shows as one line, described as "Transfer between accounts" (or "Card bill payment") with "Bank A → Bank B" (account labels within one bank) as its bank and a blue amount, without a sign. A card bill payment has an orange amount and is named by bank (an account with its own color keeps its `apelido`), on both sides even when it is the same bank. Two sides are paired when both are classified `Entre contas` with the same category (`Transferências` on the same day, or `Fatura` at most 3 days apart; the earlier names `Entre minhas contas` and `Fatura de cartão` also work), the same amount and different accounts. Its dialog shows both transactions; one editor classifies both, offering only choices that are neither income nor spending, and either side can be edited alone. This is display only: totals, charts, the sheet and the CSV export keep one entry per transaction.
- Below 650px the app is a four-tab phone layout (Overview, Transactions, Planning, Settings) with a compact header, a net balance hero, compact transaction rows grouped by day, a bottom sheet with a transaction's details and its category and group, and a filter sheet with removable chips. Transactions load in batches of 50. Wider screens keep the single page with a read-only table, where clicking a row or its name opens the same details and editing in a dialog. Both have a text alternative for the monthly chart.
- English, Portuguese, and Spanish interface with the shared PLUNZ language preference.
- Installable mobile-first PWA. Only static app assets are cached; spreadsheet responses are requested with `cache: no-store` and are not persisted.

## Workbook format

Finance detects the layout from the tab titles. If `transacoes` and `contas` exist it uses the workbook layout (preferred); otherwise, if `classificado` exists, it uses the legacy layout; otherwise it reports which tabs are expected. All tabs are read in one `values:batchGet` request with unformatted values and serial dates.

### Workbook layout (preferred)
- `transacoes` (A:S): `transaction_id`, `account_id`, `data`, `valor` (signed), `sentido` (`INFLOW`/`OUTFLOW`), `descricao`, `categoria_belvo`, `subcategoria_belvo`, `operation_type`, `documento_contraparte`, `fatura_id`, `status`, `transacted_at`, `mcc`, `cartao_final`, `parcela`, `total_parcelas`, `estabelecimento` (merchant name), `fatura_vencimento` (card bill due date, `YYYY-MM-DD`). Documents (`documento_contraparte`, `pessoas.documento`, `empresas.cnpj`) must be text so leading zeros survive; they are compared by digits. Only `transaction_id`, `data` and `valor` are required; rows without a `transaction_id` are skipped.
- `contas` (A:I): `account_id`, `connection_id`, `apelido`, ... The bank of a transaction is `instituicoes.nome` through `account_id`, then `connection_id`; without it the `apelido` is used. The `apelido` is also shown next to the bank, when it differs, in the transaction dialog. An optional `cor_escura` column (`#RRGGBB`, lightened like the bank color when needed) gives one account its own color: a row of an account that has both a color and an `apelido` is named by the `apelido` in that color instead of by the bank. In a transfer within one bank each side is named by its `apelido`. The bank filter, totals and CSV still go by the bank.
- `instituicoes` (A:F): `connection_id`, `nome`, `cor_clara`, `cor_escura`, `ativa`, `obs`. Bank names are drawn in `cor_escura` (only `#RGB`/`#RRGGBB` are accepted) and lightened until they reach a 4.5:1 contrast on the dark surfaces. A missing tab or color leaves the name uncolored.
- `categorias` (A:E): `categoria`, `grupo`, `conta_no_resumo` (`sim`/`não`), `ordem`, `obs`. They feed the category dropdowns and group choices, and income, expenses and net exclude categories marked `não`. Without the tab, or for categories it does not list, totals fall back to the groups (`Entrada` is income; `Gasto` and `Compra no cartão` are spending).
- `regras` (A:I): `prioridade`, `campo`, `operador`, `valor`, `categoria`, `grupo`, `tipo`, `ativa`, `obs`; `pessoas` (A:E): `documento`, `nome`, `relacao`, `categoria_padrao`, `obs`; `empresas` (A:F): `cnpj`, `razao_social`, `cnae_principal`, ...; `cnae_categoria` (A:D): `prefixo_cnae`, `descricao`, `categoria`, `grupo`.
- `orcamentos` (A:C, optional): `categoria`, `limite`, `criado_em`. Rows are only appended; the last row of a category wins and a blank limit removes it. Finance creates the tab, after confirmation, when the first budget is saved.
- `ajustes` (A:E): as below.
- `contas.tipo` = `cartão` marks a card account (see [Card accounts](#card-accounts)).

#### Classification order
1. `ajustes`: the newest row for the transaction wins. A row with a blank `categoria` and `grupo` is ignored.
2. `regras` (including the rules Finance appends from a correction, with `tipo` = `Finance`) with `ativa` = `sim`, by ascending `prioridade`; the first match wins. `campo` is a `transacoes` column and `operador` is `igual` (numbers and text compared normalized: no decimals, punctuation or leading zeros, case-insensitive), `regex` (case-insensitive; an invalid pattern skips the rule) or `começa com`. The `cnae` rule looks up `documento_contraparte` in `empresas.cnpj`, takes its `cnae_principal` and picks the longest matching `cnae_categoria.prefixo_cnae`. The `cnae` and `(qualquer)` rows are recognized by `campo` and read from the cells after it, so shifted cells are tolerated.
3. `pessoas.categoria_padrao` by `documento_contraparte`.
4. The `(qualquer)` fallback rule.

A value written `A / B` in `categoria` or `grupo` means `A` for outflows and `B` for inflows. A rule without `grupo` takes it from `categorias`. When the result belongs to the `Reserva` group and the transaction is an inflow, the `Reserva` category whose name starts with `Retirado` is used instead.

### Card accounts
Workbook layout only. Card spending counts by purchase, so bill payments stay out of the totals. An `ajustes` row with a category or group always wins.

- **Purchase** (outflow on a card): spending.
- **Payment received** (card inflow with `PAGAMENTO_FATURA`, or `PAGAMENTO` described as a bill payment): never income or spending.
- **Payment made** (outflow on another account with `PAGAMENTO_FATURA`, category `Fatura` (or the earlier `Fatura de cartão`), or a bill-payment description): out of the totals when its purchases are in the workbook, that is, it pairs with a received payment of the same amount within 5 days (one to one, any bank), or a card of the same `connection_id` has a purchase in the 62 days before it. Otherwise it stays spending as `Fatura`. A category with `conta_no_resumo` = `não` is not counted either way.
- **Refund** (any other card inflow that the rules left as the fallback, as income or in a spending group): negative spending on its own date. It copies category and group from the latest purchase of the same amount on that card (same merchant first, each purchase once, installments never). Without one it is classified like an outflow, and flagged for review if only the fallback applies.
- **Cashback and points**: neither income nor spending.

- **Bank account refund** (inflow on another account described as `Reembolso`, `Devolução` or `Estorno` of a `compra`, `transferência` or `Pix`, that the rules left as the fallback, as income or in a spending group): negative spending on its own date. It copies the latest payment of the same amount on that account in the 90 days before it (each payment once, same `documento_contraparte` when both have one), or else a larger payment to the same document, for partial refunds. Without one it is classified like an outflow. An inflow described as `Transferência enviada` or `Pix enviado` is a refund only when such a payment exists.

Other inflows on other accounts are never touched. Excluded rows are in `Entre contas`, and each row says why.

### Legacy layout
The `classificado` sheet needs these header names in columns A:M: `Transaction ID`, `Data`, `Mês (AAAA-MM)`, `Banco/Conexão`, `Descrição`, `Tipo Original`, `Operation Type`, `Contraparte`, `Documento`, `Cartão/Fatura`, `Valor com Sinal`, `Grupo`, `Categoria`.

The `ajustes` sheet needs `transaction_id`, `categoria`, `grupo`, `motivo`, and `criado_em` in columns A:E. If the tab is missing, reading treats it as empty. On the first save, Finance asks for confirmation, then creates the tab with those headers and appends the change.

A `natureza` column left in `ajustes`, `regras` or `categorias` by an earlier version is ignored and never written.

Only `Transaction ID`, `Data`, `Valor com Sinal`, `Grupo`, and `Categoria` are required; the app reports any of them that is missing instead of showing empty rows.

### Errors

- Google sign-in closed, blocked, or rejected: sign-in messages, separate from sheet errors.
- HTTP 401: access expired. Finance tries one silent renewal, then asks the user to sign in again.
- HTTP 403 or 404: the file is not available to this app, for example a remembered file on a device that never selected it through Picker. Choose the file again with Picker.
- Neither `transacoes` and `contas` nor `classificado` present, or required headers missing: the message names what is missing.
- Anything else: a generic read or save message.

## Development

Requires Node.js 22 or newer and pnpm 12.

```sh
cp .env.example .env.local
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:5173`. For a production build, run `pnpm build`; `pnpm preview` serves it locally.

## Continuous deployment

GitHub Actions runs the shared PLUNZ pnpm integration workflow for pull requests and pushes to `main`. The deploy workflow calls the shared static-assets workflow in `ops.workflows` and publishes the built SPA to Cloudflare Workers on pushes to `main` and manual dispatch.

The repository uses the organization secret `CLOUDFLARE_API_TOKEN` for Cloudflare access. Add the public browser settings `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_API_KEY`, and `VITE_GOOGLE_APP_ID` as GitHub repository variables. The app bundle necessarily contains these browser values; never add an OAuth client secret, `.env.local`, or spreadsheet data to Git.

See [source](src/README.md), [public assets](public/README.md), and [agent instructions](AGENTS.md).
