---
name: close
description: "Distills the current session into a fixed sessions/HANDOFF.md continuation note, routes approved durable gotchas or decisions to docs/, and logs workflow-friction observations. Use when wrapping up, stopping, preparing for a context reset, or pausing after work lands."
---

# Close — end-of-session ritual

## Goal

Close a working session cleanly without folder sprawl or noisy logs:

- Overwrite one predictable continuation file (`sessions/HANDOFF.md`) so the next session — in any harness — picks up immediately.
- Route approved durable project facts straight into topic-named docs (`docs/gotchas/` or `docs/decisions/`).
- Record workflow friction in `~/.agents/observations/` only when a generalizable workflow/skill/rule problem occurred.

**This is a curated briefing, not a transcript.** Distill. Keep only conclusions, decisions, dead ends, and the concrete next step.

## Phase 1 — Retrospective (scan, then categorize)

Execute these steps in order:

1. Scan this session's context and touched files. In a Git worktree, check `git status --short --untracked-files=all` and use `git diff --stat HEAD` when `HEAD` exists. List known session commits separately. Outside Git, use the session record and flag gaps.

2. Categorize findings into five buckets (skip any empty bucket — do not invent entries):

- **(a) Continuation state → `sessions/HANDOFF.md`**: what landed, the concrete next action, blockers, dead ends (approaches abandoned so they are not retried), and key files/commits. State only — if a fact will still be true in a month, route it to **(b)**.
- **(b) Durable repo knowledge**:
  - Non-obvious repo pitfalls or environment gotchas → `docs/gotchas/<topic>.md`
  - Important architectural or design decisions (with the `why`) → `docs/decisions/<topic>.md` (or the repo's existing ADR/KB folder if one already exists)
  - Broad, always-needed repo invariants → propose in chat for `AGENTS.md` or repo rules (never edit silently without explicit approval)
- **(c) Reusable skill ideas**: check live skills first. If a genuinely new reusable workflow emerged, propose creating it via `write-skills` once approved, or put a 1-line pointer in `Next` inside `sessions/HANDOFF.md` if deferred.
- **(d) Workflow friction → `~/.agents/observations/`**: apply the strict gate below. Writing **zero** observations is normal.
- **(e) Chat-only call-out**: one-off notes not worth persisting anywhere.

3. Present the retrospective and proposed file writes to the user. Wait for review/approval before proceeding to Phase 2.

## Phase 2 — Persist

### Local repo

1. **Overwrite `sessions/HANDOFF.md`** (creating `sessions/` if needed) with this structure:

```markdown
# Session Handoff

- **Updated:** YYYY-MM-DD
- **Harness:** <Claude Code | Codex | Antigravity | Cursor>
- **Summary:** 1–2 sentences on what landed.
- **Next:** Concrete next action ("start here").
- **Blockers:** Unresolved decisions or external dependencies — or `none`.
- **Didn't work:** Abandoned approaches so they are not retried — or `none`.
- **Key files / commits:** Paths, links, or commit SHAs a fresh session should open first.
```

2. Write or update any approved `docs/gotchas/<topic>.md` and `docs/decisions/<topic>.md` (or the repo's existing ADR/KB folder). Only edit `AGENTS.md` or repo rules when the user explicitly approved the exact wording.

### Private repo (`~/.agents/observations/`)

Write an observation **only** when at least one of these is true:

- A skill step drifted, broke, or caused rework.
- An `AGENTS.md` rule was missing, unclear, or ignored.
- A check or review missed a real defect.
- The agent repeated the same manual workaround twice.

**Do NOT write** observations for domain facts, one-off task narratives, transient network/environment glitches, or bare corrections with no generalizable principle.

When the gate passes, save one Markdown file per distinct finding at:

`~/.agents/observations/YYYYMMDDHHMMSS_<target>_<slug>.md`

Use this 5-field YAML header followed by a brief description of the friction, what would have helped, and the reusable principle:

```yaml
---
date: YYYY-MM-DD
target: <repo-or-skill, e.g. ai-kit/close or root/AGENTS.md>
tag: <one portable tag>
follow_up_to: <prior observation filename or none>
confidence: <0-100>
---
```

Allowed portable `tag` values (pick exactly one):
`wrong_approach`, `buggy_code`, `misunderstood_request`, `scope_creep`, `over_design`, `read_skipped`, `rm_violation`, `line_budget_overrun`, `async_context_loss`, `sdk_version_drift`, `doc_drift`, `positive_evidence`.

## Phase 3 — Housekeeping & close

- **Private repo (`~/.agents`):** if observations were written, suggest committing and pushing.
- **Local repo:** leave changes unstaged for the user to review and commit.
