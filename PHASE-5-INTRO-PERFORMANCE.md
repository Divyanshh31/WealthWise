# Phase 5 introductory homepage and animation performance

25 Dec 2026 UTC. The original local app, http://127.0.0.1:8080/, now shows a proper introduction with twelve existing feature descriptions, an illustrative sample dashboard, how-it-works steps, and demo, sign-in and create-account entry points. The brand on the authenticated header returns home. Existing PostgreSQL data is untouched.

Performance: replace snapshot-based dark-mode wipes with a compositor-friendly moving sheet; pause the curl field during sweeps; batch the procedural field into four strokes and precompute its velocity grid; avoid per-frame React digit updates and chart rerender animations; replace automatic WebGL ribbon loading with the existing rendered visual; isolate theme state.

Measured on same laptop using Chrome headless 1440x900 requestAnimationFrame callbacks, not a guarantee for every hardware/load condition:
- Before: dark sweep 37.3 average FPS; opening curtain 76.9 average FPS, p95 27.6ms.
- Staged final: curtain 138.3 average FPS, theme sweeps 80.6/95.5/85.9, idle 144, authenticated reload curtain 134.
- Live warmed run: curtain 136.9, theme 80.4/90.4/87.9, idle 139.3, authenticated reload curtain 55.1. One cold live run also dipped below 60 on a theme sweep and refresh; startup scheduling remains a performance target. Frame rates are averages, and individual dropped frames still occur.

TypeScript/Vite built; 4 unit tests and ten functional browser scenarios passed (reduced-motion event assertion rerun using a MutationObserver). One accessibility advisory remains on the brand label. This continues to be a local synthetic-data demo, not production financial software.
