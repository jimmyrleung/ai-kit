---
name: build-interactive-lessons
description: "Builds a self-contained bilingual (en-US and pt-BR), light-and-dark interactive HTML lesson on any topic — short guided screens, one Continue button, deterministic causal-motion diagrams, realistic mocks, and practice with causal feedback — verified frame by frame with Playwright. Use when the user wants to learn a topic interactively, turn material into a guided step-by-step lesson, or build a course screen set. For readable guides or references, use create-visual-doc. For live screen-share talks, use create-visual-presentation."
---

# build-interactive-lessons — tactile, causal interactive HTML lessons

Build one self-contained offline HTML lesson that a learner wants to finish: clear focus on every screen,
one primary **Continue** button, tactile drafting-paper visuals in Light and Dark themes, complete English
(`en-US`) and Brazilian Portuguese (`pt-BR`) copy, causal animations that prove how the system works,
verified tool or artifact mocks, and practice questions with causal feedback.

Correct facts and deterministic rendering are required, not sufficient. A cluttered, ugly, or confusing
screen is a defect with the same priority as a factual mistake.

## Two non-negotiable mechanical rules

1. **One voice per step — and explicit diagrams.** Never put competing narration prose in two places
   (each step has one single voice line under the stage, or the scene owns the voice in `explain` /
   `hero` / `practice` via `data-voice="scene"`). The header is a quiet label, never a competing sentence.
   Inside diagrams, prefer **explicit, self-explanatory plain language** — real questions, states, formulas,
   code snippets, and a clear consequence bar (`K.slab`, e.g., `token + role = access`, `no password in any
   of them`, `probe allows: 10 × 6 = 60 s`) — instead of cryptic 1–2 word shorthand (`Gate 1`, `Geo / DC`),
   while never echoing the narration sentence below.
2. **Motion that proves the mechanism.** Generic fade-in boxes or decorative pulses do not count as motion.
   A real named object travels along a named directed path between distinct components, and state or
   counters change *because* it arrives. Cover the voice line: the motion alone must still tell what happened.

## When to use

- "Teach me X with an interactive lesson", "turn these notes or docs into an interactive lesson",
  "build a step-by-step interactive course on X", "quero aprender X em uma aula interativa".

## When NOT to use

- A readable guide, handbook, explainer, or Day-14 reference people skim and search → `create-visual-doc`.
- A live presenter-driven deck, talk, or screen-share pitch → `create-visual-presentation`.
- Reviewing an existing Markdown spec, techspec, decision round, or PR → `render-view`.
- Oral comprehension check on material already studied → `breakout-session`.
- Editing this skill itself → skip the learner intake below and validate changes with `scripts/test_runtime.mjs`.

## Fast intake: at most three questions

Reuse answers already given in the prompt or conversation. Ask only what is missing:

1. **Opening language?** `en-US` or `pt-BR`. Every lesson ships complete in both languages with a top-bar
   `EN | PT` toggle; this sets which language opens first.
2. **What do you want to learn?** Accept a topic, problem, question, system, tool, or source material.
3. **What depth?** `1` (light), `2` (medium), `3` (deep) — or an exact screen count.

| Depth | Scope | Typical short screens |
| --- | --- | --- |
| 1 | One central mechanism, one real case, one application | 10–14 |
| 2 | Mechanism, variation, real proof, two to three practices | 18–26 |
| 3 | Internal mechanisms, limits, failure modes, transfer | 30–40 |

Infer silently without asking: **tone** (technical reader → start directly at the concrete system problem,
no story fluff), **target viewport** (skip mobile review only if the user explicitly says desktop-only), and
**visual preset** (`paper`, `archival`, or `blueprint` + subject accent from
[references/visual-and-bilingual.md](references/visual-and-bilingual.md)). Depth is scope, not prior
knowledge; default to `2` if delegated. Never add an aesthetic questionnaire or pause for multi-pilot
approval.

## Read before acting

