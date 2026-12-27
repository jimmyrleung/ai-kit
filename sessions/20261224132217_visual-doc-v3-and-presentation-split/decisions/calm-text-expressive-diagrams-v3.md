# Adopt "Calm Text, Expressive Diagrams, Day-14 Utility" (v3) for create-visual-doc

- Date: 2026-12-24
- Status: Accepted (applied in working tree)

## Context

Three v1 pilots across two different topics shared the same failure modes despite distinct color palettes: aggressive
`vw`-scaled typography (`21–26px` body, `68–77px` `h1`), `100vh` splash heroes, ephemeral auto-playing captions on
static ideas, primary actions hidden inside nested `<details>` accordions to stay below `<100` words/screen, and no
glossary or inline term help for returning readers.

Clean-room A/B piloting tested two candidate rule sets on both documents:
- **v2 (calm utility):** Fixed `16px` body, visible structure, open contacts/errors, and glossaries solved usability
  immediately, but SVGs became flat UI rectangles and both independent pilots converged toward similar layouts.
- **v3 (calm utility + bold diagram craft):** Preserved every v2 ergonomic and Day-14 lookup win while restoring
  bespoke 2.5D/tactile SVG depth, distinct role silhouettes, inline stroke icons, curved Bézier conduits, and smooth
  packet animations paired with persistent clickable step lists.

## Decision

Update `skills/create-visual-doc/` (skill body, `references/forms.md`, `references/fresh-reader.md`,
`references/languages-and-themes.md`, `references/TEMPLATE.md`, `scripts/reading-load.js`, and
`scripts/check-languages.js`) to codify the v3 balance as guardrails and anti-patterns — without imposing a house
layout:

1. Fixed `15–17px` reading scale (`16px` root, capped headings, compact opening; never `vw`-scaled root font-size).
2. Break walls of prose with visible structure (cards, tables, diagrams, code) rather than `<100` words/screen caps
   or nested `<details>`.
3. Elevate primary SVG craft while earning every animation (static visuals for static concepts; persistent clickable
   step lists for animated flows; coupled companion panel allowed, 3+ pane crammed dashboards banned).
4. Default inline term tooltips + searchable/filterable Glossary for domain-heavy docs, visible sticky phase links,
   and first-class surfacing of contacts, lead times, and real error strings.
5. Verify dynamic `en-US`/`pt-BR` placeholder syncing, computed font bounds, and Day-14 lookup in `fresh-reader.md`
   and `reading-load.js`.

## Consequences

- Models retain full freedom over visual identity, color system, diagram metaphor, and page structure while staying
  within comfortable reading ergonomics.
- `reading-load.js` now guards against long unbroken prose stretches, oversized fonts, and hidden/nested accordions
  instead of rewarding empty vertical padding.
