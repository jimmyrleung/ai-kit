# ai-kit — Codex instruction layer (v3)

These notes provide optional Codex mechanics for projects. The common sync links
[`root/AGENTS.md`](../../root/AGENTS.md) to `~/.codex/AGENTS.md` for global conventions.
Use a project's instruction file if you want to include specific adapter guidance.

> Originated in the v2 skill-centric refactor and refreshed for the **v3 kit**. Provider mechanics are
> checked against the [Codex Agent Skills documentation](https://learn.chatgpt.com/docs/build-skills)
> and local `codex-cli 0.151.0` (`codex --version`, 2026-09-01). Re-verify after updates.

## The v3 surface (what Codex sees)

The common engine enumerates every canonical skill once and manages per-skill links in
`~/.claude/skills/` and `~/.agents/skills/`; the adapter scripts only forward to that engine.
Codex's documented user discovery root is `~/.agents/skills/`, and Codex follows symlinked
skill folders. The `SKILL.md` body is therefore shared without a provider transform. Codex
explicitly invokes a skill with `$skill` and may also select one from its `description`; see
the [Codex skill documentation](https://learn.chatgpt.com/docs/build-skills).

Skill selection depends on the host catalog and active metadata policy. Work chains by invoking
the next skill, not by running an orchestrator: `$lay-of-the-land` (optional) → `$define-reqs`
→ `$create-implementation-plan` → `$implement-task` → `$review-implementation` →
`$qa-execution`. Bugs and incidents start with `$bug-investigation`, then
rejoin the same delivery path. Ask for a spec only to stop after technical design and
test scenarios. Use `$tasks-breakdown` for tasks from an already approved design.

## Runtime capabilities and feedback

Resolve repository-relative references and commands from the ai-kit checkout, even when
this block is copied into a private instruction file. Locate that checkout through the
canonical target of a managed ai-kit skill (for example `define-reqs`), then verify its
`skills/` and `adapters/codex/AGENTS.md` paths. Links below are relative to that
canonical adapter file, not the private copy or the user's current project. If the
checkout cannot be located, report the reference as unavailable; do not guess a home path.

Use the shared [provider capability reference](../../skills/document-workflow/references/shared/provider-capabilities.md)
for discovery, invocation, question tools, delegation, worker configuration, recurrence,
and recovery. Check the active host/mode rather than assuming capabilities from its name.
Use an exposed, permitted structured-question tool when available; otherwise ask in plain
text. Native workers require authorization and available tools; sequential passes must
record missing independence. Existing authorization also applies to local review/fix
iterations; only a real decision or an explicit owner gate requires another pause.

Feedback and memory are optional under [the public recorder contract](../../skills/document-workflow/references/shared/feedback.md).
Prefer the provider-neutral `~/.agents/feedback-store.json` profile across hosts. A legacy
`~/.claude` store is used only when explicitly configured; the adapter never migrates private
records. Each consuming skill owns its workflow artifact names and output location.

## Private instruction refresh

Edits through the global symlink change the public checkout. Keep private text separate.
Sync leaves `~/.codex/AGENTS.override.md` untouched and warns that it may take precedence.
If you copied these notes into a project instruction file, manually refresh the delimited
`kit-mechanics` block after adapter edits. Compare only that block with this public
adapter. Never print or overwrite private text during the check.

## Common sync posture

The adapter remains additive: it never edits canonical `skills/*/SKILL.md`. Use the root
`sync-skills.py` entry point for deployment; the adapter scripts are compatibility
wrappers only. Run a dry-run first, then restart Codex after a successful sync.

If an externally owned entry occupies a canonical skill name, use the common engine's explicit
`--preserve <claude|agents>/<skill-name>` policy (or PowerShell `-Preserve`) on dry-run, apply, and
check. It remains unowned and the flag must be repeated for qualified checks.