| Stage | Read | Provides |
| --- | --- | --- |
| Before brief and script | [references/pedagogy-and-arc.md](references/pedagogy-and-arc.md) | Learner rules, 7 decisions, 8-movement arc, screen kinds, writing craft, real proof, practice design |
| Before visual design | [references/visual-and-bilingual.md](references/visual-and-bilingual.md) | Tactile Paper / Archival / Blueprint presets, Light/Dark/Auto tokens, 5 semantic roles, typography, SVG shapes, EN + PT-BR parity |
| Before coding and motion | [references/motion-and-runtime.md](references/motion-and-runtime.md) | Causal motion contract, deterministic helpers, `LessonMotion` / `LessonKit` / `LessonPlayer` API |
| At every gate (P1–P5) | [references/qa-and-gates.md](references/qa-and-gates.md) | 1–5 rubric, P1–P5 gates, 3-role self-critique, mechanical checks, storyboard & contact-sheet review |
| Reference exemplar | `examples/queue-flow/` (`brief.md`, `script.md`, `sources.json`, `lesson.html`) | End-to-end working bilingual Light/Dark exemplar exercising all 6 screen kinds and narrow mobile recomposition |

## Five-gate production pipeline

Keep working files in `$WORK` (default `lessons/<slug>/work/`) outside the skill folder. Deliver only the
single packed offline HTML file (`lessons/<slug>/index.html`, or the path the user requested).

1. **Check tooling.** Run `node $SKILL/scripts/check_env.mjs --channel chrome`. The scripts automatically
   probe `LESSON_NODE_MODULES`, `~/.cache/build-interactive-lessons/node_modules`, and the working directory.
   If `playwright` or `sharp` is missing, install them once outside the repo:
   `mkdir -p ~/.cache/build-interactive-lessons && npm --prefix ~/.cache/build-interactive-lessons install playwright sharp`
   (add `npx --prefix ~/.cache/build-interactive-lessons playwright install chromium` if Chrome is not installed,
   or install into `$WORK/tooling` and pass `LESSON_NODE_MODULES=$WORK/tooling/node_modules`).
2. **Research and decide — Gate P1 (`brief.md`).** Copy [references/brief-template.md](references/brief-template.md)
   to `$WORK/brief.md` and record all 7 decisions, the single running case with verified computed outputs,
   dependency map, and chosen visual preset + subject accent. Verify real tool commands, output formats,
   measurements, or primary docs (read-only; execute commands when possible) and save sources to
   `$WORK/sources.json`.
3. **Script every screen — Gate P2 (`script.md`).** Copy [references/script-template.md](references/script-template.md)
   to `$WORK/script.md`. Write one row per step with arc movement, screen kind, step ID, EN voice, PT-BR
   voice, and causal motion spec (`real object · from → to · state change · active part`). Pass the
   read-aloud check in both languages, verify every term is defined before use, alternate screen kinds
   (never more than three identical kinds in a row), and keep case claims distinct from general rules.
4. **Assemble and check early — Gate P3 (first 2–3 screens).** Copy `assets/` and `templates/` into
   `$WORK/source/` (keeping `assets/fonts.css`, `assets/fonts/`, `templates/player.css`, `motion.js`,
   `kit.js`, `player.js`), start `$WORK/source/lesson.html` from `examples/queue-flow/lesson.html`, and
   build the first 2–3 screens. Pack, capture keyframes, and inspect the storyboard in both Light and Dark
   themes before building the rest so palette, typography, and SVG craft are locked early.
5. **Animate and build full lesson.** Keep `render({ state, time, motion, lang, t })` pure and deterministic:
   no clocks, unseeded randomness, or CSS transitions on stage elements. Match each concept to its clearest
   **domain-shaped diagram form** (ranked ladder, decision matrix with real snippets, proportional timeline
   with `K.bar`/`K.checkMark`, anatomy `K.factCard`, or causal `K.node`/`K.edge`/`K.sendPacket` flow paired
   with a plain-language `K.slab` takeaway bar — never force every screen into a generic box-and-arrow graph).
   Provide `narrow` SVG layouts for wide diagrams so mobile labels stay crisp (`≥ 11 px` hard minimum, target
   `≥ 14 px`). Write idiomatic `en-US` and `pt-BR` together from shared model data so numbers and states
   never drift across languages.
6. **Review in cycles — Gate P4 (storyboard, motion, audit, self-critique).**
   - Pack `$WORK/source/lesson.html` into `$WORK/out/index.html`.
   - Capture keyframes across desktop (`1440x900`) and mobile (`390x844`, unless desktop-only), both
     languages (`en-US,pt-BR`), and both themes (`light,dark`), plus motion at 30 fps on the primary viewport.
   - Generate storyboards (desktop Light & Dark, both languages, mobile, and wrong-answer practice scenarios)
     and motion contact sheets (`--stride 3`).
   - Open and visually inspect every storyboard sheet and motion sheet. On every screen, mentally cover the
     voice and check if the visual repeats it, cover the visual and check if the voice repeats labels, and on
     mechanism screens confirm motion alone tells the story.
   - Write lesson-specific functional tests in `$WORK/test_lesson.mjs` (model math, every quiz option's
     feedback, Continue lock, language/theme switching state preservation) and run `audit.mjs`.
   - Record the 3-role self-critique (Beginner Learner, Domain Expert, Art Director) and 1–5 rubric scores
     in `$WORK/quality.md`, record per-group visual findings in `$WORK/qa/motion/review.json`, and run
     `audit.mjs --require-visual`. Fix findings, re-pack, re-capture, and repeat until every dimension scores
     `≥ 4` and layout/audit problems are zero.
