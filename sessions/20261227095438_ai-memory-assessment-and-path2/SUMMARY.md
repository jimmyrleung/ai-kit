# `ai-memory` assessment, bilingual visual doc, Multi-PC Sync, and Path 2 plan

Across 26–27 December 2026 we audited `ai-kit`'s 23 live skills and `/close` + `/improve` feedback loop, analyzed
`akitaonrails/ai-memory` (`v3.8.3`, commit `0ae52a5`) directly from source, inspected all 4 local coding-agent homes
(`~/.claude`, `~/.codex`, `~/.gemini`, `~/.agents`) read-only, wrote the full assessment in
[assessment.md](../../specs/ai-memory-assessment/assessment.md), piloted 3 distinct visual directions, built and
verified the bilingual (`en-US` + `pt-BR`) Light/Dark offline guide at
[index.html](../../specs/ai-memory-assessment/visual/index.html), and added both Multi-PC Sync topologies and
**Path 2 (Zero-New-Software Alternative + One-Off Full `sessions/` Harvest & Cleanup)** for managed work PCs.

## Decisions made

- [Two-Plane Split and Path 2 Strategy](decisions/two-plane-and-path2-strategy.md). Pair `ai-memory` (Plane 1:
  automatic operational capture, search, and handoffs) with slimmed `ai-kit` (Plane 2: human-gated `/improve` +
  `render-view` + `write-skills`) — do not replace `/improve` (since `ai-memory` excludes `SKILL.md` governance and
  `design-rules-promotion.md` is unimplemented) and do not rebuild `ai-memory` (~180k prod / ~629k test Rust LOC).
- **Hybrid visual direction:** Combined Pilot A's warm parchment/slate interactive atlas shell (2.5D Strata +
  Plain/Technical inspector + 4-Host Wiring Topology + 3-Way Comparator) with Pilot B's Wrong-vs-Right Symlink Cutaway
  and Animated Two-Plane Signal Trace plus Pilot C's Scope Lab and open copyable Phase 0–2 Rollout & Day-14 Gotcha
  lookup.
- **Multi-PC Sync topologies (Options A / B / C):** Documented `ai-memory`'s hard `1 server per <data_dir>` rule
  (never sync a live `<data_dir>` over Git, OneDrive, or Dropbox) and preserved `ai-kit` + `sync-skills.py` as new-PC
  bootstrap alongside private `~/.agents` Git for Plane 2.
- **Path 2 (Zero-New-Software Evolution of `ai-kit`):** Added as a first-class alternative for managed work PCs where
  unsigned `ai-memory.exe` (SignPath `#2772` pending), hook process spawning, unapproved Docker Hub images, or
  outbound tunnels risk EDR/SecOps alerts. Covers 4 steps (~60–70% of the benefit, 0 new binaries/daemons, 100%
  Personal ↔ Work PC parity).
