# Phase 5 top drawer

25 Dec 2026 UTC. Local site: http://127.0.0.1:8080/.

Permanent sidebar and bottom tabs removed. The top header Menu opens a three-layer animated drawer with the twelve existing sections grouped into Everyday finance, Wealth & planning, and Connected workspace. Active section highlighted using the existing mint/coral palettes; links preserve workspace, month and period filters. Native modal dialog provides Escape, keyboard focus restoration, backdrop dismissal, and reduced motion support. Mobile drawer scrolls without visible native scrollbar. Dashboard uses the full width when navigation closes.

TypeScript/Vite package, 4 unit tests and 8 Playwright workflows passed, including twelve drawer sections, desktop and mobile navigation, focus/close, calendar, transaction actions, privacy scope, first-paint curtain and curl noise. Desktop 1440px and mobile 390px width confirmed. No backend or database modifications; previous JAR retained.
