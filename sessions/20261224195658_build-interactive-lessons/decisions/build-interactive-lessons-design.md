# Design of `build-interactive-lessons` as a clean-room tactile, bilingual interactive lesson skill

- Date: 2026-12-24
- Status: Accepted (applied in working tree and synced locally)

## Context

`ai-kit` had skills for readable visual documents (`create-visual-doc`), live screen-share presentations
(`create-visual-presentation`), Markdown review pages (`render-view`), and oral learning checkpoints
(`breakout-session`), but no skill for self-paced, guided interactive HTML lessons with short `Continue`-stepped
screens, deterministic causal-motion diagrams, realistic mocks, and practice with causal feedback.

We studied the pedagogy and Playwright-verified pipeline philosophy of `aula-interativa` (whose repository has no
license file) and combined it with `ai-kit`'s tactile drafting-paper visual craft and bilingual/dual-theme standards.

## Decision

Create `skills/build-interactive-lessons/` from scratch as clean-room original code and prose:

1. **Pedagogy & controls:** 8-movement arc on one running case, one voice per step, single primary `Continue` button,
   subtle `Back` and `↺` replay, Sources drawer, and practice questions that lock `Continue` until answered with causal
   feedback.
2. **Visual & bilingual system:** Three automatic subject-fit tactile presets (`paper`, `archival`, `blueprint`),
   Light/Dark/Auto themes, complete `en-US` and `pt-BR` parity with stateful `EN | PT` toggle, and bundled OFL fonts
   (`Bricolage Grotesque`, `Hanken Grotesk`, `IBM Plex Mono`) embedded inline at pack time with zero external network
   requests.
3. **Fast intake:** At most three questions (opening language, topic, depth 1–3 or exact screen count), inferring visual
   preset silently without an aesthetic questionnaire or multi-pilot pause.
4. **Full Playwright verification pipeline (no PDF/video exporters):** `check_env.mjs`, `pack.mjs`, `capture.mjs`,
   `storyboard.mjs`, `contact_sheet.mjs`, `audit.mjs`, `test_runtime.mjs`, and the `examples/queue-flow/` exemplar.
5. **External shared cache lookup:** Resolve `playwright` and `sharp` from `LESSON_NODE_MODULES`, then
   `~/.cache/build-interactive-lessons/node_modules`, keeping `ai-kit` free of `node_modules/`.

## Consequences

- `ai-kit` stays 100% MIT-clean with zero third-party unlicensed code and zero private paths.
- Users install `playwright` and `sharp` once into `~/.cache/build-interactive-lessons`, after which Claude Code,
  Codex CLI, Cursor, and Antigravity can all build and frame-verify offline bilingual lessons with zero per-session
  configuration.
- Sibling skills (`create-visual-doc`, `create-visual-presentation`, `render-view`, `breakout-session`) route clearly
  to `build-interactive-lessons` when the user wants a guided interactive lesson.
