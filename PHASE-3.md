# Phase 3 — Grounded AI assistant, ranked retrieval and statement import

**Status:** implemented and verified using local PostgreSQL 17, H2 regression tests, and Chrome. App: http://127.0.0.1:8080/. All example data is fictional. No live bank or bureau provider is used.

## Changed files

- V7 Flyway migration `db/migration/V7__document_retrieval.java`: character offsets, PostgreSQL generated tsvector and GIN index, optional pgvector columns when extension exists.
- `documents/`: DocumentRepository, DocumentChunker, DocumentTextExtractor, Documents, DocumentsController, RetrievalService, GroundingService, AssistantService, LlmClient, OllamaClient, LlamaCppClient, ExtractiveClient, LocalAnswer, StatementParser, StatementParsers, StatementService.
- `ledger/Ledger.java`: validation helper hidden from JSON; `static/app.js`: server-routed question and statement preview, verified quote display and explicit save fields.
- Configuration: `backend/src/main/resources/application.properties` (auto local provider, vector disabled, storage cap, timeout, OCR disabled).
- `Phase3Test.java`, `tools/StageV7.java`, `tools/stage-v7.ps1`, `tools/phase3-browser.cjs`, `tools/export-openapi.ps1`, `examples/synthetic-bank-a.csv`, `examples/synthetic-bank-b.csv`.
- Updated OpenAPI export, README, FEATURES, this report and source ZIP.

## New and updated routes

| Route | Input / result |
|---|---|
| POST /api/v1/assistant/ask | Scope query, question, language and optional month; audited answer, provider, retrieval mode, hits, verifiedCitations, insufficientEvidence, unverifiedCitations and optional calculationTable. |
| GET /api/v1/assistant/ask/stream | Scope, question, language, month query; SSE token events followed by final citations event. |
| POST /api/v1/assistant/ask/stream | Same as ask body, SSE. |
| POST /api/v1/statements/preview | Authenticated multipart file and scope; typed entries, invalid line numbers, per-row reasons, optional reconciliation and parser name. |
| POST /api/ask, /api/preview | Compatible legacy adapters; new grounded/server parser result retains prior answer/hits and entries/invalid fields. |
| POST/DELETE /api/documents | Scoped upload/delete, chunk cap, offsets and audit. |

All assistant and document queries verify the current account and accepted membership; private items are excluded in shared scope. A viewer cannot index or delete shared evidence. A document question loads no private ledger records, and calculation tools use Phase 2B's verified scope.

## Retrieval, local providers and grounding

- PostgreSQL ranks with `ts_rank_cd` on the generated `search_vector` and a GIN index. SQL binds terms and filters on the authenticated workspace before ranking. H2 tests use deterministic token ranking behind the same interface. Search terms are de-noised and bounded.
- Paragraph/sentence boundaries are preferred between roughly 500–800 characters. New chunks have original extracted-page char_start/char_end, page number and document ID. Old chunks did not record dependable offsets; these remain null rather than inventing coordinates. Old evidence remains searchable.
- `LlmClient` implementations: configurable shared-HttpClient Ollama JSON generation; lazy local GGUF llama.cpp on a bounded single-thread queue; deterministic extractive fallback. Auto chooses configured local providers then fallback; ww.ai.provider can choose a provider. WW_OLLAMA_URL, WW_MODEL, WW_GGUF and ww.ai.timeout-seconds can be configured. No external AI endpoint is required. The app reports which provider actually answered.
- The model receives delimited untrusted excerpts and JSON schema instructions. The server requires exact document/page and quote substrings before emitting citation coordinates. A fabricated quote is rejected, recorded as unverifiedCitations, and a safe extractive/insufficient-evidence answer is used if required. Quote verification checks source existence; it does not mathematically prove entailment for every generated sentence.
- Optional pgvector code uses local Ollama embeddings, dimension/model checks and reciprocal rank fusion when enabled and available. It is off by default. The portable PostgreSQL installation lacks the vector extension; actual tested mode is PostgreSQL FTS. pgvector Compose/embedding execution is not verified here.
- English and Hindi income, spending, budgets, goals, loan payments/EMI, balance, savings and largest-expense questions route to server calculations, not generative estimates; missing rates prevent unsupported comparison. Document-related words take precedence for evidence questions.
- SSE emits verified/fallback answer tokens then the final citation payload; provider output is buffered for verification rather than forwarding unverified raw generation tokens. Existing browser uses the verified JSON endpoint; SSE is available for the Phase 5 client.
- Six requests per user per minute with the existing bounded rate limiter (separate assistant bucket), two-million-character account document storage cap by default, synthetic upload limit and audited ASSISTANT_ASKED events without question text.

