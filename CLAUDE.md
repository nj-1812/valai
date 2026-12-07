# Valai — notes for Claude

Valai is a clickable prototype for tracing money in a UPI fraud case. It has no build step: open `index.html` straight from disk (`file://`) or serve the folder statically.

## Layout

- `*.html` — one page per case step (dashboard, money trail, complaint, requests, statements, website, report). Each loads `js/shell.js` and its own `js/pages/<page>.js`.
- `js/lib/` — the analysis engine (trace, allocation, rules, correlate, sankey, complaint, requests, format). Pure functions that run in both the browser and Node.
- `js/data/` — case data. `case-data.js` turns the raw evidence into the case; `intake-csv.js` is **generated**.
- `data/*.csv` — the source of truth for the evidence.
- `js/i18n.js` — interface strings in Tamil (`ta`), English (`en`) and Tanglish (`tng`).
- `vendor/` — Cytoscape (graph rendering). Don't edit it.
- `tests/` — Node's built-in test runner, with fixtures in `tests/fixtures/`.

## Rules

- **Edit evidence only in `data/*.csv`, then run `npm run embed`.** Never hand-edit `js/data/intake-csv.js`; a test fails if it drifts from the CSVs.
- **Keep raw evidence and analysis separate.** `case-data.js` holds raw evidence only. Flags, link classes and money figures are computed in `js/lib/`. Never invent data: fields the evidence doesn't show stay `null`.
- **No build tools or npm dependencies.** Plain browser JavaScript using the UMD pattern already in the files, so modules work both in `<script>` tags and under `require()`.
- **Add new user-facing text to `js/i18n.js` in all three languages.** Don't hard-code strings in pages.
- **When you change a CSS or JS file, update the `?v=` cache-busting query** on its `<script>`/`<link>` tags in every HTML page.
- This is a real case, so treat names, phone numbers, UPI IDs and UTRs as sensitive. Don't copy them into commit messages, issues or test fixtures. Tests use the demo data in `tests/fixtures/`.

## Commands

- `npm test` — run all tests (Node 18+). Run it before every commit.
- `npm run embed` — regenerate `js/data/intake-csv.js` from `data/*.csv`.
