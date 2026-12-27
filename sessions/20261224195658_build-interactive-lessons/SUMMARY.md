# Build interactive lessons skill, Round 2 diagram upgrade, and host sync

On 24 December 2026 we created the clean-room [build-interactive-lessons](../../skills/build-interactive-lessons/SKILL.md)
skill (bringing `ai-kit` to 23 live skills), tested it across three real technical topics in two rounds, upgraded the
diagram kit and mechanical budgets after side-by-side comparison, installed shared Playwright/Sharp tooling in
`~/.cache/build-interactive-lessons`, synchronized all local coding agents, and updated repository documentation.

## Decisions made

- [Build interactive lessons design](decisions/build-interactive-lessons-design.md). Built a clean-room skill combining
  short Continue-stepped screens, an 8-movement arc, deterministic causal motion, and frame-by-frame Playwright QA
  (without PDF/video exporters) with `ai-kit`'s tactile drafting-paper visual system (`paper`, `archival`, `blueprint`),
  always-bilingual (`en-US` + `pt-BR`) Light/Dark parity, bundled OFL fonts, and fast 3-question intake.
- [Explicit domain-shaped diagrams](decisions/explicit-domain-shaped-diagrams.md). Added `K.slab`, `K.factCard`,
  `K.checkMark`, and `K.bar` in `templates/kit.js` and raised `capture.mjs` `budget.labels` from `14` to `28` while
  keeping overlap, voice-echo, word-wall, size-tier, and color checks strict so diagrams explain clearly in plain
  language instead of falling back to terse box-and-arrow shorthand.
- Added automatic `~/.cache/build-interactive-lessons/node_modules` resolution to
  [lib.mjs](../../skills/build-interactive-lessons/scripts/lib.mjs) so Node/Playwright tooling stays outside `ai-kit`
  (preserving repo hygiene and `portability.yml` scans) while working with zero env vars across all local coding agents.

## Learnings and surprises

- **Over-tight label caps force cryptic diagrams:** Capping SVG text labels at `14` and instructing "1–3 word labels"
  led Round 1 lessons to overuse generic box-and-arrow graphs and tiny HUD pills. Side-by-side review against real
  lessons exposed the gap immediately; Round 2 rebuilt all three real-topic lessons cleanly (`4,720` keyframes and
  `3,666` motion frames total, `0` problem frames).
- **Parallel multi-topic testing beats a single exemplar:** Building three distinct real topics surfaced seven real
  runtime/CSS defects missed by the exemplar (mobile `.mock-bar` truncation, long token wrapping in
  `.sc-question`/`pre`/`.code-cut-pin`, multi-slider `.lp-control` wrapping, short-edge `sendPacket` inversion,
  `shield`/`cylinder` label pinch, `.sc-term` punctuation wrap, and a stale `≤ 14` rubric row in `qa-and-gates.md`).
- **`npm --prefix <dir> init -y` ignores `--prefix`:** Running `npm --prefix ... init -y` from the repo root wrote an
  unwanted `package.json` into `cwd`. Using `npm --prefix <dir> install playwright sharp` directly avoids it.
- **Keep `node_modules/` outside `skills/<name>/`:** `.github/workflows/portability.yml` runs `skill_dir.rglob("*.md")`
  over every tracked skill directory, so local `node_modules/` inside a skill would pull package Markdown files into
  local link checks.

## Existing local skill candidate (new evidence — no duplicate draft)

- [register-new-skill.md](../20261115074909_ui-process-registration/skills/register-new-skill.md) already covers the
  end-to-end registration workflow we executed (`sync-skills.py`, `INVENTORY.md`, `README.md`, local portability check).
- **New evidence for a future refresh of that draft:**
  - Include Antigravity (`~/.gemini/config/skills.json`) and Cursor compatibility roots alongside Claude Code and Codex.
  - Check sibling skills' `When NOT to use` handoffs (e.g., `create-visual-doc`, `create-visual-presentation`,
    `render-view`, `breakout-session`) when adding a sibling capability.
  - Document optional external runtime dependencies (e.g., Node/Playwright cache) in both `README.md` and `INVENTORY.md`.
  - Replace the hardcoded user home path in the draft with `~/`-style notation.

## Dead ends — what did NOT work

