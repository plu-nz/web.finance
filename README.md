# Finance

Finance is a private personal-finance dashboard that reads transactions from the user's own Google Sheet and records category changes in that sheet. It is a PLUNZ product built for a personal workbook, not a financial account aggregator.

## Privacy and Google Sheets

The app is a browser-only SPA. Google Identity Services signs the user in, then Google Picker lets them select one spreadsheet. Finance requests the `drive.file` scope, which grants access to the file selected through Picker. Spreadsheet rows remain in memory only and are never persisted. The access token (`drive.file` scope, valid for at most one hour) is kept in memory and in this tab's `sessionStorage` so a page reload does not require signing in again; it is removed on disconnect, expiry, or **Forget spreadsheet**, and closing the tab discards it. The app does not send either to a PLUNZ server. The file ID and name may be kept in local storage when the user chooses **Remember this spreadsheet** (checked by default); **Forget spreadsheet** removes them. A non-secret marker that this browser already granted access is also kept, so returning users are not asked for consent again. When the stored token has expired, the setup card shows **Continue**, which renews access with one click and loads the remembered spreadsheet. Tokens are never written to `localStorage`.

For setup, enable the Google Sheets API, Google Drive API, and Google Picker API in one Google Cloud project. Configure the OAuth consent screen, create a Web application OAuth client, and add `http://localhost:5173` and `https://finance.plu.nz` as authorized JavaScript origins. Create an API key and restrict it to the Google Picker and Google Drive APIs. The key is used only by Picker; Sheets and Drive calls use the OAuth access token, not the key. Add the local app origin, production app origin, and `https://docs.google.com/*` to its website restrictions. Get the Cloud project number for the Picker app ID. Put the OAuth client ID, API key, and project number in `.env.local` as `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_API_KEY`, and `VITE_GOOGLE_APP_ID`. These browser values are public; never add a client secret.

Google classifies `drive.file` as a non-sensitive, per-file scope. While the OAuth app is in Testing, add the Google account as a test user. See Google's [Sheets scope list](https://developers.google.com/workspace/sheets/api/scopes?hl=en), [Drive scope guide](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), and [Picker setup](https://developers.google.com/workspace/drive/picker/guides/web-picker?hl=en). The app expects `classificado` columns A:M and `ajustes` columns A:E, matching the workbook template documented below. It displays signed numeric amounts without a currency symbol because the `classificado` tab does not contain a currency column.

## Features

- Entry, expense, net-balance, and transaction-count summary.
- Monthly entry and expense chart.
- Search and filters by month, category, and account.
- Category and group edits appended to `ajustes` (raw values, so text is never interpreted as a formula), with the newest change taking effect.
- Silent token renewal before expiry and after an HTTP 401, with a clear sign-in prompt only when that fails.
- Below 650px the app is a three-tab phone layout (Overview, Transactions, Settings) with a compact header, a net balance hero, compact transaction rows grouped by day, a bottom sheet to edit a category and group, and a filter sheet with removable chips. Transactions load in batches of 50. Wider screens keep the single page with an editable table. Both have a text alternative for the monthly chart.
- English, Portuguese, and Spanish interface with the shared PLUNZ language preference.
- Installable mobile-first PWA. Only static app assets are cached; spreadsheet responses are requested with `cache: no-store` and are not persisted.

## Workbook format

The `classificado` sheet needs these header names in columns A:M: `Transaction ID`, `Data`, `Mês (AAAA-MM)`, `Banco/Conexão`, `Descrição`, `Tipo Original`, `Operation Type`, `Contraparte`, `Documento`, `Cartão/Fatura`, `Valor com Sinal`, `Grupo`, `Categoria`.

The `ajustes` sheet needs `transaction_id`, `categoria`, `grupo`, `motivo`, and `criado_em` in columns A:E. If the tab is missing, reading treats it as empty. On the first save, Finance asks for confirmation, then creates the tab with those headers and appends the change.

Only `Transaction ID`, `Data`, `Valor com Sinal`, `Grupo`, and `Categoria` are required; the app reports any of them that is missing instead of showing empty rows.

### Errors

- Google sign-in closed, blocked, or rejected: sign-in messages, separate from sheet errors.
- HTTP 401: access expired. Finance tries one silent renewal, then asks the user to sign in again.
- HTTP 403 or 404: the file is not available to this app, for example a remembered file on a device that never selected it through Picker. Choose the file again with Picker.
- Missing `classificado` tab or required headers: the message names what is missing.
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
