# PalletLedger — UI

React + TypeScript frontend for **PalletLedger**, a warehouse management system (take-home assessment), with the Playwright end-to-end suite.

> **Status:** starter scaffold. Commands below are final; features are in progress. This README will become the primary project documentation (links to the API repo, hosted URLs, `DESIGN.md`, `AI_USAGE.md`, test results).

## Requirements

- Node.js **22.12+** (developed on 22.16)
- The API running locally (see the API repository's README)

## Commands

```bash
npm install
npm start                      # dev server; honours HOST and PORT (default 127.0.0.1:5173)
npx playwright install chromium
npm test                       # Playwright, Chromium, non-interactive
```

## Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `VITE_API_BASE_URL` / `API_BASE_URL` / `REACT_APP_API_BASE_URL` | API location (first one set wins) | `http://127.0.0.1:8000` |
| `HOST`, `PORT` | Dev server address | `127.0.0.1`, `5173` |
| `UI_BASE_URL` / `BASE_URL` | Target for Playwright | `http://127.0.0.1:5173` |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Full JSON report path | `test-results/results.json` |
| `EVAL_*_USERNAME` / `EVAL_*_PASSWORD` | Demo credentials used by tests | — |

Playwright does **not** start servers (no `webServer` block); start the API and UI first.

## Scaffolding attribution

Created with `npm create vite@latest` (`react-ts` template). Everything else is written for this assessment.
