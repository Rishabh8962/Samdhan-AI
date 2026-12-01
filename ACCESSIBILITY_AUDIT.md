# Accessibility Audit — Samadhan AI

## 1. Semantic Landmarks & Keyboard Navigation
- Every workspace view and landing section uses semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`, `<section>`, `<article>`).
- Interactive buttons and links expose clear `:focus-visible` high-contrast outlines (`2px solid #4338ca` defined in `src/index.css`).
- Modals (`Analyze & Ingest Complaint`, `Watch Overview`) and Slide-Over Detail Drawers include `role="dialog"`, `aria-modal="true"`, descriptive `aria-label`s, and explicit keyboard-reachable close buttons.

## 2. Form Labels, Tables & Visual Contrast
- All selects, inputs, and search controls carry explicit `<label htmlFor>` pairings or `sr-only` / `aria-label` attributes.
- Data tables use `<th scope>` header semantics and `.tabular-nums` (`font-variant-numeric: tabular-nums`) on numeric KPIs, dates, counts, and quality scores for clean column scanning.
- Crystal-clear glassmorphism cards (`glass-surface`, `crystal-glass-card`) pair frosted translucent light surfaces (`rgba(255,255,255,0.84)`) with dark slate text (`#0f172a`) and navy glass dark sidebars (`rgba(17,24,58,0.90)`) with crisp white text to maintain readable contrast.
- Reduced-motion preference (`@media (prefers-reduced-motion: reduce)`) disables non-essential animations globally.
- Interactive elements use descriptive labels and color + text/icon status indicators (never relying on color alone for severity or verification status).
