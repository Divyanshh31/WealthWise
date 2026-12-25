# Phase 5 cinematic frontend refresh

Local release on 25 Dec 2026 UTC. Website: http://127.0.0.1:8080/. Existing PostgreSQL data and backend are unchanged; previous tested JAR is retained as a local rollback.

## Effects and where to try them

- Curtain slide + logo cover on each load/reload; clip reveal on navigation; login ribbon reveal.
- Text decode on route and sign-in headings; rolling digit odometer for dashboard values.
- Circular dark/light theme wipe from the theme control (CSS fallback if browser lacks View Transitions).
- Savings-goal drag lift/reorder, plus accessible up/down controls.
- Account avatar fan-out for actual settings, family and sign-out actions.
- Stacked dismissible success notifications with SVG checkmark draw.
- Financial snapshot depth carousel, cycling the current card with previous/next, click or keyboard.
- Transactions: left swipe or More actions to reveal Delete, confirmation before deleting, collapse only after API success.
- Reduced-motion preference disables or shortens effects; desktop/mobile dashboard widths visually verified.

Validation: TypeScript/Vite package, Vitest 4/4, six catalog parity checks, 4/4 Playwright scenarios including motion, existing ledger workflows, family scope, and no desktop horizontal overflow. Axe reported no violations on tested transactions screen. Local deployment only; prior Phase 5 limitations and pending Phase 6 are unchanged.
