# Phase 5 palette and first-paint refresh

Deployed locally at http://127.0.0.1:8080/ on 25 December 2026 (UTC).

- Actual curtain markup and critical CSS are served in the original HTML, before React or any lazy route loads. It holds, then slides left/right on load and refresh. Reduced motion retains a shorter visible wipe.
- Live procedural curl noise uses a divergence-free 2D flow derived from a scalar noise potential. Theme-aware particles animate behind the UI; the loop pauses when hidden and uses a static field under reduced motion.
- Light palette: cream #f9f7e8, mint #b5dcd8, coral #ffa4a4 and blush #ffbabb. Dark mode derives from these same hues with dark teal-tinted surfaces, cream text and coral/mint highlights.
- New service worker fetches the current shell HTML from the running server first; only shell pages are cached, never protected financial API responses.
- Production bundle and four Vitest tests passed, all six locale keys consistent, six Playwright scenarios passed including first HTML paint with React blocked, real moving background, reduced motion, refresh, and prior motion/data workflows. Measured actual curtain panel translation. Responsive screenshots verified 1440px and 390px without page overflow.
- Previous release JAR retained locally; existing PostgreSQL data untouched. Existing Phase 5 demo limitations and pending Phase 6 remain.
