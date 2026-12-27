# Long-term memory drafts (for owner review)

Two candidates for repository guidance (`AGENTS.md` in `ai-kit` or skill authoring rules):

1. **Keep external skill tooling outside `skills/<name>/`.** Never install `node_modules/` or write `package.json`
   inside `ai-kit` or inside a tracked skill directory. Put shared Node/Playwright dependencies in a user cache such as
   `~/.cache/<skill-name>/node_modules` (with an env-var override).

   **Why:** `.github/workflows/portability.yml` walks `skill_dir.rglob("*.md")` across every tracked skill folder, so
   local `node_modules/` inside a skill would scan package READMEs during local checks and risk polluting the public
   repo.

2. **Do not use `npm --prefix <dir> init -y` from another working directory.** Use `npm --prefix <dir> install <pkgs>`
   directly (or change into `<dir>` first).

   **Why:** `npm init` ignores `--prefix` and writes `package.json` into the current working directory, which dropped an
   accidental `package.json` into the `ai-kit` root during setup.
