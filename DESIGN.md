# PalletLedger: design

How I read the brief, what I built, and why. Decision IDs (D-xx) refer to my decision log. The short version is in the tables.

## 1. Interpretation of the brief

I treated the warehouse as a **data problem first**: decide which facts exist, which rules must always hold, and where each rule is enforced. Then build the screens as views over those facts.

- **Facts stored:** 25 locations, pallets (with load and unload times), users with roles, an append-only movement log, one shuttle.
- **Facts derived, never stored:** whether a location is occupied, the counts, and the 7-day history. Storing them twice could let them disagree (D-01).
- **Rule placement:** each invariant is enforced as low as possible. The database refuses illegal states, the API explains them clearly, and the UI prevents most mistakes before they're sent.

## 2. Architecture

```
Browser (React + TS, MUI, TanStack Query)        Vercel (static)   palletledger-web.vercel.app
   │  HTTPS + "Authorization: Token …"   map polls every 3 s
   ▼
Django 5.2 + DRF (gunicorn)                        Render (free, Singapore)
   │  permission classes → services (transactions) → models
   ▼
PostgreSQL 18 (Neon, Singapore)   ·   SQLite at $SQLITE_PATH for local/evaluation
```

- **API layers:** thin views → `services.py` (load/unload rules, transactions) and `selectors.py` (map, history) → models with DB constraints. One error shape everywhere: `{code, detail, fields}`.
- **Hosting:** data lives in Neon, never on Render's disk, because that disk is ephemeral. A restart test proved data survives. Render and Neon share a region. `render.yaml` holds the deploy config, with secrets as names only. Migrations and `seed_demo` run on every start; both are idempotent.

## 3. Data model and relationships

| Table | Key fields | Relationships |
|---|---|---|
| `Location` | `code` A1–E5, `column`, `row`, `kind` TRANSFER/STORAGE | 25 fixed rows, created by a data migration. A1 is the only TRANSFER |
| `Pallet` | `pallet_number`, `barcode`, `product_name`, `quantity`, `status` IN_STOCK/UNLOADED, `loaded_at/by`, `unloaded_at/by` | → Location (where it is/was), → User (who loaded/unloaded) |
| `Movement` | `type` LOAD/UNLOAD, `created_at` | → Pallet, → Location, → User. Append-only |
| `Shuttle` | `identifier`, `status`, `battery_percent` | One row, read-only in the app |
| `User` | `username` (lowercase), `role` ADMIN/AUDITOR/TECHNICIAN, `is_active` | Django user + role |

`quantity` is the number of **units of the product on that pallet**. A location still holds exactly one pallet.

### Invariants and where they're enforced

| Rule | Database | API | UI |
|---|:-:|:-:|:-:|
| A storage location holds at most one in-stock pallet | partial unique index `one_pallet_per_location` | 409 `LOCATION_OCCUPIED` | only free cells offered |
| A1 never stores a pallet | (needs another table: not expressible as a CHECK) | 400 `TRANSFER_POINT` | A1 not selectable |
| In-stock pallet number and barcode are unique | partial unique indexes | 409 `PALLET_IN_STOCK` / `BARCODE_IN_STOCK` | — |
| Quantity is a whole number 1–1,000,000 | CHECK | serializer | form |
| IN_STOCK ⇒ no unload time; UNLOADED ⇒ unload time ≥ load time | CHECKs | — | — |
| Every choice field (status, kind, type, role) holds a valid value | CHECKs | serializer | — |
| Usernames are case-insensitive | CHECK `username = lower(username)` + unique | normalised | — |
| Users/pallets with history can't be deleted | `on_delete=PROTECT` | no DELETE endpoint | "Remove access" instead |

"Partial" matters: the index only covers in-stock rows, so an unloaded pallet's history row doesn't block the location (or its pallet number) forever.

## 4. Workflows and permissions

**Load** (admin, technician): pallet number, barcode, product, quantity, and a free destination. One transaction:
1. Resolve the location (unknown → 400, A1 → 400).
2. Friendly pre-checks (occupied, number or barcode in stock → 409 with a clear message).
3. Insert inside a savepoint. If two users race past step 2, the DB index rejects the second insert, and that `IntegrityError` is mapped to the same 409. **Never a 500.** The mapping recognises both the Postgres constraint name and SQLite's `table.column` message (D-30, D-34).
4. Write a `LOAD` movement.

**Unload** (admin, technician): the request carries the location **and the pallet id the user saw**.
- If the location now holds another pallet → 409 `LOCATION_CHANGED`. A stale screen can never remove the wrong pallet.
- The update is a **compare-and-set** (`… WHERE status='IN_STOCK'`). If someone unloaded it a moment earlier, 0 rows change → 409 `LOCATION_EMPTY`. This is race-safe without row locks, which SQLite doesn't have (D-28).
- Then an `UNLOAD` movement is written. Unloading returns the pallet to A1 and removes it from stock in one step, with no tray-clear step.

**Map:** polls every 3 s while the tab is visible, and refreshes immediately after the user's own changes. A test proves another session's change appears within 5 s (D-62). Cells show colour **and** text (pallet number / "Free" / "Transfer").

**Permissions:** `IsAdmin`, `IsAdminOrAuditor`, `IsAdminOrTechnician` on every view, plus `IsAuthenticated` by default. The role is read from the DB on every request, so a role change or deactivation applies to the next request. The UI uses one permission map that mirrors these classes (D-54).

