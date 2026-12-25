# WealthWiseAI Phase 5 local deployment

Release date: 25 December 2026 (UTC).

The tested Phase 5 React frontend is deployed on the original laptop project on http://127.0.0.1:8080/. The existing PostgreSQL ledger on loopback port 55432 and its eight migrations were retained; the staging rehearsal used a separate physical copy on port 55433. The original Phase 4 artifact and a verified cold database checkpoint remain in the local-only backup folder, excluded from source archives.

## Verified

- React 18 / TypeScript / Vite production bundle and Maven package built successfully.
- Updated i18next, React Router and Zod, with compatible React bindings and form resolver; npm audit --omit=dev reported 0 vulnerabilities.
- 47 Java tests, 4 Vitest tests, and all six locale catalog key-set checks passed.
- 3 Playwright workflows passed on the isolated PostgreSQL rehearsal: synthetic demo and edit/refresh/logout, statement import and calculation assistant with Hindi preference, and scoped family transaction sharing. Axe reported zero violations on the tested transaction screen.
- Original 8080 health UP; live browser confirmed the React dashboard, synthetic transactions, deep-link refresh/session and sign-out. No uncaught UI errors.

## Scope and remaining work

This is a local Phase 5 demo deployment, not a public or production financial service. Phase 5 has incomplete offline/background sync, full i18n coverage, legacy adapter removal, strict style CSP, full app accessibility and Lighthouse/bundle acceptance. Development-tool dependencies still have audit findings. Phase 6 is not started. Use synthetic data only.

## Start / stop

Open http://127.0.0.1:8080/. If stopped, use Start WealthWise.cmd to build and launch, or run PowerShell .\dev.ps1 run to launch the existing verified JAR without rebuilding. Stop Local Stack.cmd stops the local Java and database processes. Keep backups private; never push or share .local or the database.
