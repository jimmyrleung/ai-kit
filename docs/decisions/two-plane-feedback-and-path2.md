# Decision: Two-Plane Feedback Boundary and Path 2 Zero-New-Software Architecture

- **Date:** 2026-12-27
- **Status:** Accepted

## Context

An end-to-end audit of `ai-kit`, `akitaonrails/ai-memory` (v3.8.3), and all four local coding-agent homes (`~/.claude`, `~/.codex`, `~/.gemini`, `~/.agents`) showed that manual `/close` sessions coupled operational handoffs with meta-workflow friction, creating `1,300+` mixed observations (`4.4%` Round 1 yield) and `18` unconsolidated `ai-kit/sessions/` folders. Meanwhile, `ai-memory` cannot be deployed on managed corporate work PCs without formal software approval (unsigned Windows binary, hook spawning, Docker Hub image / tunnel policies), and it explicitly excludes `SKILL.md` governance.

## Decision

1. **Keep a strict Two-Plane Split:**
   - **Plane 1 (Operational Memory & Handoff):** Session continuity and searchable project gotchas/decisions.
   - **Plane 2 (Meta-Workflow & Skill Governance):** Human-gated curation of `root/AGENTS.md` and skills via `/close` → `/improve` → `render-view` → owner-approved patches.
2. **Adopt Path 2 (Zero-New-Software Evolution of `ai-kit`) across both Personal and Work PCs:**
   - Slim `/close` to overwrite one fixed `sessions/HANDOFF.md` per repo, route approved knowledge directly to `docs/gotchas/` and `docs/decisions/`, enforce friction-only negative filters + 5-field YAML headers on `~/.agents/observations/`, and add a 1-line `sessions/HANDOFF.md` pickup rule in `root/AGENTS.md`.
   - Upgrade `/improve` by extending `skills/improve/scripts/improve_queue.mjs` with YAML-aware clustering and a pure-`fs` `audit` subcommand (`< 100 ms`), embedding **"Code / Hook Before Prose"** and **"Replace, Don't Append"** anti-rot gates in `skills/improve/SKILL.md`, and tracking declined proposals in `~/.agents/improvements/REJECTED.md`.
   - Run a one-off 5-phase harvest & cleanup on legacy `sessions/` folders and archive `consolidate-sessions` to `archive/v3/` rather than maintaining a permanent migration skill.
   - Maintain a short (`<= 40` lines) Git-synced `~/.agents/memory/profile.md` for standing cross-project defaults.
3. **Keep `ai-memory` as an optional future Plane 1 upgrade** (Docker Desktop loopback server, `--mcp-tool-profile core`, zero-LLM first, `require_approval = true`, strict 1 server per `<data_dir>`, never mutating symlinked `root/AGENTS.md`).

## Consequences

- **Upside:** Zero EDR/SecOps exposure, zero daemons, 100% Personal ↔ Work PC parity, and full compatibility if `ai-memory` is ever added later on Plane 1.
- **Accepted trade-offs:** No automatic crash/quota-cutoff survival before `/close` and no full-text search across raw past agent turns.
