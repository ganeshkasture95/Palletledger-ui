# AI usage

## Tools

- **Claude Code** (Anthropic's CLI agent, Claude Opus model): planning, writing code and tests, running commands, debugging, deployment checks, documentation.
- **Cursor** as the code editor, for reading, reviewing and editing the code.

No other AI services are used by the application itself.

## How I worked with it

1. **Planning before code.** From the brief I had the agent draft a requirements doc (with a list of edge cases), a technical-decisions doc and a Django recap. Each build phase got a short written plan (goal, endpoints or screens, rules, tests, decisions) that **I approved before any code was written**. I kept a decision log (D-01…D-68) and a task tracker.
2. **Building in phases:** data model → auth/users → warehouse API → seed and evaluation setup → hosting → UI foundation → screens with their e2e tests → docs.
3. **I made the commits myself** after reviewing each phase's changes.

**In my own words:** I read the brief and the invitation email myself, then used the agent to turn them into a plan I could follow: a requirements list with edge cases, a technical-decisions document and a short explainer, so I understood *what* was being asked before any code existed. I set the working rules: every phase had to be written down as a plan in the `spec` folder and approved by me first, machine/setup work stayed out of the project, and I did all commits and pushes myself. When something didn't make sense to me I questioned it before accepting it, for example *why demo accounts come from `EVAL_*` variables instead of just the user table* (answer: the brief requires it, and passwords must never be in the repo), whether to host on my own server (I chose free providers because the brief requires free infrastructure), and the "Quantity" label on a pallet, which I noticed could be misread as "number of pallets in a location". That led to clearer wording. I set up the hosting accounts, the database and the hosted passwords myself, and checked the hosted logins and the restart/persistence test with a script that kept my passwords hidden. The main thing I learned is that the database itself must enforce the important rules (one pallet per location), because checks in Python or the UI can't stop two people acting at the same moment.

## How outputs were checked

- **Tests written with the code**, not after: 132 API tests (each database rule is attacked directly, bypassing Python validation) and 25 Playwright tests against the real UI + API.
- **Running the evaluator's exact steps on a clean copy** of the repository (fresh `pip install`, `migrate --noinput`, `seed_demo` twice, `runserver --noreload`, `/health/`, logins), not only on the development folder.
- **The whole API suite run on PostgreSQL** (the production database), not only SQLite.
- **Hosted checks:** HTTPS redirect, CORS allowed for the UI and blocked for other origins, security headers, 401/403 responses, all three hosted logins (passwords typed into a hidden prompt, never shared), and a **restart test** proving data persists.
- **Screenshot review** of the real screens (desktop and phone), because tests don't judge layout.
- **A compliance check of the work against every section of the brief**, which found two startup risks before they happened.

## Concrete corrections (all real, found during this project)

| # | What the AI produced or assumed | How it was caught | Fix |
|---|---|---|---|
| 1 | A recap claimed SQLite's `IntegrityError` message contains the constraint name | Reproduced on the actual DB: SQLite reports `UNIQUE constraint failed: warehouse_pallet.location_id` | Error mapping matches the constraint name (Postgres) **or** `table.column` (SQLite). A race test runs on both DBs |
| 2 | `CORS_ALLOWED_ORIGINS={ui_url}` taken as-is | Compliance check + test: a trailing `/` makes Django refuse to start (`corsheaders.E014`) | Origins normalised (path stripped, `localhost` ⇄ `127.0.0.1` twin, junk like an unreplaced `{ui_url}` skipped) + regression test |
| 3 | First sample-history generator | Looking at the output: the chart only climbed to the maximum | Daily target the occupancy drifts toward. A test asserts the chart isn't flat |
| 4 | A test helper meant to unset `SQLITE_PATH` | The "reset refuses without SQLITE_PATH" test passed for the wrong reason: a local `.env` supplied the value | The helper removes variables explicitly |
| 5 | A test helper created pallets with `unloaded_at` a few microseconds *before* `loaded_at` | The DB CHECK `pallet_unload_after_load` rejected it (a flaky test) | The helper loads one hour before any given unload time |
| 6 | Tests written against SQLite only | Full suite on Postgres: 4 failures. Postgres enforces `varchar` length (SQLite ignores it), and the reset command correctly refused in production mode | Tests made database-independent. Those tests re-run on Postgres and pass |
| 7 | Ending a session navigated to `/login?reason=…` and cleared the token in one step | Two e2e tests: React Router's low-priority navigation lost the race, and the "session ended" message disappeared | The route guard is the single owner of the redirect and uses a stored end reason |
| 8 | MUI `Alert` defaults to `role="alert"` for every message | An e2e test found two "alerts" (an info note + the real error) | Info notes use `role="note"`/`"status"`. Only errors are alerts (also better for screen readers) |
| 9 | Details drawer layout | Screenshot review: its header and close button were hidden under the app bar | Drawer raised above the app bar |
| 10 | `setState` inside effects (auth user sync, login timer) | Linter warning (cascading renders) | Derived during render / adjust-on-change pattern |
| 11 | A deploy was started on a commit that existed only locally | Checked `origin/main` before deploying: `render.yaml` was missing | Pushed first, then deployed |
| 12 | The time of day on deadline day (Git Bash printed UTC labelled "IST") | Compared against Windows and Node clocks | Schedule re-planned from the correct time |
| 13 | "Quantity" shown without context | My own review: it could be read as "number of pallets in a location" | Labels say "units on this pallet". A location still holds one pallet |

## Remaining uncertainty

- **Evaluator environment:** tested on Windows 11 with Python 3.12 and Node 22. Other OS or Python versions weren't run.
- **Timing:** the "within 5 seconds" test allows 5 s on a fast local machine. A very slow evaluation machine could make it tighter.
- **PostgreSQL:** the full API suite was run on Postgres once (127/131, failures all in test assumptions). After fixing them, only the affected tests were re-run on Postgres, not the whole suite.
- **Free hosting:** cold starts (~1 minute), and the free plans' limits could change during the review window.
- **Browsers:** only Chromium-based browsers were tested.
