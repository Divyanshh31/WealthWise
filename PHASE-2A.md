# Phase 2A — Layered architecture, typed finance and versioned CRUD

**Status:** implemented and verified locally, with the limitations below. Local app: http://127.0.0.1:8080/. Existing static frontend remains in place. Use fictional financial data only.

## Changed files

- Java feature packages beneath `backend/src/main/java/in/wealthwise/`: `auth` (accounts, lifecycle and sessions, with repositories), `common` (scope, ProblemDetail, audit and deprecated workspace adapter), `family` (controller/service/repository), `ledger` (controller/service/repository), `finance` (typed request/response records, controller/service/repository), `planning`, `documents`, `reports`, and `notifications`. Only the Spring Boot entrypoint remains at the root.
- `backend/src/main/java/db/migration/V5__typed_finance.java` (new Flyway version; V1–V4 preserved).
- `backend/src/test/java/in/wealthwise/FinanceCrudTest.java` and `MigrationV5Test.java`; original test classes updated only for relocated imports.
- `tools/StageMigration.java`, `tools/stage-migration.ps1`, `README.md`, `FEATURES.md`, this report and the source ZIP.
- Existing Phase 1 browser and acceptance scripts remain compatible; frontend files unchanged.

## Backend contract and authorization

The typed endpoints return `{id,ownerId,family,createdAt,updatedAt,version,data}`. The `data` field is an entity-specific typed record; new requests accept the entity's data directly. Send `scope=personal` (default) or `scope=family`. No request accepts an arbitrary family ID.

Every listed entity supports list, detail, creation, update, deletion, and scope changes:

| Resource | Entity-specific request fields |
|---|---|
| transactions | description, amount, currency, kind, date, category |
| goals | name, amount, saved, extra |
| goal-contributions | goalId, amount |
| budgets | name, amount, threshold, date (YYYY-MM) |
| loans | name, amount, rate, months, date |
| cards | name, amount, limit, rate, payment, date |
| trades | name, amount, side, qty, date |
| quotes | name, amount, date |
| exchange-rates | currency, rate, source, asOf |

| Method and route | Contract |
|---|---|
| GET /api/v1/{resource} | Scoped list |
| GET /api/v1/{resource}/{id} | Scoped row; ETag is current version |
| POST /api/v1/{resource} | Validated typed data; 201 |
| PUT /api/v1/{resource}/{id} | Typed data and If-Match: "0" (or numeric version in body); returns new version |
| DELETE /api/v1/{resource}/{id} | Owner only; 204 |
| PATCH /api/v1/{resource}/{id}/scope | Current scope query, If-Match and body {"scope":"family"} or {"scope":"personal"} |

Conflicting edits return 409 with ProblemDetail code VERSION_CONFLICT. Personal access always requires owner and NULL family; shared access checks current accepted membership in repository SQL. Members can read shared records and create/edit/delete their own records, but cannot modify others'. Removed members lose shared access immediately. A goal contribution follows a goal's scope; it cannot be independently moved into an unrelated scope. Moving a goal is blocked if another member's contribution would be inadvertently disclosed or moved. Goal deletion cascades to contributions.

Legacy `/api/transactions`, `/api/ledger`, `/api/items`, `/api/records/**`, and `/api/workspace` are deprecated adapters (Deprecation header) backed by the same typed services. The two transaction create routes share the single service; duplicate checking uses the exact verified family, not a general non-null family. Existing frontend fields retain the original shape. Document upload, deletion and retrieval now read typed document and chunk tables.

## Migration and data notes

