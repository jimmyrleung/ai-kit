# Gotchas: Windows Runtimes, Symlinks, and Repository Tooling

## 1. Windows `python` / `py` resolves to the Microsoft Store stub

- On Windows hosts without a system Python on `PATH`, `python` and `py` hit the unpopulated Microsoft Store alias (`exit 1`).
- Use `uv run --no-project python <script>` for Python 3.12+ scripts in `ai-kit` (and `uv run --no-project --python 3.10 python -m py_compile <script>` when checking oldest claimed Python compatibility). If `uv` is not installed and cannot be added, run `py -0p` to find an installed Python 3.12+ and call that `python.exe` directly.
- For new deterministic skill helper scripts, prefer **zero-dependency Node `.mjs`** (`node` is directly on `PATH` across personal and work Windows machines).

## 2. Never point global instruction mutators at symlinked `root/AGENTS.md`

- `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, and `~/.agents/AGENTS.md` are symlinks straight to tracked `ai-kit/root/AGENTS.md` (while `~/.gemini/config/AGENTS.md` is a synced copy).
- Running any external tool that edits global instructions in place (such as `ai-memory install-instructions` or `profile apply`) writes tool-specific or private content straight into this public repository.

## 3. Live skill junctions reflect working-tree edits immediately

- `sync-skills.py` installs directory junctions from `~/.claude/skills/<name>` and `~/.agents/skills/<name>` directly to `skills/<name>/` in this checkout.
- Any edit or branch switch changes installed skills for all active agent sessions immediately. Use a separate Git worktree for multi-task refactors of live skills.
- Before moving any linked directory, inspect both source and target with a link-aware API — never infer link direction from matching file contents.

## 4. Keep `node_modules/` and `package.json` outside `skills/` and `ai-kit`

- `scripts/check_portability.py` and CI walk `rglob("*.md")` under every tracked skill folder. Installing `node_modules/` inside a skill pulls package READMEs into portability scans and risks polluting the public repo.
- Keep external Node tools (such as Playwright and Sharp for `build-interactive-lessons`) in a user cache like `~/.cache/<skill-name>/node_modules`.
- **Trap:** `npm --prefix <dir> init -y` ignores `--prefix` and writes `package.json` in the current working directory. Run `npm --prefix <dir> install <pkgs>` directly instead.