## Statement parser behavior

- Generic signed CSV and text/PDF rows remain supported.
- Synthetic A: Transaction Date, Description, Debit, Credit, Currency. Synthetic B: Value Date, Narration, Withdrawal, Deposit, Balance, optional Opening Balance and Closing Balance lines. No real bank branding or provider.
- Server reasons distinguish VALID, INVALID_ROW, DUPLICATE_EXISTING and DUPLICATE_IN_FILE; existing duplicates are checked against owned records in the verified scope and the save route still enforces deduplication. Preview does not write data. Optional reconciliation compares opening plus statement net to closing balance.
- OCR hook is defined and disabled by default; no OCR implementation/provider is installed. PDFs require searchable text in the current configuration.
- The existing frontend displays checked quotes and uses server-provided duplicate flags; on confirm, only typed ledger fields are submitted.

## Migration and backups

V1–V6 unchanged. Real PostgreSQL rollback rehearsal retained all 16 existing document chunks and verified a scoped synthetic query with positive text rank plus the GIN index. Optional vector availability was false. Offline pre-V7 backup: `.local/pre-v7-postgres17-backup`, verified 1,392 files and 69,162,754 bytes. Flyway confirmed V7 applied after tests and backup, and local health is UP. All previous backups and source checkpoints remain local. No database, credentials, mailbox, or runtime model binaries are included in ZIP.

## Test results

| Check | Verified |
|---|---|
| .\dev.ps1 test and build | PASS — 42 Java tests, 0 failures/errors/skips |
| Phase3Test | 5 new tests: chunk offsets; exact quote/fabrication rejection; scoped evidence and prompt-injection fixture; Hindi/English calculation routing; generic/A/B parsing, duplicate reasons, reconciliation and preview-save; SSE, rate limit, cap and audit |
| tools/stage-v7.ps1 | PASS PostgreSQL rollback rehearsal: 16 retained chunks, FTS rank and GIN |
| tools/smoke.ps1 | PASS |
| node tools/acceptance.mjs | PASS — original two-account scope, CSV, evidence, revoke, planning, reminder/feed flows |
| node tools/identity-browser.cjs | PASS |
| node tools/phase2b-browser.cjs | PASS |
| node tools/phase3-browser.cjs | PASS — synthetic upload, verified citation, calculation tool, duplicate statement preview and save, no JS errors |
| tools/export-openapi.ps1 | PASS — 50 documented routes |
| Actuator health | UP |

A first Chrome import-confirm test caught a serialization incompatibility: a Bean Validation boolean helper was included in preview JSON. Removed it from JSON, mapped explicit fields at confirm, added a preview-to-save regression, rebuilt and reran all scripts.

## Manual checklist

1. Sign in to the local app using fictional data. Upload examples/loan-terms.txt in the AI assistant. Ask about prepayment penalty; verify the displayed quote and page number against the actual document.
2. Create a family and upload separate private/shared documents. Ask in family scope from a second verified member; confirm only shared evidence is cited. Revoke membership and confirm family request denied.
3. Ask "expenses" and "कितना खर्च हुआ" in the chosen workspace; check server calculation source and scoped amount.
4. Import examples/synthetic-bank-a.csv and examples/synthetic-bank-b.csv, check duplicate reasons, invalid rows and reconciliation before confirming. Reimport and verify duplicates do not get saved.
5. Use the dev OpenAPI to exercise GET/POST SSE, check token and final citations events, then test rate limits. Run existing and new test scripts.
6. If using pgvector later, deploy a compatible PostgreSQL with vector extension and a configured local embedding model before enabling vector. Existing portable database will need a future new migration to add vector columns; never edit applied V7.

## Open items

- Optional vector mode is implemented but not verified on this PC; portable PostgreSQL supports tested FTS. No OCR provider configured.
- The new SSE API sends only verified output, not raw live provider tokens. The legacy UI uses JSON; full streaming rendering is a Phase 5 task.
- Quote validation is not proof of complete answer entailment or production-grade financial advice. Use synthetic data only.
- Phase 4 multilingual PDF, notification outbox, scheduler locks and server-side feed; Phase 5 React/TypeScript, PWA/accessibility; Phase 6 CI/CD and production hardening remain later phases.

