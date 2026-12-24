# Phase 4 — Multilingual PDF reports, notifications and background jobs

**Status:** implemented and verified on local PostgreSQL, H2 and Chrome. Local app http://127.0.0.1:8080/. Only fictional data and synthetic/local services are used.

## Changed files

- New Flyway V8 `db/migration/V8__reports_notifications_jobs.java`; V1–V7 preserved.
- `reports/Reports.java`, `resources/fonts/` (Noto static fonts, OFL license and source note).
- `planning/ScenarioRepository`, `ScenarioService`, `ScenarioController`.
- `notifications/NotificationRepository`, `NotificationService`, `NotificationTemplates`, `NotificationDelivery`, `NotificationsController`, `BankProvider`, `SyntheticBankProvider`, `FeedRepository`, `TestFeed`; retired old Reminders/ReminderRepository.
- `common/JobLock`, auth lifecycle cleanup/repository, family repository, security configuration.
- Thymeleaf dependency, local-mailbox default configuration, two notification templates; static app scenario save, notifications/preferences, scheduled bank status.
- `Phase4Test.java`, updated compatibility acceptance script and immediate-feed test, new `tools/StageV8.java`, `stage-v8.ps1`, `phase4-browser.cjs`, `phase4-feed-background.mjs`, refreshed OpenAPI.
- README, FEATURES, this report, full source ZIP and separate fictional Hindi PDF example.

## Report and notification contracts

| Route | Purpose |
|---|---|
| GET /api/report.pdf?shared=&month= | Authenticated report in account language; calculations from scoped server services, original and converted values, provenance and chart. |
| GET /api/v1/scenarios?scope= | List saved what-if scenarios in authenticated workspace. |
| POST /api/v1/scenarios?scope= | Save named validated scenario and calculated result. |
| DELETE /api/v1/scenarios/{id}?scope= | Owner-only removal. |
| GET/PUT /api/v1/notifications/preferences | Own due/budget/goal opt-ins, IANA timezone, local send time. |
| GET /api/v1/notifications | Own inbox with read timestamps. |
| PATCH /api/v1/notifications/{id}/read | Mark own notification read. |
| GET /api/v1/notifications/unsubscribe?token= | Token-protected confirmation page (GET does not change preferences). |
| POST /api/v1/notifications/unsubscribe | Confirm one-time token; disable the specific notification type. |
| GET/PUT /api/reminders | Compatible daily review plus notification preferences; synthetic verified-recipient delivery. |
| GET/PUT/POST /api/test-feed | Existing synthetic consent, status/manual sync; background scheduler also runs independently. |

## PDF implementation

