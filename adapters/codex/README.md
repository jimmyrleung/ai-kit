# ai-kit → Codex CLI adapter (v3)

Makes the **single canonical ai-kit source** consumable by **OpenAI Codex CLI**. The common
deployment engine is `../../sync-skills.py`; this adapter supplies only Codex
compatibility and invocation guidance.

> Historical design record: `../../archive/v2/docs/codex-portability-assessment.md` (§3a
> Decision, §5, §8). Current skill mechanics are
> checked against the [Codex Agent Skills documentation](https://learn.chatgpt.com/docs/build-skills)
> and local `codex-cli 0.151.0` (`codex --version`, 2026-09-01). Re-verify after updates.

## What this is (and is not)

- **Category-1, additive, Claude-untouched.** Nothing here edits the canonical
  `skills/*/SKILL.md`.
- **Compatibility only.** `sync.sh` and `sync.ps1` forward to the common engine; they contain
  no canonical enumeration, link classification, mutation, or rollback implementation.
- **No kit-owned fan-out harness.** Use the native Codex facility when available; the
  capability fallback and reading rules are documented in `AGENTS.md`.

## How it works (v3)

The common engine enumerates canonical `skills/<name>/` directories once and manages per-skill
links in exactly `~/.claude/skills/` and `~/.agents/skills/`. On POSIX it creates symlinks; on
Windows it creates directory junctions. Codex's documented user discovery root is
`~/.agents/skills/`, and Codex follows symlinked skill folders, so the `SKILL.md` body needs
no transform. See the [Codex skill locations and format](https://learn.chatgpt.com/docs/build-skills).

No provider-specific skill copies, generated command/agent twins, or secondary sync
implementation are current v3 surfaces. Optional `agents/openai.yaml` metadata is a skill-local
Codex overlay; it does not create another copy of the skill. Historical v1 details remain in
the superseded assessment.

## Deployment
The root [`README.md`](../../README.md) is the canonical installation guide. Run the common
engine from the repository root. Review the preview before running the second command.

```bash
python3 sync-skills.py --dry-run
python3 sync-skills.py
python3 sync-skills.py --check
```

The adapter paths remain compatibility entry points and forward the common switches unchanged:

```bash
bash adapters/codex/sync.sh --dry-run --home <isolated-home>
```

```powershell
pwsh adapters/codex/sync.ps1 -WhatIf -UserHome <isolated-home>
```

When a managed root contains an externally owned canonical-name entry, pass
`--preserve agents/<skill-name>` (or `-Preserve agents/<skill-name>` through PowerShell) once per
entry on dry-run, apply, and check. Preserved entries stay outside ai-kit ownership and the flag
must be repeated for qualified checks; the wrappers only translate and forward this policy.

They reject `CODEX_HOME` / `-CodexHome` for sync-root selection; use `--home` / `-UserHome`
only for an isolated common user base. Restart Codex after a sync so it re-reads the skill list.

**Non-interactive invocation:** `codex exec` accepts a prompt argument or reads stdin. If a
prompt argument is supplied while stdin is piped, Codex appends stdin as a `<stdin>` block;
close stdin for automation (`codex exec … </dev/null` on POSIX or `< NUL` on Windows) unless
that appended input is intentional. Confirm the installed build's help before scripting.

## Global instructions

Sync links [the shared instructions](../../root/AGENTS.md) to `~/.codex/AGENTS.md`.
The separate `~/.agents/skills/` directory supplies skills. A custom `CODEX_HOME` changes
where Codex looks for global instructions. The common engine always targets `.codex/`
under the selected user home. See [Codex instruction discovery](https://developers.openai.com/codex/guides/agents-md/).

If you already have a different global file, sync stops even with `--force`. Preserve it
outside the checkout before opting into the shared link. Never paste private instructions
through that link. A nonempty `~/.codex/AGENTS.override.md` takes precedence over the
linked file. Sync warns when the override exists and leaves it alone.

Run `--check` to verify the installation. For a separate startup check, run
`codex debug prompt-input` locally in a neutral directory and again in a project.
Look for one copy of the shared rules and the project's own rules where applicable.
Keep the prompt output private. If your CLI lacks this command, start a fresh session
and ask it to identify the active Git rules before using any tools.

The [adapter notes](AGENTS.md) are optional project guidance. Sync leaves them separate
from the global instructions. See the [installation guide](../../README.md#install-and-synchronize)
for the other destinations and uninstall behavior.

See [provider capabilities](../../skills/document-workflow/references/shared/provider-capabilities.md)
for runtime checks and read-only copied-mechanics drift detection, and
[feedback](../../skills/document-workflow/references/shared/feedback.md)
for optional stores and recorder ownership.

## Validation

The repository's GitHub Actions portability workflow is the authoritative common validation.
Codex's optional validator, when present in the installed environment, is advisory only; an
unavailable or provider-specific validator does not change the common checker result. A
validator failure is reported for investigation, never fixed by the wrapper.

## Alternative: `skill-installer` (detached copy)

Codex ships `skill-installer` (`install-skill-from-github.py --repo <owner>/ai-kit --path
skills/<name>`). It **copies** (download / sparse-checkout), breaking the single-source
"edit once" property — hence junction is the chosen mechanism. Use the installer only if you
deliberately want a frozen, detached snapshot.

Each complete skill folder includes its required references. A detached snapshot needs no
manual top-level `docs/` copy; update it by replacing the complete folder. Linked installs
expose checkout edits directly. Sync does not generate references or fetch repository updates.

## Verify shared changes

Check discovery and behavior in each affected host. The Codex startup check above
covers instruction loading. See [Portability check](../../README.md#portability-check)
for the separate repository and installation checks.

## Commit vs. gitignore

ai-kit is a public repo. `adapters/codex/{sync.*,AGENTS.md,README.md}` are source — commit
them. Managed user-root links live outside the repo — nothing is written into the
tree, so there is nothing to gitignore here.