7. **Deliver — Gate P5.** Copy the final verified single HTML to `lessons/<slug>/index.html`, open it in a
   real browser (unless the user asked not to), and report the absolute file path, one-line navigation hint
   (`Continue` or `→ / ←`, plus `EN | PT` and `Auto | Light | Dark` in the top bar), verification summary,
   any limitations, and a note that temporary capture files in `$WORK/qa/` can be removed.

## Core invariants

- **Complete 8-movement arc on one running case:** hook → revelation → vocabulary → model → mechanism → real
  proof → practice (predict, vary, diagnose on a *new* case) → closing back to the hook.
- **Single primary action (`Continue →` / `Continuar →`),** always in the same position; subtle `Back` and
  `↺` replay; no media play/pause/scrub bar; practice blocks `Continue` until answered.
- **One voice per step** and **visual calm:** display + body + mono typography only, ≤ 4 text size tiers per
  scene, ≤ 5 text colors, ≤ 28 diagram labels, zero inline source citations (sources live in the Sources
  drawer). Diagram callouts state explicit facts, formulas, or consequences without parroting the voice line.
- **Bilingual + Dual-Theme parity:** complete `en-US` and `pt-BR` and Light, Dark, and System (`Auto`)
  themes in one offline file; toggling language or theme keeps exact `slide`, `step`, `time`, and `inputs`.
- **Deterministic pure render:** same `{ slide, step, time, inputs, lang, theme }` produces the exact same
  frame even when seeking out of order; `prefers-reduced-motion` jumps cleanly to step endpoints.
- **Honest labeling:** mocks use verified formats and display a clear `Simulation` / `Simulação` badge;
  illustrative values are labeled clearly; zero external network requests.

## Commands

Use absolute paths for `$SKILL` (this skill folder) and `$WORK` (the lesson working folder):

```bash
node $SKILL/scripts/check_env.mjs --channel chrome
node $SKILL/scripts/pack.mjs $WORK/source/lesson.html --out $WORK/out/index.html
node $SKILL/scripts/capture.mjs $WORK/out/index.html --out $WORK/qa/kf --mode keyframes --viewports 1440x900,390x844 --langs en-US,pt-BR --themes light,dark --channel chrome
node $SKILL/scripts/storyboard.mjs $WORK/qa/kf/manifest.json --viewport 1440x900 --lang en-US --theme light
node $SKILL/scripts/storyboard.mjs $WORK/qa/kf/manifest.json --viewport 1440x900 --lang pt-BR --theme dark
node $SKILL/scripts/storyboard.mjs $WORK/qa/kf/manifest.json --viewport 390x844 --lang en-US --theme light
node $SKILL/scripts/storyboard.mjs $WORK/qa/kf/manifest.json --viewport 1440x900 --lang en-US --theme light --scenario wrong
node $SKILL/scripts/capture.mjs $WORK/out/index.html --out $WORK/qa/motion --mode motion --fps 30 --viewports 1440x900 --langs en-US --themes light --channel chrome
node $SKILL/scripts/contact_sheet.mjs $WORK/qa/motion/manifest.json --stride 3
node $SKILL/scripts/audit.mjs $WORK/out/index.html --capture $WORK/qa/motion/manifest.json --out $WORK/qa/audit.json --channel chrome
```

Omit `--channel chrome` to use Playwright's bundled Chromium. Run `node $SKILL/scripts/test_runtime.mjs` when
editing this skill itself.

## Stop rule

Finish only when Gates P1–P5 pass, every rubric dimension in `$WORK/quality.md` is `≥ 4`, storyboards and
motion contact sheets were visually inspected in Light and Dark themes and both languages, automated audit
checks pass with zero layout or bilingual defects, and the final packed HTML opened cleanly offline. If any
check could not run, report the exact gap and never claim it passed.