- **One-Off Full `sessions/` Harvest & Cleanup (5 safe phases, NOT a permanent 24th skill):** Anti-overengineering
  choice — run once per repo as a reusable checklist (dry-run on `ai-kit`'s 17 unconsolidated folders first) to scan
  external links, distill into 4 buckets (`docs/decisions/`, `docs/gotchas/`, grouped skill drafts, newest
  `sessions/HANDOFF.md`), obtain owner sign-off, fix links, and safely delete legacy `sessions/` folders before
  archiving `consolidate-sessions`.
- **Folded 3 trimmed `/improve` anti-rot guardrails + updated `2026-12-27` baseline into Plane 2 / Path 2:** Added
  **"Code / Hook Before Prose"**, **"Replace, Don't Append"**, and extending existing
  `skills/improve/scripts/improve_queue.mjs` with YAML header clustering + a pure-`fs` `audit` subcommand (`<100 ms`:
  always-loaded bytes, non-kit skill copies, `SKILL.md` `> 200` lines / `12 KB`), intentionally skipping fragile
  60-day multi-host log scraping and Python subprocess wrappers. Reflected the completed `2026-12-27` cleanup baseline
  (`22` live skills, `7,120 B` `root/AGENTS.md`, `24` AWS copies + `4` third-party skills + `.cursor/` + `.trash/` +
  global `hyperframes` already removed).

## Learnings and surprises

- **Critical public-repo symlink hazard:** `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, and `~/.agents/AGENTS.md`
  symlink straight into tracked `ai-kit/root/AGENTS.md` (`7,292 B`). Running `ai-memory install-instructions` or
  `profile apply` globally edits the public repository in place.
- **Cross-agent fragmentation in live data:** `~/.codex` holds `2,603` threads (`1.08 GB`) with `0` extracted native
  memories (`memories_1.sqlite`); `~/.claude` holds `27` memory `.md` files (`54 KB`) + `24` duplicated AWS skill
  copies (and misses `4` third-party skills present in `~/.agents/skills/`); `~/.gemini` holds `98` brain dirs and
  splits MCP configs across `3` files; `~/.orca/agent-hooks/` already runs across all `3` active CLIs (`16`/`9`/`4`
  events); `~/.agents/observations/` holds `1,305` files (`1,189` indexed in Round 1 with `52` supporting `8` patches
  = `4.4%` yield; `116` pending in `6` days; CSV omits `Disposition`).
- **Windows `python` vs. `node`:** Default `python` / `py` resolves to the Microsoft Store stub (`exit 1`), while
  `node` is directly on `PATH` (and `uv`-managed Python 3.12 exists separately). Zero-dependency Node `.mjs` scripts
  are the most reliable default for portable `ai-kit` helper scripts.
- **`create-visual-doc` HTML/CSS catches from Playwright & independent Fresh Readers:** Global
  `code { white-space: nowrap; }` collapsed multi-line `<pre class="cmd-block"><code>` blocks onto 1 line;
  hover+click tooltip race needed a `popPinned` flag; `#path2` subheading needed `scroll-margin-top: 84px` to clear
  the sticky topbar; `check-languages.js` enforces strict 1:1 digit and `<code>` parity across `en-US` and `pt-BR`.
- **Concurrent working-tree edits present in `ai-kit`:** Before implementing Path 2, inspect the uncommitted changes
  already in the repo (including `skills/improve/scripts/improve_queue.mjs`,
  `skills/consolidate-sessions/scripts/consolidate_sessions.mjs`, `root/AGENTS.md`, and `tasks-breakdown` archived to
  `archive/v3/`) so Path 2 extends existing scripts cleanly instead of duplicating them.

## Dead ends — what did NOT work

- **Default Windows `python` / `py` and unguarded PowerShell `Get-FileHash`:** Store stub failed (`exit 1`) and
  missing `Get-FileHash` output silently compared `$null -eq $null` as `True`; switched to `node` and `uv` Python 3.12.
- **Syncing a live `ai-memory` `<data_dir>` across PCs via Git/OneDrive/Dropbox:** Violates `ai-memory`'s single-writer
  SQLite + `libgit2` invariant and risks corruption.
- **Turning the one-off `sessions/` harvest into a permanent 24th skill:** Unnecessary maintenance surface for a
  one-time per-repo cleanup; kept as a 5-phase checklist inside Path 2 Step 3.

## Open tasks and next step

1. Start **Path 2 — Step 1** (slim `/close` + fixed `sessions/HANDOFF.md` + negative-filter 5-field YAML observations
   + 1-line `root/AGENTS.md` pickup rule) or **Step 2** (extend `skills/improve/scripts/improve_queue.mjs` with YAML
   header grouping + pure-`fs` `audit`, add `"Code / Hook Before Prose"` + `"Replace, Don't Append"` + relative script
   paths in `skills/improve/SKILL.md`, and add `REJECTED.md`).
2. Run the **Path 2 — Step 3** one-off harvest dry-run on `ai-kit/sessions/` (`17` unconsolidated folders), then
   finish **Step 4** (`~/.agents/memory/profile.md`, remaining `2` leftover `tasks-breakdown` junctions, empty
   `~/.agents/learning/`, and split MCP entries).
3. Decide whether to delete the `3` preserved visual pilot files under
   `specs/ai-memory-assessment/visual/pilots/` and stage/commit `specs/ai-memory-assessment/` when ready.

## References

- Upstream repository studied (`v3.8.3`, commit `0ae52a5`, SignPath `#2772`): `https://github.com/akitaonrails/ai-memory`
- Input prompt: [spec.md](../../specs/ai-memory-assessment/spec.md)
- Full assessment: [assessment.md](../../specs/ai-memory-assessment/assessment.md)
- Offline bilingual visual doc & brief: [index.html](../../specs/ai-memory-assessment/visual/index.html),
  [brief.md](../../specs/ai-memory-assessment/visual/brief.md)

## Files touched (unstaged in `ai-kit`, no commits made)

- **Created/updated in this session (`specs/ai-memory-assessment/`, untracked):**
  - [assessment.md](../../specs/ai-memory-assessment/assessment.md) (`48,007 B`)
  - [brief.md](../../specs/ai-memory-assessment/visual/brief.md) (`21,853 B`)
  - [index.html](../../specs/ai-memory-assessment/visual/index.html) (`159,986 B`)
  - `specs/ai-memory-assessment/visual/pilots/pilot-a-atlas.html`, `pilot-b-dossier.html`, `pilot-c-fieldguide.html`
- **Private observation persisted outside `ai-kit`:**
  - `~/.agents/observations/20261227095438_create-visual-doc-css-and-parity-traps.md`
- **Concurrent/pre-existing uncommitted items in `ai-kit` NOT touched by this session:**
  - `git diff --stat HEAD`: `21` tracked files (`+81 / -810`, including `root/AGENTS.md`, `INVENTORY.md`, `README.md`,
    `14` `skills/*/SKILL.md`, and `tasks-breakdown` moved to `archive/v3/`) plus untracked `scripts/`,
    `skills/improve/scripts/improve_queue.mjs`, `skills/consolidate-sessions/scripts/consolidate_sessions.mjs`,
    `skills/create-implementation-plan/scripts/check_plan.mjs`, `tests/test_sync_skills.py`, and
    `archive/references/aula-interativa/`.

## Verification

- Playwright across `en-US` and `pt-BR` at `1366x768`, `1920x1080`, and `768x1024`: `16px` body, `38px` `h1` (`32px`
  at `768px`), `26px` `h2`, `0` horizontal overflow, `0` nested `<details>`, `0` console errors, `0` external requests,
  `0` SVG clips.
- `check-languages.js`: `368` bilingual pairs, `0` missing, `0` digit/code mismatches; `0px` scroll drift on `EN ↔ PT`
  switch; `#path2` anchor clears sticky topbar cleanly (`84px` top offset); Light (`en-US`) and Dark (`pt-BR`)
  screenshots visually inspected.
- Public-repo leak scan & zero-comment check across `assessment.md`, `brief.md`, and `index.html`: `0` leaks, `0`
  HTML/CSS code comments.
