# Prefer explicit domain-shaped diagrams with `budget.labels = 28` in `build-interactive-lessons`

- Date: 2026-12-24
- Status: Accepted (applied and validated across exemplar + 3 real topics)

## Context

In Round 1 testing of `build-interactive-lessons` across three real technical topics (Web Scraping, Azure Managed
Identities, DevOps Kubernetes Probes), every lesson passed automated Playwright QA (`0` problem frames), yet side-by-side
comparison showed that `aula-interativa` diagrams explained concepts faster and more clearly.

Root-cause inspection of the rendered storyboards revealed two self-inflicted constraints in our initial skill:
- `capture.mjs` capped visible SVG `<text>` labels at `TOO_MANY_LABELS = 14`.
- `SKILL.md` and references nudged authors toward "1–3 word labels" and box-and-arrow graphs with tiny HUD pills.

Together, those pushed Round 1 lessons toward cryptic abbreviations (`Gate 1`, `Geo / DC`, `Rung 4 OK`) instead of
domain-shaped diagrams with explicit plain-language questions, states, formulas, and consequence takeaways.

## Decision

1. Add four explicit explanatory SVG primitives to `templates/kit.js`:
   - `K.slab` — high-contrast plain-language state, formula, or consequence takeaway bar.
   - `K.factCard` — structured `key | value` anatomy card (unified `22px` title / `20px` rows so it stays within one
     type tier and remains crisp on `390px` mobile).
   - `K.checkMark` — clear `✓` / `✗` state badges.
   - `K.bar` — proportional bars for timelines, retry budgets, and scaling comparisons.
2. Raise `capture.mjs` `budget.labels` from `14` to `28` (and align `SKILL.md`, `qa-and-gates.md`, and
   `visual-and-bilingual.md` to `≤ 28` labels and `≤ 5` text colors) while keeping `TEXT_OVERLAP`, `TEXT_COMPETES`,
   `TEXT_REPEATS`, `TEXT_WALL`, `TYPE_SIZES`, and `TEXT_TOO_SMALL` strict.
3. Update the core mechanical rule and exemplar (`examples/queue-flow/lesson.html`) to require matching each concept to
   a domain-shaped visual (ranked ladder, decision matrix with real snippets, proportional multi-lane timeline, fact
   card, or causal flow + consequence slab) rather than defaulting to box-and-arrow topology.

## Consequences

- Round 2 rebuilds of all three real topics replaced terse abbreviations with self-explanatory ladders, decision tables,
  proportional timelines, structured fact cards, and consequence bars while maintaining `0` problem frames across `4,720`
  keyframes and `3,666` motion frames.
- Diagrams remain calm and scannable because overlap, voice-parroting, word-count, size-tier, and color budgets still
  enforce visual restraint.
