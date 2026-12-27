# ADR: Two-Plane Feedback Boundary & Path 2 Zero-New-Software Alternative

- **Date:** 2026-12-27
- **Status:** Accepted (strategy documented; implementation starts next session)
- **Context:** Full audit of `ai-kit` (`23` skills, `/close` + `/improve` + `consolidate-sessions`), `akitaonrails/ai-memory`
  (`v3.8.3`, commit `0ae52a5`), and all `4` local agent homes (`~/.claude`, `~/.codex`, `~/.gemini`, `~/.agents`).

## Decision

1. **Maintain a strict Two-Plane Split — do not replace `/improve` and do not rebuild `ai-memory` inside `ai-kit`.**
   - **Plane 1 (Operational Memory & Handoff):** Session continuity, searchable project gotchas/decisions, and
     cross-agent handoffs.
   - **Plane 2 (Meta-Workflow & Skill Governance):** Human-gated curation of `root/AGENTS.md`, `ai-kit` skills, and
     repo-local skills via slimmed `/close` → `/improve` → `render-view` → owner-approved patches.
2. **Adopt Path 2 (Zero-New-Software Evolution of `ai-kit`) as a first-class path for managed work PCs.**
   - Because `ai-memory` is not approved corporate software (unsigned `ai-memory.exe` through `v3.8.3` / SignPath
     `#2772`, hook spawning on every tool turn, unapproved Docker Hub image, or external tunnel risk EDR/SecOps
     alerts), evolve `ai-kit` in `4` plain Markdown + Git steps:
     1. Slim `/close` to overwrite `1` fixed `sessions/HANDOFF.md` per repo, route durable facts to
        `docs/gotchas/<topic>.md` and `docs/decisions/<topic>.md`, enforce friction-only negative filters + `5`-field
        YAML header on `~/.agents/observations/`, and add a `1`-line pickup rule in `root/AGENTS.md`.
     2. Upgrade `/improve` by extending existing `skills/improve/scripts/improve_queue.mjs` with `5`-field YAML header
        clustering + a lean pure-`fs` `audit` subcommand (`< 100 ms`: always-loaded bytes, non-kit skill copies,
        `SKILL.md` `> 200` lines / `12 KB` — skipping fragile 60-day multi-host log scrapers and Python wrappers),
        embedding **"Code / Hook Before Prose"** and **"Replace, Don't Append"** gates in `skills/improve/SKILL.md`
        (with repo-relative script paths), adding `~/.agents/improvements/REJECTED.md`, and clearing the `116` pending
        observations.
     3. Run a **one-off full `sessions/` harvest & cleanup** (`5` safe phases: inventory + external-link scan →
        `4`-bucket distillation → owner harvest plan review → apply & verify `0` broken links → explicit delete
        confirmation with Git recovery safety net), dry-running on `ai-kit`'s `17` folders first, then archive
        `consolidate-sessions` to `archive/v3/`. Do **not** build a permanent skill for this one-time migration.
     4. Populate `~/.agents/memory/profile.md` (`<= 40` lines, Git-synced) and finish remaining local host hygiene
        *(on `2026-12-27`, `tasks-breakdown` archival to `22` live skills, `root/AGENTS.md` trim to `7,120 B`, `24`
        AWS copies, `4` third-party skills, `.cursor/`, `.trash/`, and global `hyperframes` were already cleaned)*.
3. **Keep `ai-memory` as an optional Plane 1 upgrade (Personal-PC-Only Trial or post-approval).**
   - If adopted later: Docker Desktop loopback server (`127.0.0.1:49374`), `--mcp-tool-profile core` (`12` tools),
     zero-LLM Phase 0 first, `require_approval = true` for opt-in LLM auto-improve, strict `1` server per `<data_dir>`
     rule for Multi-PC Sync, and hard block on global `install-instructions` / `profile apply` against symlinked
     `root/AGENTS.md`.

## Rationale

- `ai-memory` solves operational memory at a scale (`~180k` prod / `~629k` test Rust LOC, `0.953` zero-LLM hit@5)
  that should never be re-implemented in custom scripts, yet explicitly excludes `SKILL.md` governance and has not
  implemented `AGENTS.md` rule promotion.
- Meanwhile, Path 2 resolves ~60–70% of current friction (observation noise, per-session folder sprawl, missing CSV
  `Disposition`, empty `~/.agents/memory/`) with `0` EDR/SecOps exposure and `100%` Personal ↔ Work PC parity.

## Consequences & Trade-Offs

- **Under Path 2:** Consciously gives up (1) automatic crash/quota-cutoff survival when a session ends before `/close`,
  and (2) full-text search across raw historical turns, in exchange for zero new software, zero daemons, and identical
  Personal ↔ Work PC operation.
- **Reversibility:** High. Every Path 2 upgrade (slim `/close`, friction-only observations, `REJECTED.md`, clean
  `docs/gotchas/` & `docs/decisions/`, host hygiene) remains directly beneficial if `ai-memory` is added later on
  Plane 1.
