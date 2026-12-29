# PocketPlan upgrade: implementation and verification report

Branch `feature/pocketplan-upgrade`, local only. Nothing has been pushed, deployed or migrated against a live database.

## What shipped

| Area | Status | Where |
| --- | --- | --- |
| Statement-first import, explicit pending column only, stable keys | Shipped (kit patches 01, 02) | `src/lib/statement.ts`, `ImportStatement.tsx` |
| Import privacy wording and onboarding | Shipped (patch 02) | onboarding, welcome, setup checklist |
| Premium overview: net, money in, spending, trend, where it went | Shipped (patch 03), refreshes at local midnight | `PocketOverview.tsx`, `overview-trend.ts` |
| Review: possible duplicates (same owner, account, currency, signed amount, within 3 days) | Shipped | `/review`, `api/review`, `review.ts` |
| Review actions: keep both, decide later, exclude, undo, category checks | Shipped. Ownership and the pair are rechecked at commit and at undo | `api/review/route.ts` |
| Mint design tokens, light and dark | Shipped | `globals.css` |
| Hide amounts on every page, pause motion, saved per device | Shipped | `PrivacyMask.tsx` |
| Navigation: Overview, Activity, Review, Data & privacy; phone bar | Shipped | `Nav.tsx`, `more/page.tsx` |
| Data & privacy: storage, AI processing, import history, export, disconnect, retention, deletion | Shipped (links to the existing delete and disconnect flows) | `/data-privacy`, `api/export` |
| CSV export with formula-injection guards | Shipped | `export.ts` |
| Deployment profiles: local, public, personal; fail closed | Shipped, unprovisioned | `profile.ts`, middleware, `docs/DEPLOYMENT-PROFILES.md` |
| Debt planning: promo rate and end date, minimum, due day, statement balance, highest rate versus smallest balance, assumptions labelled | Shipped | `/debt`, `debt.ts`, `DebtFields.tsx` |
| Personal-only file monitoring | **Not shipped.** See below | |
| Encrypted backup and restore | **Not shipped, kept disabled.** See below | |

## Tests run

| Check | Result |
| --- | --- |
| Kit `check-import.mjs` on synthetic fixtures | Passed. Database writes not tested |
| `node --test` over every `src/lib` test (41 files, incl. new review, export, profile, debt promo tests) | 41 of 41 passed |
| `tsc --noEmit` | Passed |
| `npm run lint` | 0 errors, 6 warnings that predate this work |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Passed |
| Built app started under each profile with no keys | Unknown profile, hosted with no profile and personal with no owner all return 503. Public returns 404 for `/setup`, `/api/setup/*`, `/auth/dev`. Local still redirects to setup |
| Browser check of the overview with invented numbers, 320, 360, 390 and 1152 px, light and dark | No horizontal overflow, no console errors. Hide amounts masks every `.tabular` amount; pause is saved; the pause button is not shown with reduced motion |

## Not verified

- Any page against a real Supabase project: Review, Data & privacy, export, Debt with the new columns, the personal-profile sign-out of a non-owner. These need a staging project with throwaway `@broke.test` users (`scripts/e2e-sandbox.mjs`).
- Screen reader pass and keyboard-only pass on the new pages.
- HawkScan: no `HAWK_API_KEY` in this environment.

## Migrations drafted (not applied anywhere)

- `0032_review_decisions.sql`: the `review_decisions` table, RLS so both transactions must belong to the user.
- `0033_debt_plan_details.sql`: optional `promo_apr`, `promo_ends`, `min_payment`, `due_day`, `statement_balance` on `accounts`, owner-update grant only.

Both are additive. Pages work before they run: Review says decisions can't be saved yet, and Debt falls back to the original columns.

## Why two personal features are not shipped

**File monitoring.** A web page can only re-read a local file through the File System Access API, which is Chromium-only, asks again after a restart, and gives no way to prove which file the person picked. Doing it safely (one file, once a minute at most, stop when hidden or signed out, preview then confirm) is a sizeable feature of its own. Statement import already gives the same result by hand. Left off and documented, as the kit allows.

**Encrypted backup.** A backup that is secure needs a key the server never sees, a recovery story when the passphrase is lost, and restore that can't overwrite someone else's rows. That couldn't be shown secure without a real database to test restore against, so it stays disabled. The CSV export covers taking your data with you today.

## Limitations

- Debt estimates assume fixed rates, no new spending and monthly interest at APR / 12. The page says so.
- Possible-duplicate review looks at the last 120 days, up to 2,000 rows a page, with paging for older ones.
- Hide amounts covers amounts marked `.tabular` or `.pp-amount` and chart labels. A new component that prints money without those classes would not be hidden.

## Release gates before going live

1. Run migrations 0032 and 0033 on a staging copy, then the sandbox end-to-end script.
2. For a personal copy: set `POCKETPLAN_PROFILE=personal` and `POCKETPLAN_OWNER_ID`, turn off sign-ups in Supabase, and test that a second test user is turned away.
3. For a public copy: a separate Supabase project, its own domain and redirect allowlist; test two users can't see each other's data.
4. Review and merge into the default branch. Copies with auto-update only pick it up after that.
