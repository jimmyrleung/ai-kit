## 2026-12-20 — Merge `qa-gates` into `qa-execution`

**Summary:** Merged `qa-gates` readiness checks and GO/NO-GO into a rewritten fail-fast `skills/qa-execution/SKILL.md` and `references/TEMPLATE.md`, archived `qa-gates` under `archive/v3/qa-gates/`, updated `README.md`/`INVENTORY.md`/adapters for all 21 live skills, and verified portability checks plus `sync-skills.py --check` (exit 0) across Claude Code, Codex, Cursor, and Antigravity (`agy`).

**Next:** Restart open Claude Code, Codex, Cursor, and `agy` sessions so their skill catalogs reload; review and commit the unstaged diff in `ai-kit`; run the merged `qa-execution` skill on a real feature to validate triggering and the Step 2 build/test fail-fast order.

**Blockers:** None. All repo changes are unstaged in the working tree for manual review and commit.

**Didn't work:** Patching `Gate 0–8` onto the end of `qa-execution` (rejected to avoid duplicate reads/checks/test runs); `sync-skills.py --prune --force` alone left 12 adopted broken junctions on disk until removed with `cmd /c rmdir`; `py -3` and bare `python` were unavailable on PATH (used `uv`-managed Python 3.12).

**Artifacts:** [Summary](SUMMARY.md), [Decision](decisions/merge-qa-gates-into-qa-execution.md), [qa-execution SKILL.md](../../skills/qa-execution/SKILL.md), [QA report template](../../skills/qa-execution/references/TEMPLATE.md), [archived qa-gates](../../archive/v3/qa-gates/SKILL.md), [README.md](../../README.md), [INVENTORY.md](../../INVENTORY.md).