Embedded unmodified Noto Sans, Devanagari, Bengali, Tamil and Telugu TTFs from the [official Noto source archive](https://github.com/notofonts/noto-fonts/tree/main/hinted/ttf). The bundled [OFL 1.1 license](https://github.com/notofonts/noto-fonts/blob/main/LICENSE) and source note are in resources/fonts. Font runs select the correct script; rows wrap instead of truncating; headers, transaction columns, category bar chart, saved scenarios, scoped income/expenses/balance/net worth, goals, liabilities and rate provenance are included. Missing rates are explicitly unavailable with original-unit subtotals. Account-language headings and categories are localized for en-IN, hi-IN, mr-IN, bn-IN, ta-IN and te-IN. The Hindi synthetic output was text-extracted and visually rendered, confirming ₹ and Hindi text, aligned table and chart, and exclusion of private records. Full typographic proof for every complex Indic script is not claimed.

## Notifications and scheduled jobs

- V8 adds user-scoped notification_preferences, notification_outbox, notification_unsubscribe, notifications, saved_scenarios, bank_consents, and feed metadata. The outbox uniqueness key is account+type+event date. User opted-in due payments over next 7 days, budget alert and goal progress notifications use the account's own verified address and personal scope, never another user's email. Legacy daily review carries actual account totals.
- Thymeleaf renders localized HTML and text; default local synthetic mailbox gives each outbox entry a deterministic filename. An explicitly configured loopback-only Mailpit is optional. No real email provider is enabled. Retries increase exponentially and stop after 6 attempts. File deliveries are idempotent; SMTP/Mailpit is at-least-once if a process dies after send but before commit (Mailpit runtime is unverified here).
- Unsubscribe tokens are random and single-use; GET opens a confirmation page and POST changes the specific preference. In-app notifications are user-owned, markable as read, and displayed by the bell. Use verified fictional accounts; never share the local mailbox.
- All three scheduled jobs (identity/demo cleanup, notifications, synthetic feed) acquire PostgreSQL transaction-scoped advisory locks, so two workers cannot perform the same job concurrently. H2 tests use NOWAIT row locks. The PostgreSQL rehearsal verified exclusion and release on transaction rollback.
- The SyntheticBankProvider schedules up to three fictional expenses per consent without any browser. Consent grant/revoke history is recorded; external IDs and ledger UUIDs deduplicate; last_sync, last_event, staleness and revoked_at are visible. The browser now reads status rather than triggering repetitive sync. The compatibility manual trigger still exists. An Account Aggregator sandbox can later implement BankProvider with verified consent and scoped external transaction identities; no real bank is connected.

## Migration / safe rollback checkpoint

PostgreSQL V8 rollback rehearsal verified unchanged counts across 12 prior tables, old preference/consent backfill, advisory lock exclusion and release. Offline pre-V8 backup under `.local/pre-v8-postgres17-backup`: 1,395 files, 69,392,327 bytes, matching source. V8 applied after all Java tests and rehearsal; local health is UP. Prior archives, backups, V1–V7 and history preserved. Source ZIP excludes all databases, mailbox, secrets, runtime models, build and Git metadata.

## Verification

| Check | Result |
|---|---|
| .\dev.ps1 test and build | PASS — 47 Java tests, 0 failures/errors/skips |
| Phase4Test (5 new) | PASS — Hindi PDF text/₹ and private exclusion, saved scenario, multilingual template rendering, idempotency/recipient/mark-read/unsubscribe, retry backoff/limit, independent feed + revoke, transactional lock exclusion |
| tools/stage-v8.ps1 | PASS PostgreSQL rollback rehearsal |
| .\tools\smoke.ps1 | PASS |
| node tools/acceptance.mjs | PASS (manual feed first poll allows already-delivered event, exact dedup and revoke remain verified) |
| node tools/identity-browser.cjs | PASS |
| node tools/phase2b-browser.cjs | PASS |
| node tools/phase3-browser.cjs | PASS |
| node tools/phase4-browser.cjs | PASS saved scenario, actual downloaded PDF, per-type preference persistence |
| node tools/phase4-feed-background.mjs | PASS — three deduplicated events, no browser or manual sync, last sync and revocation |
| tools/export-openapi.ps1 | PASS — 56 documented routes |
| Actuator | UP |
| PDF visual review | PASS — all one-page Hindi fixture labels/table/chart readable, no private transaction |

Initial new Java tests exposed a Thymeleaf expression-engine dependency mismatch and H2 NOWAIT exception classification; switched to SpringTemplateEngine and handled timeout as skipped job. All tests then passed. Prior compatibility tests remain green.

## Manual checklist

1. Create a fictional account, verify in Settings and use Hindi or another supported language. Save a what-if scenario. Open Reports, download PDF and verify currency symbol, totals, fonts and saved scenario. A family report must exclude personal-only records.
2. On the notification preferences form in Settings, choose notification types, local daily time and timezone. Verify a due/budget/goal message in local synthetic mailbox and bell; mark it read. Open unsubscribe link and confirm only the chosen type is disabled.
3. Connect synthetic test feed, close the browser and wait around 30 seconds. Reopen or query API; three new owned synthetic events and last sync should appear. Disconnect; verify revoked_at and no additional events.
4. Run the existing and new verification scripts listed above. V8 rehearsal is only for before V8 is applied.

## Open items

- Mailpit optional adapter is implemented and constrained to localhost; local mailbox is the tested delivery path. No real external email, bank or credit bureau.
- Local reports embed fonts and Hindi is verified by extraction and visual review; all-language complex-script layout is not exhaustively certified. Historical net worth uses current holdings/liabilities as documented in Phase 2B.
- Phase 5 full React/TypeScript/Vite rewrite, accessibility/performance/PWA and removal of deprecated adapters; Phase 6 quality gates, CI/CD, Testcontainers, shared rate limits and restore drill remain separate milestones. Existing frontend is deliberately compatible, not a partial React rewrite.

