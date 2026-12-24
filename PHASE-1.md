# Phase 1 • Accounts and access

The local app is at [127.0.0.1:8080](http://127.0.0.1:8080/). Use fictional accounts and amounts. The supplied ZIP is a complete-file overlay for the existing repository. It excludes the database, local mail, runtime installations and all generated build files.

## Changed files

- [.gitignore](.gitignore)
- [README.md](README.md)
- [FEATURES.md](FEATURES.md)
- [PHASE-1.md](PHASE-1.md)
- [dev.ps1](dev.ps1)
- [tools/acceptance.mjs](tools/acceptance.mjs)
- [tools/identity-browser.cjs](tools/identity-browser.cjs)
- [tools/StageMigration.java](tools/StageMigration.java)
- [backend/src/main/java/in/wealthwise/Accounts.java](backend/src/main/java/in/wealthwise/Accounts.java)
- [backend/src/main/java/in/wealthwise/WealthWise.java](backend/src/main/java/in/wealthwise/WealthWise.java)
- [backend/src/main/java/in/wealthwise/Audit.java](backend/src/main/java/in/wealthwise/Audit.java)
- [backend/src/main/java/in/wealthwise/AuthLimits.java](backend/src/main/java/in/wealthwise/AuthLimits.java)
- [backend/src/main/java/in/wealthwise/Problems.java](backend/src/main/java/in/wealthwise/Problems.java)
- [backend/src/main/java/in/wealthwise/Lifecycle.java](backend/src/main/java/in/wealthwise/Lifecycle.java)
- [backend/src/main/java/in/wealthwise/Sessions.java](backend/src/main/java/in/wealthwise/Sessions.java)
- [backend/src/main/java/in/wealthwise/Workspace.java](backend/src/main/java/in/wealthwise/Workspace.java)
- [backend/src/main/java/in/wealthwise/Documents.java](backend/src/main/java/in/wealthwise/Documents.java)
- [backend/src/main/resources/db/migration/V4__identity_and_audit.sql](backend/src/main/resources/db/migration/V4__identity_and_audit.sql)
- [backend/src/main/resources/static/app.js](backend/src/main/resources/static/app.js)
- [backend/src/main/resources/static/visual/design.css](backend/src/main/resources/static/visual/design.css)
- [backend/src/test/java/in/wealthwise/IdentityTest.java](backend/src/test/java/in/wealthwise/IdentityTest.java)
- [backend/src/test/resources/application.properties](backend/src/test/resources/application.properties)

## Identity contract and behavior changes

- The Windows launcher uses dev unless SPRING_PROFILES_ACTIVE is set. Provide a persistent Base64 WW_JWT_SECRET of 32 decoded bytes or longer. Only dev without prod may omit it. The signing fixture under test resources is public and must never be deployed.
- Existing login, registration, profile, family, ledger and logout URLs remain. Access tokens issued before V4 lack a persistent session and require a new login. Subsequent tokens carry a session ID. The server checks that session on protected requests. Logout, password changes, resets, account deletion and reuse invalidate the applicable access immediately. Logout invalidates one login session, password changes and resets invalidate all for the account.
- Login and refresh return accessToken, expiresIn and sessionId. The rotating 30-day absolute refresh session has an HttpOnly, Secure, SameSite=Strict cookie restricted to /api/auth/refresh. Only a digest is stored. POST refresh requires X-WW-Refresh set to 1 and rejects cross-site browser requests. The website sends X-WW-Session to avoid switching tabs into another account. Use separate browser profiles for different users. Renewal runs about a minute before expiry and on same-tab reload. Sessions ending after failed refresh can still interrupt an unsaved form.
- The previous family invitation 404 for unregistered recipients is removed. The endpoint saves the normalized address without testing registration. Owners see their pending invitations. Acceptance needs a verified account matching the address. An existing accepted member keeps access. One family per account still applies. The owner can revoke an invitation with the existing removal action.
- Login and registration use separate fixed windows per process, each allowing 40 attempts per client address and 6 per normalized email per minute after validation. HTTP 429 includes Retry-After. Counters reset on process restart and are not shared across instances. Duplicate registration retains 409 DUPLICATE_EMAIL.
- Validation and other API errors return application/problem+json with code and errors. The CSP restricts scripts to local files, temporarily allows inline event attributes and styles, and blocks frames. HSTS is set for secure requests in prod. The local HTTP server does not terminate TLS.
- Synthetic verification and reset messages are files, not external emails. Protect the local mailbox as private test data. Codes are single use, last 30 minutes, and are replaced on resend. Used or expired messages are removed on scheduled cleanup. This build is not suitable for real accounts.

## New routes

| Method and route | Input | Authorization |
|---|---|---|
| POST /api/auth/refresh | Cookie and refresh headers above | Current unrevoked session only |
| POST /api/me/verification | No body needed | Current account, synthetic resend |
| POST /api/me/verify | code | Current account and matching unused verification code |
| POST /api/auth/forgot-password | email | Public, same 202 for known and unknown valid addresses |
| POST /api/auth/reset-password | code, password | Valid reset code determines the account |
| POST /api/me/password | currentPassword, password | Signed-in account with current password |
| DELETE /api/me | currentPassword, confirmation set to DELETE | Signed-in account with current password |

Registration accepts an optional demo flag only for the sample address format. The existing profile response adds verified and is_demo. Secret values and passwords should never be pasted into issues or saved in source.

## Data and retention

V4__identity_and_audit.sql adds account flags and the auth_sessions, refresh_tokens, account_tokens, family_invites and audit_events tables. It moves unaccepted memberships to invitations and leaves accepted memberships and finance rows in place. It recognizes older sample accounts by the generated email pattern and two matching seeded ledger entries. The scheduler runs after 30 seconds and then every five minutes, removing flagged demo accounts at age 24 hours or later. Older unmarked accounts without those markers are retained.

Account deletion removes owned ledger rows, items, messages, reminders, test feeds, pending invitations to the address, memberships, codes and sessions. Family ownership passes to the earliest-created remaining accepted non-demo account, then to a demo account if necessary. A family without a successor closes. Other members' records are preserved. Audit entries survive with a null actor on account deletion. Events record identifiers and actions, never financial descriptions, email codes, passwords or JWTs. Document deletions are logged per removed chunk.

No applied migrations were edited. V4 does not copy or normalize the items table. Typed financial tables and the changes to pre-existing double-based planning and model arithmetic remain in Phase 2. No money calculations were introduced in this phase.

## Tests and manual checks

Run from the wealthwise directory in PowerShell. The smoke and acceptance scripts use the running local stack. The Java migration rehearsal uses a temporary PostgreSQL schema in a rolled-back transaction. The optional browser test requires Chrome, Node and Playwright. Use the provided Node runtime with NODE_PATH pointing to its node_modules folder if Playwright is not installed globally.

```powershell
.\dev.ps1 test
.\tools\smoke.ps1
node tools/acceptance.mjs
node tools/identity-browser.cjs
..\..\work\jdk21.0.13_1\bin\java.exe -cp ..\..\work\repo\org\postgresql\postgresql\42.7.10\postgresql-42.7.10.jar tools/StageMigration.java
```

19 Java tests passed, including 10 new IdentityTest cases. These cover profile and key rules, HSTS, refresh reuse, isolation between accounts, stored logout across recreated JWT decoders, error responses, rate-limit headers, code lifetime and binding, password changes, invitations, account deletion, ownership transfer and demo expiry. The PostgreSQL rehearsal, smoke script, updated two-account acceptance script and Chrome test passed. The decoder persistence test recreates the decoder against the same database. It is not a production deployment test.

1. Open **Create account** with a fictional address. In **Settings → Verify email**, paste the code from the latest matching VERIFY message under `.local/synthetic-mail`. Refresh the page and confirm that the dashboard returns. Test a resend and check that the earlier code is rejected.
2. Choose **Family → Create family → Invite member** with an unregistered fictional address. In a separate browser profile, register that address, verify, then open **Family → Accept**. Share and withdraw a sample transaction. Refresh the second browser after each change.
3. Choose **Sign out → Forgot password?**. Submit the test email and use its newest RESET message. Sign in with the new password. In **Settings → Change password**, set a different test password and sign in again.
4. Using only a disposable test family, open **Settings → Delete account**, confirm the test password and type DELETE. Verify the surviving member owns the family and retains their own records.
5. Select **Explore with sample data** to check the demo notice in Settings. The expiry test uses an artificially aged H2 fixture, so no manual wait or modification of the development database is needed.

## Documentation

README.md covers launch profiles, keys, refresh and mailbox configuration. FEATURES.md updates M01–M02, the invitation walkthrough and data retention. The original demo HTML remains separate. The working website is served by Spring.
