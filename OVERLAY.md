# Source archive notes (Phase 2A/2B)

This is a complete source snapshot. It excludes .local, target, .git and the portable runtime. The preferred restore is a fresh source directory, with an existing local database backed up separately. If overlaying an earlier checkout, first safely relocate the following obsolete root files to a backup outside backend/src/main/java; their replacements now live in feature subpackages. Do not delete user data or V1–V4 migration scripts.

```
backend/src/main/java/in/wealthwise/Accounts.java
backend/src/main/java/in/wealthwise/Audit.java
backend/src/main/java/in/wealthwise/AuthLimits.java
backend/src/main/java/in/wealthwise/Documents.java
backend/src/main/java/in/wealthwise/Ledger.java
backend/src/main/java/in/wealthwise/Lifecycle.java
backend/src/main/java/in/wealthwise/LocalAnswer.java
backend/src/main/java/in/wealthwise/Models.java
backend/src/main/java/in/wealthwise/Planning.java
backend/src/main/java/in/wealthwise/Problems.java
backend/src/main/java/in/wealthwise/Reminders.java
backend/src/main/java/in/wealthwise/Reports.java
backend/src/main/java/in/wealthwise/Sessions.java
backend/src/main/java/in/wealthwise/TestFeed.java
backend/src/main/java/in/wealthwise/Workspace.java
```

Keep WealthWise.java. See PHASE-2A.md, PHASE-2B.md and README.md. This source archive is not a database backup.