- V5 uses a Flyway Java migration so the same migration runs on PostgreSQL 17 and H2. Creates goals, goal_contributions, budgets, loans, credit_cards, trades, price_quotes, exchange_rates, documents and document_chunks; adds version/updated_at to ledger.
- New typed rows use UUID owner, nullable family, created/updated timestamps and version, check constraints, scoped indexes, BigDecimal-backed numeric fields, and cascading FKs. Manual exchange rates retain eight decimal places and explicit source/date. Legacy excess monetary precision is rounded HALF_EVEN to the new two-decimal storage scale; original payloads are retained in the archive. A malformed or unrepresentable record blocks migration rather than silently disappearing.
- All 78 existing legacy rows were copied in the actual PostgreSQL rollback rehearsal, with matching per-kind row counts. Separate isolated PostgreSQL rehearsal copied one of all nine legacy kinds and verified all destination counts. V5 checks the counts before returning. The original user database was then backed up offline under `.local/pre-v5-postgres17-backup` (1,328 files, matching total size 67,884,753 bytes) before applying V5, and Flyway confirmed version 5.
- Normal inserts, edits, sharing and queries no longer use `items`; it remains a legacy archive pending a later approved removal. Account deletion and family cleanup may remove/archive-detach rows to meet privacy and original FK constraints. Do not drop it or edit applied V1–V5.
- The backup, local credentials, mailbox, runtime binaries and generated target are private/local and are excluded from the source ZIP. Do not upload them.

## Verification

| Check | Result |
|---|---|
| .\dev.ps1 test | PASS — 32 tests, 0 failures/errors/skips (19 prior + 12 CRUD/scope/feed tests + 1 migration test) |
| .\dev.ps1 build | PASS |
| tools/stage-migration.ps1 | PASS — PostgreSQL 17, V1–V5, all nine kinds, rolled back |
| tools/stage-migration.ps1 -Existing (before V5) | PASS — 78 rows, matching destination counts, rolled back |
| Flyway local migration & GET /health | PASS — actual PostgreSQL V5, health UP |
| .\tools\smoke.ps1 | PASS — registration/login, preferences, INR ledger and summary |
| node tools/acceptance.mjs | PASS — invitation, scope, dedup, CSV, grounded doc excerpts, revoke, planning, reminders, synthetic feed |
| node tools/identity-browser.cjs | PASS — Chrome registration, verification, cookie refresh, reset, password change, deletion |

The acceptance run initially caught a first-poll synthetic feed timing edge case; the fix clamps elapsed time to nonnegative and a regression test now checks immediate idempotent poll and revoke. All scripts passed after rebuilding and restarting.

## Manual checklist

1. Open the local app and sign in with a fictional account. Existing users may need to sign in after restart.
2. Add and view a transaction, goal, budget and rate in the old frontend. Edit via the new versioned API using an If-Match header. Reuse an old version and verify VERSION_CONFLICT.
3. Invite a second verified test account, share a transaction and inspect it in the family workspace. Verify the member cannot edit the owner's record; remove the member and verify family access is forbidden.
4. Upload the fictional loan-terms.txt and ask a question in the correct scope. Confirm the answer cites only the permitted document.
5. Run the three existing regression scripts plus Java tests. Use the isolated migration rehearsal for future checks (do not run -Existing once V5 is applied).
6. For a clean source restore, extract the ZIP into a fresh source folder and arrange the portable runtime as described in README. To overlay an older checkout, remove the previously relocated root source paths listed in OVERLAY.md first; do not touch `.local`.

## Open items

- Phase 2B remains a separate milestone: authoritative BigDecimal calculations, currency conversions, family roles, pagination, ML evaluation, and operational endpoints. Existing planning/model and browser calculations still use the prior algorithms; no claim that all money calculations are server-side yet.
- Static UI remains the Phase 1 interface. It uses compatibility routes; edit controls and new UI are planned for Phase 5.
- RAG chunking/retrieval, notifications, report Unicode, CI/CD, security hardening and full frontend replacement are subsequent phases. No real bank, credit-bureau or production mail integrations were enabled.
- V5 is a Java migration, so the code is versioned in the source archive rather than a new SQL migration file. Archive privacy cleanup is explicit rather than database-wide enforcement of read-only access.

