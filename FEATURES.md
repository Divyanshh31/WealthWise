# Phase 5 local deployment

React 18 frontend is served at http://127.0.0.1:8080/. See [PHASE-5.md](PHASE-5.md) for verified scope, local startup, and remaining limitations. Existing PostgreSQL data is preserved. This is a synthetic-data demonstration, not a public production release. The legacy documentation below describes prior Phase 4 capabilities; its old browser selectors are not Phase 5 acceptance tests.

# WealthWise AI · Local feature guide

[Launch the app](http://127.0.0.1:8080/) after starting the local stack. All data in these examples is fictional. This development build is for demonstrations with test records. It is not ready for real banking information, identity documents or lending decisions.

## Quick walkthrough

1. Select **Explore with sample data** for an account with six months of expenses, a loan, goals and a holding. The generated login is disposable. Create an account instead if you want to sign back in.
2. In **Transactions**, choose **Import CSV / PDF** and select [the example statement](examples/statement.csv). Review the rows and signed net before saving. Select December 2026 to see the entries. Reimport to see duplicate flags. Click a transaction to see the original amount.
3. In **What-if simulator**, enter a new loan, change income loss and duration, then calculate. Check the installment schedule, debt repayment methods and projected balances. Open **Reports** from the simulator and use browser print for the scenario.
4. In **AI assistant**, upload [the fictional agreement](examples/loan-terms.txt). Ask “What is the prepayment penalty?” Check the generated text against the page excerpt. The first query loads the local model.
5. To test a family, create and verify two test accounts through Settings using the local synthetic inbox in separate browser profiles. Create a family with the first, invite the second email (registration can follow later), then accept under **Family** in the second profile. Switch between personal and shared workspaces at the top. Open an existing transaction to share it or make it private. Refresh to see changes made in another browser.
6. In **Settings**, try a manual exchange rate, opt into the test inbox or start the synthetic expense feed. The feed operates only while the website is open and writes three fictional expenses to the personal ledger. Disconnect to stop new events. Existing test records can be deleted individually.

## Feature status

| Module | Implemented behavior and limits |
|---|---|
| M01 | BCrypt login, rotating refresh cookie, database session revocation, throttling, local verification and recovery, password changes, account deletion, audit events and expiry of demo accounts. No external email delivery. See [Phase 1](PHASE-1.md). |
| M02 | One family per user, pending invitations by email with a verified recipient, accept, decline, remove, leave. Sharing moves an owned record into the shared scope. Removing a member returns their records to personal scope. Account deletion transfers ownership or closes an empty family. No granular roles beyond owner and members. Explicitly refresh other clients after changes. |
| M03 | Manual income and expenses, duplicate checks during import and CSV download. Entries are corrected by deleting and re-adding. |
| M04 | Monthly category limits in INR, configurable thresholds and alerts. |
| M05 | Loan and card balances, payment dates, utilization and fixed-rate schedules. Payment updates are manual. |
| M06 | Private or shared savings targets, contributions and approximate target month. Keep contributions and the associated goal in the same workspace. |
| M07 | Java multinomial naive Bayes with a small merchant vocabulary and prior labels, least-squares monthly forecast and median-based outlier detection. Empty months are treated as zero in a maximum 12-month window. Tests use small artificial examples, not real validation data. |
| M08–09 | Compare baseline and projected cash flows over 120 months. Separate living expenses from EMIs and avoid counting the same payment twice. Fixed rates, no fees or returns. Goal projections are independent and may overstate what can be saved across several goals. |
| M10 | Scope-filtered retrieval by weighted word overlap with up to three page excerpts, then local generation. Questions about dashboard amounts use calculated results. Search is lexical and works best with the document's own terms. Responses can be wrong. Always read the excerpts. |
| M11 | Text PDFs with rows such as `2026-12-15 Metro -120 INR` and signed UTF-8 CSV. One line per record, positive for income, negative for expenses. Limit 5 MB, 60 PDF pages, 500 entries. No OCR, encrypted files or arbitrary bank formats. |
| M12 | Logistic regression experiment on 5,000 synthetic cases with 1,000 synthetic test cases. Precision, recall and Brier score are demonstration metrics. No official credit rating or validated borrower probability. |
| M13 | Compare smallest outstanding balance and highest APR first, with the same monthly payment budget. Calculations cap at 600 months. |
| M14 | Experimental wellness score from savings and debt payments. |
| M15 | Java PDF download with original amounts and English labels. For regional scripts, long descriptions, translated display amounts and simulation results use Print / Save PDF. |
| M16 | Opt-in daily review, one per account per India calendar day. Local test inbox by default. SMTP delivery to a configured test inbox has not been verified. No external mail was sent. |
| M17 | English, Hindi, Bengali, Marathi, Tamil and Telugu selectors. Coverage varies. Some help, validation, report and AI text falls back to English. Dates and input controls may follow browser locale. |
| M18 | Synthetic feed with opt-in, deduplication, last event and disconnect. Live bank sync requires a supported authorized provider. |
| M19 | Fictional report and text search in user-supplied example documents. Official bureau access is unavailable. |
| M20 | Responsive web app with manifest, icons and service worker. Financial records need the server. Tested at phone width on desktop Chrome. No native package, physical phone installation or public hosting. Localhost serves only this computer. |
| M21 | Browser speech recognition with editable transcript, and speech synthesis. Device, browser, installed voices, network and microphone approval affect availability. No microphone audio was captured during testing. |
| M22 | Manual trades and dated valuations, weighted average cost, realized and unrealized gains. No broker or live quote service. |

## Local configuration

INR is the default. Ledger entries retain their original amount and currency. The UI converts using the latest manual rate on or before the record date. Absent rates fall back to illustrative constants, so converted figures are demonstrations only. No live exchange service is connected. Budgets, loans, goals and trades use INR as their input unit.

The Windows launcher finds Qwen2.5-0.5B-Instruct Q4_K_M in the workspace at ../../work/qwen.gguf. Its SHA-256 is 74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db. The Java llama.cpp binding uses CPU inference. On another machine, set WW_GGUF to the local model path. The model is available from [Qwen](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF). An optional WW_MODEL name selects a local Ollama endpoint first. Missing runtimes fall back to excerpts. pgvector is optional and unused by the local lexical index.

Uploaded text is stored in the workspace database until removed directly or through account deletion. Deleting a document removes owned chunks with that name in the selected workspace. Keep documents and records synthetic. Never publish the .local directory or share its database credentials.

## Phase 2A API and data model

Nine typed resources now expose list/detail/create/update/delete/scope APIs; optimistic locking, verified family scopes and compatibility routes are implemented and tested. Finance and document data use V5 typed tables. The current browser still uses the old routes and its legacy delete/re-add workflow; later phases will add server-side calculation endpoints and the new edit UI. See [Phase 2A report](PHASE-2A.md) for exact contract and verified status.


## Phase 2B API, calculations and scope

Versioned transaction filters and cursor paging, dashboard, budget status, goal/debt projection and portfolio accounting are implemented and tested. Monetary calculations use BigDecimal; conversion uses the latest scoped manual rate on or before the transaction date, returning unavailable combined values instead of illustrative rates. OWNER/ADMIN/MEMBER/VIEWER roles and explicit transfer/close work at API level. Classification stores scoped corrections; synthetic risk fit is cached, with fixture evaluation reported. Actuator health, dev-only OpenAPI and request IDs are verified. See [Phase 2B](PHASE-2B.md). The existing design remains; later phases cover full frontend role controls, verified RAG, notifications, Unicode PDF, and production deployment.


## Phase 3 assistant and statement import

Scoped PostgreSQL ranked retrieval, paragraph/sentence chunks with offsets, local provider abstraction and exact-quote citation validation, English/Hindi server calculation routing, rate/storage limits and verified SSE are implemented and tested. Optional vector execution and OCR are not verified/installed in this environment. Generic and two synthetic bank formats return server-side duplicate reasons and reconciliation. The current UI uses verified JSON answers; rich streaming UI remains Phase 5. See [Phase 3](PHASE-3.md).


## Phase 4 reports, delivery and jobs

Account-language PDF with embedded Noto fonts, wrapped tables/charts, ₹ and Hindi extraction verified, scoped saved scenario storage, individual opt-ins/timezone/send time, user-specific verified-recipient local notifications, idempotency and retries, and server-side synthetic feed are implemented and tested. In-app read state and one-time unsubscribe confirmation are provided. Advisory transaction locks cover every scheduled job. The existing UI is still the static frontend; optional Mailpit and other deployment providers are not verified locally. See [Phase 4](PHASE-4.md).