- **Strict `TOO_MANY_LABELS = 14` + "1–3 word labels":** Produced under-explained diagrams compared to explicit
  domain-shaped diagrams; replaced by `budget.labels = 28` plus `K.slab`, `K.factCard`, `K.checkMark`, and `K.bar`.
- **Mixed `24px` title / `18px` rows in `K.factCard`:** Tripped `TYPE_SIZES` (5 tiers) and mobile `TEXT_TOO_SMALL`
  (`10.6px`); fixed by unifying to `22px` title / `20px` rows (single tier) and removing nested `.sc-visual > .sc-full`
  padding.
- **`npm --prefix <dir> init -y` in setup docs:** Ignored `--prefix` and created `package.json` in `cwd`; removed from
  `README.md` and `SKILL.md` and deleted the accidental root `package.json`.

## Open tasks and next step

1. Review unstaged changes in `ai-kit` (`git status` / `git diff`) and commit cleanly (**keep
   `specs/tweak-create-visual-docs/` out of commits**, as it contains local paths from an earlier session).
2. Restart open Claude Code, Codex CLI, and Cursor sessions so each reloads the 23-skill catalog, then verify live
   trigger discovery for `build-interactive-lessons`.
3. Remove temporary local comparison lesson outputs outside `ai-kit` once side-by-side review is finished.

## References

- Pedagogy reference studied (clean-room only, no license): `https://github.com/gabrielgreco1/skills/blob/main/aula-interativa/SKILL.md`
- Bundled OFL font licenses: `skills/build-interactive-lessons/assets/fonts/OFL-*.txt`
- Runtime self-test: [test_runtime.mjs](../../skills/build-interactive-lessons/scripts/test_runtime.mjs)
- Prior session: [20261224132217_visual-doc-v3-and-presentation-split](../20261224132217_visual-doc-v3-and-presentation-split/SUMMARY.md)

## Files touched (unstaged in `ai-kit`, no commits made)

- **Modified (`git diff --stat HEAD`: 4 files, `+56 / -10`):** [INVENTORY.md](../../INVENTORY.md),
  [README.md](../../README.md), [skills/breakout-session/SKILL.md](../../skills/breakout-session/SKILL.md),
  [skills/render-view/SKILL.md](../../skills/render-view/SKILL.md) (cross-routes were also added to untracked
  [skills/create-visual-doc/SKILL.md](../../skills/create-visual-doc/SKILL.md) and
  [skills/create-visual-presentation/SKILL.md](../../skills/create-visual-presentation/SKILL.md)).
- **New (`skills/build-interactive-lessons/`, 37 files):** `SKILL.md`, 6 reference guides (`references/*`),
  `assets/fonts.css` + 10 WOFF2 files + 3 OFL licenses, 4 runtime templates (`templates/{player.css,motion.js,kit.js,player.js}`),
  8 scripts (`scripts/*.mjs`), and 4 exemplar files (`examples/queue-flow/*`).
- **Host setup outside repo:** Installed `playwright` + `sharp` in `~/.cache/build-interactive-lessons/`; ran
  `sync-skills.py` and `sync-skills.py --check` (`23` canonical skills, `46` links across `~/.claude/skills/` and
  `~/.agents/skills/`, plus `~/.gemini/config/skills.json` serving `skills/`).
- **Pre-existing uncommitted items left untouched:** `sessions/20261224120637_create-visual-doc-skill/`,
  `sessions/20261224132217_visual-doc-v3-and-presentation-split/`, and `specs/tweak-create-visual-docs/`.

## Verification

- Zero-config `check_env.mjs --channel chrome` and `test_runtime.mjs --channel chrome` (no `LESSON_NODE_MODULES` set):
  **passed** (`470,434` bytes packed, `600/600` keyframes `0` problems, `167/167` motion frames `0` problems, `30/30`
  audit checks `0` problems, `10/10` injected defects caught).
- Round 2 real-topic lessons outside repo (Web Scraping, Azure Managed Identities, DevOps Kubernetes Probes):
  **all passed** (`4,720` keyframes and `3,666` motion frames, `0` problem frames, all `ready-with-recorded-review`).
- Python 3.12 portability validation (`23` live skills, frontmatter, counts, local Markdown links), `py_compile`, Codex
  conflict test, `sync-skills.py --check`, zero-comment scan, and public-repo leak scan: **all passed**.
