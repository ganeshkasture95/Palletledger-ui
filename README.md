# PalletLedger

A warehouse management system for a 5×5 pallet floor: a **React + TypeScript** UI (this repository) and a **Django REST Framework** API. Technicians load and unload pallets, auditors inspect occupancy and its 7-day history, and admins manage users. The map shows other users' changes within seconds.

| | |
|---|---|
| **Hosted UI** | https://palletledger-web.vercel.app |
| **Login** | https://palletledger-web.vercel.app/login |
| **Hosted API** | https://palletledger-api.onrender.com (health: `/health/`) |
| UI repository (this) | https://github.com/ganeshkasture95/Palletledger-ui |
| API repository | https://github.com/ganeshkasture95/Palletledger-api · [API setup README](https://github.com/ganeshkasture95/Palletledger-api#readme) |
| Design and decisions | [DESIGN.md](DESIGN.md) |
| AI usage and verification | [AI_USAGE.md](AI_USAGE.md) |

**Demo users:** `demo_admin`, `demo_auditor`, `demo_technician`. Passwords are supplied separately in the submission form, not here.

> The hosted API runs on a free plan that sleeps when idle: **the first request after ~15 minutes of inactivity can take about a minute**. The login page shows "Waking up server…" meanwhile. See [Known limitations](#known-limitations).

---

## What each role can do

| | Admin | Auditor | Technician |
|---|:-:|:-:|:-:|
| Log in, see the warehouse map, pallet details and shuttle status | ✅ | ✅ | ✅ |
| Load and unload pallets | ✅ | ❌ | ✅ |
| Dashboard: current counts + 7-day occupancy chart | ✅ | ✅ | ❌ |
| Users: create, change role (auditor/technician), reset password, remove/restore access | ✅ | ❌ | ❌ |

Every rule is enforced by the API (401/403). The UI only hides what a role can't use and shows a "not available for your role" page on direct links.

---

## Runtimes

| | Version |
|---|---|
| Node.js | **22.12+** (tested with 22.16) |
| Python (API) | **3.12** (tested with 3.12.10) |
| Browser for tests | Chromium via Playwright 1.65 |

## Run locally

Start the API first. Full details are in the [API README](https://github.com/ganeshkasture95/Palletledger-api#readme).

```bash
# --- API (in the Palletledger-api folder) ---
python -m venv .venv
.venv/Scripts/activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
# demo accounts are read from the environment (choose your own disposable passwords):
export EVAL_ADMIN_USERNAME=demo_admin       EVAL_ADMIN_PASSWORD=<password-1>
export EVAL_AUDITOR_USERNAME=demo_auditor   EVAL_AUDITOR_PASSWORD=<password-2>
export EVAL_TECHNICIAN_USERNAME=demo_technician EVAL_TECHNICIAN_PASSWORD=<password-3>
python manage.py migrate --noinput
python manage.py seed_demo          # demo users, shuttle, reproducible sample history (safe to repeat)
python manage.py runserver 127.0.0.1:8000 --noreload
```

```bash
# --- UI (this folder) ---
npm install
npm start                           # http://127.0.0.1:5173 (honours HOST and PORT)
```

### Environment variables (UI)

| Variable | Purpose | Default |
|---|---|---|
| `VITE_API_BASE_URL` / `API_BASE_URL` / `REACT_APP_API_BASE_URL` | API location (first one set wins, read at start/build time) | `http://127.0.0.1:8000` |
| `HOST`, `PORT` | Dev server address | `127.0.0.1`, `5173` |
| `UI_BASE_URL` / `BASE_URL` | Target for Playwright | `http://127.0.0.1:5173` |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Full JSON report path | `test-results/results.json` |
| `EVAL_*_USERNAME` / `EVAL_*_PASSWORD` | Demo credentials used by the tests (same as the API seed) | none |

An uncommitted `.env` file in this folder is also read by Playwright. Real environment variables always take priority. See `.env.example`.

---

## Tests

```bash
npx playwright install chromium     # once
npm test                            # = playwright test (Chromium, non-interactive)
```

- Runs against the **already running** UI and API (no `webServer` block). Reporters: `list` + a **full JSON report** at `PLAYWRIGHT_JSON_OUTPUT_FILE`.
- Credentials come only from the `EVAL_*` variables.
- **Safe to repeat on a seeded database:** each test finds a free location at runtime, uses unique pallet numbers and unloads what it loaded. Tests other than the login tests log in through the API once per role and reuse the token, which keeps the suite under the API's login rate limit (30/min per IP).
- Coverage (25 tests): login and validation; each role's navigation; 403/404 pages and redirect after login; session ended elsewhere; **load → map → details → unload**; loading into a location taken meanwhile (409); invalid quantity; **stale-screen unload never removes a different pallet**; auditor read-only in the UI **and** 403 from the API; **another session's change appears within 5 s**; shuttle values; dashboard "today" equals the map plus the definition text; phone layout; admin creates a user, the user logs in, the admin removes access and the session ends.

### Recorded results

| Date | Command | Environment | Result |
|---|---|---|---|
| 1 Dec 2026 | `npm test` | Windows 11, Node 22.16, Playwright 1.65.1 (Chromium). Fresh local API on SQLite seeded with `seed_demo` | **25 passed, 0 failed, 0 skipped, 0 flaky** (≈ 80 s) |
| 1 Dec 2026 | `npm test` | **Fresh clones of both public repos**, evaluator sequence: `pip install -r requirements.txt` → `migrate --noinput` → `seed_demo` (from `evaluation.json`, run twice) → `runserver --noreload` → `/health/` → `npm install` → `npm start` (HOST/PORT + all three API URL variables) → `npm test` | **25 passed, 0 failed, 0 skipped, 0 flaky** (≈ 83 s). Full JSON report written |

The API also has its own Django test suite (132 tests, all passing on SQLite). It ran on PostgreSQL 18 (Neon) too; see the API README.

---

## Known limitations

- **Cold starts:** the free API host sleeps after ~15 minutes without traffic, and the first request then takes up to about a minute. The free Postgres pauses when idle and resumes in about a second.
- **Hosted sample history** was generated when the hosted database was first seeded (28 Nov 2026) and covers the 9 days before that. The seed never regenerates history on a database that already has data, so days after that only change through real loads/unloads. See DESIGN.md §6.
- **One login token per user:** logging out on one device logs that user out everywhere (a deliberate trade-off, DESIGN.md §9).
- **User accounts can't be deleted**, only deactivated, because history refers to them. The admin test creates a uniquely named technician (`e2e_tech_…`) on each run and leaves it deactivated.
- **Browsers:** tested in Chromium-based browsers (Edge, Chrome, Playwright Chromium) on desktop and an Android-size viewport. Safari and Firefox weren't tested.
- Developer note: Vite 8 refuses a second dev server for the same project folder while one is running. Stop the other one, or use `npx vite --bypass-lock`.

---

## Project structure

```
src/
  api/        client (one error type for every failure), warehouse + users hooks, types
  auth/       login state, permissions map (mirrors the API), route guards
  app/        app shell (sidebar / phone drawer), theme + status colours, notifications, connection banner
  features/   map (grid, details, load, unload), shuttle, dashboard (chart), users
  pages/      login, 403, 404
e2e/          Playwright tests + helpers
```

## Attribution

Scaffolded with `npm create vite@latest` (`react-ts` template). Libraries: React, MUI, TanStack Query, React Router, React Hook Form, Zod, Recharts, Playwright. Everything else was written for this assessment with AI assistance, as described in [AI_USAGE.md](AI_USAGE.md).
