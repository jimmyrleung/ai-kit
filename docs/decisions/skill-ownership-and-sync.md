# Decision: Skill Ownership Boundary, Common Sync Engine, and Narrow Portability Checks

- **Date:** 2026-09-27 (consolidated 2026-12-27)
- **Status:** Accepted

## Context

Early v3 checkouts mixed tracked ai-kit skills with locally linked third-party skills (`grill-me`, `grill-with-docs`, `improve-codebase-architecture`, and `teach`), plus obsolete v2 evaluation fixtures and duplicated adapter scripts.

## Decision

1. **Real tracked directories define ownership.** An ai-kit skill is a tracked, real directory under `skills/<name>/SKILL.md`. Symlinks and Windows junctions under `skills/` are local third-party installs and are ignored by catalog counts, portability checks, and synchronization.
2. **One synchronization engine.** Root `sync-skills.py` owns linking for Claude Code, Codex, `~/.agents`, and Antigravity (`~/.gemini/config/skills.json`) plus syncing `root/AGENTS.md`. Provider adapters stay thin wrappers and never duplicate sync logic.
3. **Narrow, stdlib portability checks.** `.github/workflows/portability.yml` and `scripts/check_portability.py` validate live skill frontmatter/names, `INVENTORY.md`/`README.md` counts, local Markdown links, Python/adapter syntax, and isolated sync dry runs using Python's standard library only — no npm packages and no unsolicited outcome-evaluation framework.

## Consequences

- Clean clones and customized local checkouts report the exact same owned skill population.
- Third-party skills remain usable locally without entering Git or being redistributed by ai-kit.
- Any future skill outcome-evaluation system requires its own approved specification.
