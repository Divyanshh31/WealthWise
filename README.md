# WealthWise AI

[Watch the product tour](https://wealthwise-showcase.vercel.app) · [Explore the workspace guide](WORKSPACE-GUIDE.md)

WealthWise combines a React frontend with a Java backend and PostgreSQL for personal and family finance. The hosted preview shows the homepage and 50-second video tutorial. Run the full stack locally for accounts, dashboards and the assistant. Use fictional data only.

To reproduce the static preview, run `npm ci` and `npm run build -- --mode showcase --outDir dist` inside `frontend`. Copy `frontend/vercel.json` into `frontend/dist` before deploying the static build to Vercel. The routing rules let workspace links open and refresh directly.

## Phase 5 local deployment

React 18 frontend is served at http://127.0.0.1:8080/. See [PHASE-5.md](PHASE-5.md) for verified scope, local startup, and remaining limitations. Existing PostgreSQL data is preserved. This is a synthetic-data demonstration, not a public production release. The legacy documentation below describes prior Phase 4 capabilities; its old browser selectors are not Phase 5 acceptance tests.

# WealthWise AI · Local Java workspace

Open [WealthWise](http://127.0.0.1:8080/) and click **Explore with sample data** to try the website, Java API, local AI and PostgreSQL together. This creates a disposable login with synthetic records. Demo accounts are scheduled for deletion 24 hours after creation. Use **Create account** with a fictional email and a unique test password to revisit your own workspace. Use fictional data only.

See [Feature guide](FEATURES.md) for the scope, examples and limitations. The original standalone HTML prototype remains separate.

## On this Windows laptop

Open [the local developer page](http://127.0.0.1:8080/) while the server is running. If it is down, double-click **Start WealthWise.cmd**. This runs tests, builds the JAR, starts the database if needed and launches the API. Keep the terminal open. Avoid starting another instance on the same port. Use Ctrl+C in that terminal to stop Java, then **Stop Database.cmd**. For a background instance use **Stop Local Stack.cmd**.

Open the project folder in your editor and import backend/pom.xml as Maven. Java 21, Maven 3.9.11, dependencies and portable PostgreSQL 17.12 are installed under ../../work relative to this directory. Keep the workspace together. No system PATH changes are necessary. The PostgreSQL cluster and local credentials live under .local and are excluded from Git. Do not share that directory or use this setup with sensitive financial data.

From PowerShell in this folder, run these tasks individually.

```powershell
.\dev.ps1 test
.\dev.ps1 build
.\dev.ps1 start
.\tools\smoke.ps1
```

Tests use an isolated in-memory H2 database. The smoke test requires the running server on port 8080 and inserts a new synthetic account and INR expense in the local PostgreSQL database on port 55432. The script discards the random account login. Flyway manages schema changes in backend/src/main/resources/db/migration. Add new migrations instead of editing applied ones.

## API

JSON requests use Content-Type application/json. GET /health checks the database. POST /api/auth/register accepts email and password (12 or more characters, at most 72 UTF-8 bytes). POST /api/auth/login accepts the same fields and returns accessToken and expiresIn. Send Authorization with Bearer followed by the token on all protected routes. Access tokens last up to 15 minutes. POST /api/logout revokes the whole current session. See [Phase 1](PHASE-1.md) for all identity contracts, tests and changed files.

| Route | Purpose |
|---|---|
| GET /api/me | Read email, language and currency. Defaults are en-IN and INR. |
| PUT /api/me/preferences | Set language and currency independently, for example {"language":"hi-IN","currency":"USD"}. |
| POST /api/transactions | Record an expense or income. See example below. |
| GET /api/transactions | Latest 100 personal records. |
| GET /api/summary?month=2026-12 | Income, expenses and net by original currency for that month. |

```json
{"description":"Train ticket","amount":125.75,"currency":"INR","kind":"EXPENSE","date":"2026-12-24"}
```

Supported codes are INR, USD, EUR, GBP, CAD, AUD, AED and JPY. Amounts must be positive. Use INCOME or EXPENSE. Preferences support en-IN, hi-IN, mr-IN, bn-IN, te-IN and ta-IN. The API groups monetary records by original currency. The browser applies dated manual exchange rates and illustrative defaults.

## Other environments

With Java 21 and Maven installed, use `mvn test` or `mvn package` in backend. Set WW_JWT_SECRET as described below. Supply a PostgreSQL database named wealthwise owned by the wealthwise role, set DB_PASSWORD and optionally DB_URL, then run `java -jar target/backend-1.0.0-SNAPSHOT.jar`. The optional compose.yaml provides a separate pgvector-capable database on port 55433 if Docker is installed. Set WW_VECTOR_PASSWORD, run `docker compose up -d`, and point DB_URL at jdbc:postgresql://127.0.0.1:55433/wealthwise with DB_PASSWORD matching WW_VECTOR_PASSWORD. This alternative does not share data with the installed database.

## Identity configuration

The Windows launcher selects `dev` unless SPRING_PROFILES_ACTIVE is explicitly set. For a stable signing key, supply WW_JWT_SECRET via the environment from a secret manager. The value must be standard Base64 for at least 32 random bytes. Reuse the same value across restarts. Never commit or print the key. A missing key causes startup to fail outside dev. Only dev without prod may generate a temporary key. Changing the signing key invalidates prior access tokens. Database-backed refresh families remain subject to expiry and revocation. The test-only signing fixture under src/test/resources is excluded from the executable JAR.

Use a separate browser profile per simultaneous account. The refresh cookie requires HTTPS or a browser that treats the local loopback origin as trustworthy. Refresh uses POST /api/auth/refresh with X-WW-Refresh set to 1. Send X-WW-Session with the login response's sessionId to prevent a tab switching accounts. The website stores only this session identifier in sessionStorage. Access tokens live in memory.

Verification and recovery use synthetic text messages, never real delivery. The launcher writes to `.local/synthetic-mail`. When launching directly, the default is `synthetic-mail` under the process working directory. Override with `ww.mail-dir`. The directory must be private. Anyone who can read it can redeem its codes. Do not include it in source control or exports.

## Verification

To run the local integration checks from the repository with Node 22+ and the server running, use `node tools/acceptance.mjs`. This adds two fictional accounts and records. Use the default local test inbox with no SMTP configuration for this test. No banking credentials are needed.

## Phase 2A checkpoint

The backend is grouped into feature packages with typed finance storage and scoped, optimistic-lock CRUD under /api/v1. The existing website still works through deprecated adapters. Local Flyway migration V5 is applied. See [PHASE-2A.md](PHASE-2A.md) for contracts, migration counts, backup location, regression results and limitations. Use `tools/stage-migration.ps1` for an isolated PostgreSQL rehearsal; use `-Existing` only before applying V5. No production data/providers.


## Phase 2B checkpoint

Flyway V6 is applied on the local app. Server-calculated dashboard, filtered transaction pages, manual-rate conversion with explicit missing-rate handling, family roles, cached synthetic ML, structured request logs, and dev Swagger/OpenAPI are available. See [PHASE-2B.md](PHASE-2B.md) for exact routes and verification. Run tools/export-openapi.ps1 from the dev profile; docs are not exposed outside it. The legacy frontend now fetches server calculations; scenario inputs remain INR. The offline pre-V6 backup is local only.


## Phase 3 checkpoint

Flyway V7 is applied. The assistant ranks scoped document excerpts using PostgreSQL full-text search, validates exact quotes, routes English/Hindi personal-number questions to Phase 2B services, and offers a verified SSE endpoint. Optional pgvector and OCR remain disabled (portable PostgreSQL has no vector extension). Statement preview now returns server duplicate reasons and supports the fictional layouts in examples/synthetic-bank-a.csv and synthetic-bank-b.csv. See [PHASE-3.md](PHASE-3.md) for tests, provider configuration and limitations.


## Phase 4 checkpoint

Flyway V8 is applied. Local reports embed licensed Noto fonts and include scoped server calculations, current conversion provenance, category bars, debts, goals and saved scenarios. The app has verified-account notification preferences, a retryable local synthetic outbox, in-app inbox, and a background synthetic bank provider independent of the browser. Job locks use PostgreSQL transaction-scoped advisory locks. See [PHASE-4.md](PHASE-4.md) for contracts, licensing, checks and limitations. Optional Mailpit is localhost only. No real providers.



## Cinematic frontend refresh
See [PHASE-5-MOTION.md](PHASE-5-MOTION.md) for the motion walkthrough and verification.

## First-paint curtain and curl palette
See [PHASE-5-PALETTE.md](PHASE-5-PALETTE.md) for the latest design and verified startup behavior.