**User admin:** admins create auditors or technicians only. Admins can't change their own role or access, can't change another admin's role, and the last active admin can't be removed. "Remove access" = deactivate + revoke tokens (the user's next request gets 401 and the UI shows "Your session has ended"). A password reset also revokes the user's sessions.

## 5. Validation and failure handling

| Input | Rule (client mirrors server) |
|---|---|
| Pallet number | 1–32 of `A–Z a–z 0–9 - _`, stored uppercase |
| Barcode | 4–64 letters/digits, stored uppercase |
| Product name | 1–120 characters after trimming |
| Quantity | whole number 1–1,000,000 (rejects 0, −1, 2.5, "abc", true, null) |
| Location | `A–E` + `1–5`, any case/spaces (`" c3 "` → `C3`) |
| Username / password | 3–30 `[a-z0-9_.-]`, case-insensitive / 12–128 characters, no whitespace, not common or too similar |

| Situation | Response | UI behaviour |
|---|---|---|
| Bad input | 400 `VALIDATION_ERROR` + `fields` | message under the matching field |
| State conflict (occupied, empty, changed, duplicate in stock) | **409** with a specific code | explanation + map refreshed, never auto-retried (D-65) |
| Not logged in / session revoked | 401 | back to login with "Your session has ended" |
| Wrong role | 403 | "Not available for your role" page |
| Wrong password / unknown / inactive user | 400 with **one generic message** | no hint which usernames exist |
| Server error | JSON 500 `SERVER_ERROR` | friendly message |
| Network down / timeout | — | "Connection lost, retrying…" banner, last data stays visible |
| Sleeping free host | slow first response | login waits up to 90 s and says "Waking up server…" |
| Too many logins | 429 (30/min per IP, configurable) | message shown |

## 6. The 7-day history chart

**Definition** (also shown on the dashboard): each day's value is the number of occupied storage locations **at the end of that day (midnight, India time)**. **Today's value is the live count.** Free = 24 − occupied. Seven bars = the 6 previous days + today.

**How it's computed:** each pallet is an interval [`loaded_at`, `unloaded_at`). For a past day, occupied = pallets loaded before that day's closing midnight and not unloaded before it. Today uses the same in-stock count as the map, so **today's bar always equals the map** (tested).

**Consequences** (by definition): a day with no activity carries the previous state forward. A pallet loaded and unloaded on the same day doesn't appear in that day's bar.

**Sample history and current state:** `seed_demo` creates the sample history as **real pallets and movements** with backdated times (fixed random seed 42, the 9 days before the seed runs, occupancy kept between 6 and 18). It isn't a separate table of chart numbers. The pallets still in stock after the last sample event are exactly what the map shows, so history and current state are one continuous record, and later loads and unloads simply continue it. History is only generated into an empty warehouse, so repeating setup never duplicates it. On the hosted demo it was generated on 28 Nov 2026; after that date the bars only change through real activity.

## 7. Assumptions

- A1 is a pass-through: nothing is ever stored there, and loading or unloading "through A1" is instant.
- **The pallet number identifies a physical pallet**, unique while in stock and reusable after it leaves. **The barcode is the pallet's label**, unique while in stock. Both are stored uppercase.
- Shuttle status and battery don't block operations, because they can't be changed in this app (that would be untestable). The shuttle page reports the stored values and the time of the last operation.
- Admin accounts come from setup (`seed_demo` / `createsuperuser`). Admins assign auditor or technician roles only, as the brief says.
- "Remove access" means deactivate. Records are never deleted.
- Days and times are in India time (Asia/Kolkata). Timestamps are stored in UTC.

## 8. Security

Token auth with server-side revocation; role checks on every endpoint; generic login errors; login throttling; password policy; CORS allow-list (origins normalised so a trailing slash in `{ui_url}` can't break startup); HTTPS, HSTS, `DEBUG` off and the secret key from the environment in production; no secrets in Git (`render.yaml` names only, `.env` ignored); demo passwords never printed. In the UI: React escaping, no raw HTML, no third-party scripts.

## 9. Trade-offs

| Choice | Benefit | Cost |
|---|---|---|
| DRF token in `localStorage` (D-53, D-20) | Works across the two hosting domains (third-party cookies are increasingly blocked). Instant revocation | One token per user (logout ends all of that user's sessions). Script-readable, mitigated as in §8 |
| Polling (3 s) instead of WebSockets | Simple, works with sleeping free hosts, meets ≤ 5 s | Regular requests while a tab is open |
| Derived history instead of snapshots | Can't disagree with the map | 7 small count queries per dashboard load |
| DB constraints + pre-checks | Clear messages *and* race safety | Rules appear in two places (tests cover both) |
| Free hosting (Render + Neon + Vercel) | No cost, as required | Cold starts (~1 min) |
| Seed runs on every hosted start | No paid pre-deploy step needed | Slightly slower starts |

## 10. Testing

- **API (Django, 132 tests):** every DB constraint attacked directly (bypassing Python), the permission matrix, validation, 409 races (simulated), compare-and-set, stale unload, history day boundaries in IST, seed idempotence and determinism, the reset locks, CORS normalisation, production settings. All pass on SQLite. Also run on PostgreSQL 18 (Neon): see the API README.
- **E2E (Playwright, 25 tests):** see the README. Each runs against the real UI and API, with repeatable data and cleanup.
- **Rehearsals:** the evaluator's exact sequence on a clean copy of the repo; the hosted API checked over HTTPS (CORS, headers, 401/403); hosted logins for all three users; data survived a host restart.

## 11. Deferred work

- WebSocket/SSE push instead of polling.
- Multiple shuttles, shuttle status changes and blocking operations on low battery or offline.
- Pallet relocation (storage → storage), partial picks, editing a pallet after load.
- Per-device tokens with expiry (e.g. `django-rest-knox`), and password self-service.
- An admin "create admin" flow (currently setup-only).
- Audit export (CSV) and search/filter on the movement log.
- Cross-browser testing beyond Chromium (Safari, Firefox).
