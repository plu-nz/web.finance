# Source

- [App.tsx](App.tsx) implements the dashboard, Google OAuth and Picker flow, filters, and category editing UI.
- [sheets.ts](sheets.ts) parses `classificado` and `ajustes` values and calls the Google Sheets REST API.
- [session.ts](session.ts) keeps the short-lived access token in this tab's `sessionStorage`; [session.test.ts](session.test.ts) covers it.
- [sheets.test.ts](sheets.test.ts) covers sheet parsing, error mapping, and request shapes with Vitest.
- [locale.ts](locale.ts) contains localized product copy and system-language detection.
- [locale-preference.ts](locale-preference.ts) reads and writes the shared PLUNZ locale cookie and local fallback.
- [style.css](style.css) contains responsive Finance styles layered over the shared Tinta design system.
- [main.tsx](main.tsx) mounts the SolidJS application.
- [env.d.ts](env.d.ts) defines Vite environment and Google Identity Services browser types.

Return to the [product overview](../README.md).
