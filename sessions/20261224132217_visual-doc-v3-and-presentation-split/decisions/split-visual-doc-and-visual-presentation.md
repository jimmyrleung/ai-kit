# Split visual documents and live presentations into separate skills

- Date: 2026-12-24
- Status: Accepted (applied in working tree)

## Context

The initial `create-visual-doc` skill tried to cover both solo technical documentation/guides and screen-shared
walkthroughs in one set of rules ("on a shared screen, text and figures grow with the window", `<100` words per
screen, large full-width beats). In practice, those presentation rules broke reading and working documents: body
text reached 21–26 px on 1920–2560 px monitors, essential steps hid behind nested accordions, and Day-14 reference
lookup was slow. Meanwhile, `render-view` already handles deterministic Markdown spec/PR reviews.

## Decision

Maintain three clearly bounded visual skills in `ai-kit`:

1. **`create-visual-doc` (updated to v3):** New standalone HTML guides, explainers, handbooks, references, and async
   one-pagers meant for solo reading, active work beside a terminal/editor, and Day-14 lookup. Calm fixed `15–17px`
   reading scale, open scannable structure, bespoke diagrams, inline term tooltips, and searchable glossary.
2. **`create-visual-presentation` (new, refined from v1):** Standalone interactive HTML presentations, visual decks,
   demos, and live screen-share talks. Bounded stage typography (`18–21px` body, capped headlines), one focal idea per
   beat, keyboard-first presenter stepping (`ArrowRight`/`Space`/`ArrowLeft`/`G`/`N`), live Q&A switches, no rogue
   autoplay, and always-on `en-US` + `pt-BR` and Light/Dark/Auto themes.
3. **`render-view` (unchanged architecture):** Standardized, git-ignored review views compiled deterministically from
   existing Markdown specs, techspecs, decision rounds, and PR tours with source-hash staleness checks and a
   structured `Respond` loop.

## Consequences

- Each skill follows `write-skills` ("one skill, one job") without conflicting mode flags.
- `render-view` keeps repeatable review muscle memory and fast rebuilds instead of trading determinism for layout
  novelty.
- Trigger routing across the three skills is explicit in all three `SKILL.md` descriptions and `When NOT to use`
  sections; real-world routing for `create-visual-presentation` still needs validation on a live talk task.
