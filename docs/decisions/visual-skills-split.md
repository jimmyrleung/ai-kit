# Decision: Clear Boundaries Across Visual and Interactive Learning Skills

- **Date:** 2026-10-21 to 2026-12-24 (consolidated 2026-12-27)
- **Status:** Accepted

## Context

Reviewing long Markdown specs, writing standalone visual guides, presenting live talks, and teaching step-by-step interactive lessons have conflicting typography, cadence, and source-of-truth requirements. Trying to serve them from one skill caused bloated pages, conflicting layout rules, and poor Day-14 lookup.

## Decision

Maintain four distinct, single-job visual/interactive skills in `ai-kit`:

1. **`render-view` (Markdown-backed review views):** Markdown stays authoritative; a standard-library Python script (`skills/render-view/scripts/render_view.py`) assembles one local, git-ignored offline HTML page with source-hash staleness checks. Supports guided `Explore` journeys, interactive experiments/exhibits (`topology`, `states` simulator, `graph`, synced `code`/`diff`), `Read` source order, `Review` decision cards, and implementation tours returning answers through `Respond`. Uses the C2 "Quiet Studio" design system (`specs/render-view-redesign/`) with full-width diagrams and DOM-first text for translation and XSS safety.
2. **`create-visual-doc` (v3 standalone guides & references):** Builds new offline HTML guides, explainers, and handbooks where the HTML file itself is the source. Uses the v3 "Calm Text, Expressive Diagrams, Day-14 Utility" balance: fixed `15–17px` body scale (never `vw`-scaled root font size), visible structure instead of nested `<details>`, bespoke SVG craft, inline term tooltips, searchable glossary, and always-on `en-US` + `pt-BR` and Light/Dark/Auto themes.
3. **`create-visual-presentation` (live decks & talks):** Separate skill for screen-shared presentations and demos with stage typography (`18–21px` body), one focal beat per view, keyboard presenter stepping, live Q&A switches, and bilingual/dual-theme parity.
4. **`build-interactive-lessons` (guided interactive lessons):** Clean-room MIT skill with an 8-movement arc, single `Continue` button, three tactile presets (`paper`, `archival`, `blueprint`), inline bundled OFL fonts, bilingual/dual-theme parity, Playwright frame verification via external cache (`~/.cache/build-interactive-lessons/node_modules`), and explicit domain-shaped diagrams (`K.slab`, `K.factCard`, `K.checkMark`, `K.bar`, `budget.labels = 28`).

## Consequences

- Each skill obeys "one skill, one job" with explicit `When NOT to use` routing in its frontmatter and body.
- `render-view` keeps deterministic rebuilds and hash-checked freshness, while `create-visual-doc`, `create-visual-presentation`, and `build-interactive-lessons` have full creative freedom within ergonomic guardrails.
