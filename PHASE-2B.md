# Phase 2B — Server-side calculations, currency, roles, ML and operations

**Status:** implemented, tested and running locally at http://127.0.0.1:8080/. The Phase 2A source ZIP and an offline pre-V6 database backup remain available. Synthetic data only.

## Changed files

- V6 migration: `backend/src/main/java/db/migration/V6__family_roles_search_and_labels.java`.
- Finance: `TransactionQueries`, `FinanceRepository`, `FinanceService`, `FinanceController`, `CurrencyService`, `CalculationsService`, `CalculationsController`.
- Family: `FamilyRepository`, `FamilyService`, `FamilyRoleController`, `common/ScopeAccess` and account lifecycle cleanup.
- Planning/ML: `planning/Planning`, `PlanningController`, `Models`, with BigDecimal money and cached synthetic fit.
- Operations: `common/RequestIdFilter`, `OpenApiConfig`, `WealthWise`, backend pom and profile properties.
- Minimal frontend changes: `static/app.js` and `static/visual/effects.js`; the existing design remains.
- Tests: `FinanceTest`, `FinanceCrudTest`, `MigrationV5Test`, `Phase2BApiTest`, `tools/phase2b-browser.cjs`.
- Tools: `StageV6.java`, `stage-v6.ps1`, `export-openapi.ps1`; generated `openapi.json`, README, FEATURES, this report and full source ZIP.

## API and contract changes

| Route | Function |
|---|---|
| GET /api/v1/transactions | Scoped cursor page {items,nextCursor}; from/to, category, kind, currency, q, sort, cursor, size (1–100). Sort date/amount/description asc/desc with UUID tie-breaker. |
| GET /api/v1/dashboard | scope, month, period=3/6/12, optional displayCurrency. Balance, income/expenses/net, MoM net change, time series, category totals/shares, budgets, upcoming dues, goal progress, portfolio, net worth and converted transaction amounts. |
| GET /api/v1/budgets/status | scope, month, optional displayCurrency. Budget threshold and alert status. |
| GET /api/v1/goals/{id}/projection | Scoped remaining amount, progress and projected month. |
| GET /api/v1/debts/schedule/{id} | Scoped native-INR amortization/fixed-payment schedule and total interest. |
| GET /api/v1/portfolio | Scoped weighted-average cost, realized/unrealized P&L, manual quotes and equivalents. |
| POST /api/v1/transactions/preview-totals | Validated selected rows; server returns per-currency net without saving. |
| PATCH /api/v1/family/members/{id}/role | Owner only; ADMIN, MEMBER, VIEWER. |
| POST /api/v1/family/transfer | Owner only; accepted member accountId. |
| DELETE /api/v1/family | Owner only; closes family and returns records to personal scope. |
| GET /actuator/health | Public health; no private details. |
| GET /actuator/info | Authenticated. |
| /v3/api-docs and /swagger-ui.html | Dev only; bearer auth schema and typed resource paths. |

The deprecated Phase 2A adapters still function. The static UI reads dashboard results instead of recomputing monetary totals, portfolio accounting, loan math and goal progress; chart positions/percent formatting remain display-only. Month, period, currency and workspace changes fetch fresh server results. Scenario inputs and results are native INR, clearly labelled. The import preview's selected-row net is now server-calculated; parsing/dedup redesign remains Phase 3.

## Currency and calculation behavior

Manual INR-per-unit rates are selected as of each transaction date in the authorized workspace. INR is an explicit base of 1. There are no hidden constant conversion rates. Every converted money result includes amount, displayCurrency, rateSource, rateDate, combinedAvailable, per-currency subtotals and available rate evidence. Missing rates produce a null combined amount and original-currency subtotals; the browser shows a warning and a dash until the rate is supplied. Display rounding uses HALF_EVEN, scale 2 (JPY 0). Same-unit totals need no foreign exchange rate. Loan and scenario monetary methods use BigDecimal and close the final scheduled principal exactly; fixed card schedules show remaining balance when payments do not cover interest. Portfolio money, goal and liability records are INR. The dashboard combines selected-month cash with current holdings/liabilities for its net worth; historical point-in-time portfolio replay is not implemented.

## Roles, ML and observability

