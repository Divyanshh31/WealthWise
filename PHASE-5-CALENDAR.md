# Phase 5 calendar and navigation polish

25 Dec 2026 UTC. Live site: http://127.0.0.1:8080/.

- The reporting-month filter is now a handcrafted, keyboard-accessible month calendar with previous/next year, a selectable year grid, current-month shortcut, selected month styling, and Escape/outside-click dismissal. It uses the existing cream/mint/coral design tokens in light and dark mode; no OS-rendered dropdown.
- Sidebar navigation hides its native scrollbar, still supports wheel, touch and keyboard scrolling, and becomes denser at shorter viewport heights. Other scrollbars are slim and theme-aware.
- TypeScript/Vite build and 4 unit tests passed. 7 Playwright workflows passed, including reporting month changes, year selection, dark mode, keyboard navigation at short viewport, and hidden-scrollbar scrolling. Mobile calendar fits 390px viewport. Previous release and database unchanged; local deployment only.
