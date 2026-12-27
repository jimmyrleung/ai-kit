# Long-term memory candidates (for owner review)

Durable facts and constraints confirmed during the `ai-memory` assessment and local agent-home audit. Review before
promoting any item to `root/AGENTS.md` or local repo rules.

## 1. Public-repo symlink boundary on global instruction files

- `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, and `~/.agents/AGENTS.md` are symlinks pointing straight into tracked
  `ai-kit/root/AGENTS.md` (while `~/.gemini/config/AGENTS.md` is a synced copy).
- Never run external instruction writers (`ai-memory install-instructions`, `ai-memory profile apply`, or similar
  global mutators) against those symlinked paths — tools that edit symlink targets in place will write tool-specific
  or personal content directly into public `ai-kit`.

## 2. Prefer zero-dependency Node `.mjs` helpers over default `python` on Windows

- On Windows hosts where `python` / `py` resolve to the unpopulated Microsoft Store alias (`exit 1`), `node` is
  available directly on default `PATH` (while `uv`-managed Python requires an explicit interpreter path).
- When adding portable deterministic helper scripts to `ai-kit` skills (such as `/improve` observation triage), prefer
  zero-dependency Node `.mjs` scripts so they run out of the box across both personal and work Windows machines.

## 3. Managed work-PC zero-new-software constraint

- Unapproved binaries (e.g., unsigned `ai-memory.exe`), unapproved Docker Hub images, and outbound personal tunnels
  carry EDR / SecOps / DLP risk on managed corporate machines.
- Any core `ai-kit` workflow evolution (`/close`, `/improve`, handoffs, personal defaults) must work cleanly in plain
  Markdown + Git with zero extra daemons or containers so personal and work PCs can stay symmetric when external
  memory tools are unavailable.