- OWNER manages roles, transfer and close; ADMIN can invite/remove non-owner/non-admin members; MEMBER can write their owned shared rows; VIEWER can read shared rows but cannot write. Personal records remain separately scoped. Role checks live in the authorization service/repository; owner transfer and removal update memberships and cleanup appropriately.
- V6 adds scope/date and PostgreSQL pg_trgm indexes and transaction_labels. A corrected category is stored as a label, with the same owner, verified family, and cascade semantics. Classification uses scoped transaction examples and corrected labels. The synthetic risk model trains a fixed seed once at startup, and the scenario response sets syntheticDemo and assumptions.
- Nonfinancial risk/retrieval scores still use double as probability/ranking arithmetic; monetary EMI, balances, forecast, cost, P&L and conversion use BigDecimal. A source scan found double only in document retrieval scores and synthetic risk fit/probability math. No hard-coded `rates=[...]`, duplicated client `fx`, `convert`, `emi` formula or holdings accounting remains.
- JSON Logstash console output with requestId; X-Request-Id is propagated if valid or generated. Route pattern/status logs omit request bodies and raw financial data. Boot Actuator is exposed as configured. Springdoc generates 47 documented paths; `openapi.json` is exported using the running dev profile and includes typed transaction/resource schemas.

## Data migration and backup

V6 did not modify V1–V5. PostgreSQL rehearsal verified role backfill, trigram index and unchanged row counts across 15 existing tables, then explicitly rolled back. Created a verified offline V5 database backup at `.local/pre-v6-postgres17-backup` (1,384 files, 68,788,598 bytes), then started the local app. Flyway confirmed version 6 and health is UP. The older V5 backup is also retained. The `items` archive is still preserved; routine routes do not write it. Local databases, password files, mailbox, build outputs and portable runtime are not included in the source ZIP.

## Verification

| Check | Result |
|---|---|
| `.\dev.ps1 test` and build | PASS — 37 Java tests, zero failures/errors/skips |
| `tools/stage-v6.ps1` | PASS — PostgreSQL V6 rehearsal; 15 prior table counts unchanged; rolled back |
| Currency fixture | PASS — INR 8,000 at 80 → USD 100.00 → INR 8,000.00; same shared result for a member; missing rate returns null with per-unit subtotals |
| EMI fixture | PASS — INR 1,500,000 at 8% for 120 months = INR 18,199.14; final balance zero |
| Classification held-out synthetic fixture | Macro F1 0.911 vs most-frequent baseline 0.067 |
| Forecast held-out synthetic fixture | MAE 236.13 vs last-month baseline 987.50 (historical-mean baseline 3,748.38) |
| `.\tools\smoke.ps1` | PASS |
| `node tools/acceptance.mjs` | PASS: two-account scope, import, evidence, planning, reminders/feed/logout |
| `node tools/identity-browser.cjs` | PASS: Chrome identity flow |
| `node tools/phase2b-browser.cjs` | PASS: dashboard, missing-rate fallback, manual rate, budget and goal views, scenario, no JS page errors |
| `tools/export-openapi.ps1` | PASS: 47 documented paths and typed transaction schema |
| `/actuator/health` | UP; JSON log with requestId observed |

The initial browser test caught an animation null reference when a missing exchange rate intentionally hid the chart. Added a guard in effects.js, rebuilt and reran all four scripts successfully. Metrics are fixed synthetic fixtures, not evidence of real-world model accuracy or underwriting validity.

## Manual checklist

1. Open the app and use a synthetic account. Open Overview and verify totals.
2. Select USD without a stored rate: combined values must show unavailable and native subtotals; set a synthetic INR-per-USD rate dated before the transactions and verify available totals. No sample FX constants.
3. Create a family, use the role endpoints to assign VIEWER/ADMIN and verify read/write permissions. Transfer ownership to another verified accepted member; former owner cannot close the family.
4. Use the transaction query with size=1, sort=amount_desc, filters and nextCursor. Recategorize a transaction with its current version; inspect a scoped label.
5. Run a loan scenario and compare the amortization schedule to the known test; verify the synthetic-model disclaimer.
6. Open the dev Swagger UI, verify the export, and ensure deployment profiles do not expose docs.
7. Run all four regression scripts and Java tests. Use stage-v6.ps1 only before applying V6.

## Open items

- The Phase 3 RAG redesign, ranked retrieval, verified citations, server statement dedup and streaming are next. Existing local retrieval remains compatible but is not the Phase 3 implementation yet.
- Role endpoints are complete; the old UI displays member role and handles read-only errors, but the dedicated role management controls and full accessibility/design overhaul are later frontend work.
- Portfolio/goal/debt UI uses the existing native INR fields alongside server-calculated display values. No live bank or market data, external email provider, OCR or credit bureau integration has been enabled. The synthetic model and fixture metrics are not production validations.
- CI/CD, provider-specific production deployment, backup restore drill, React rebuild and production hardening remain later phases.

