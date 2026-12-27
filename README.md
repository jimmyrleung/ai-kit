# ai-kit

A skill-centric kit for AI-assisted engineering across Claude Code, OpenAI Codex CLI,
Cursor CLI, and Antigravity (`agy`). The live catalog covers discovery, requirements, design,
implementation, review, QA, documentation, learning, interactive lessons, visual documents,
presentations, review views, and session improvement.

This is the current **v3** skill set. Its source of truth is the 22 tracked skills under
[`skills/`](skills/); each skill owns its process and any bundled templates or references.
The complete v1 kit and material retired during the v3 review remain under
[`archive/`](archive/).

## What's in here

```
ai-kit/
├── skills/          22 live skills, each rooted at skills/<name>/SKILL.md
├── root/            Global agent instructions (AGENTS.md) synced into the user home
├── adapters/        Codex and Cursor compatibility guidance and sync wrappers
├── loops/           Small reusable goal prompts
├── sync-skills.py   Common skill-link synchronization engine
└── archive/         The v1 kit and material retired from v2 and v3
```

See [`INVENTORY.md`](INVENTORY.md) for every live skill, its invocation mode, current role,
and external dependencies.

## Main engineering workflow

For a defined feature, greenfield project, or refactor, the live end-to-end path is:

```text
lay-of-the-land (optional reconnaissance)
  → define-reqs
  → create-implementation-plan
  → implement-task (one task at a time)
  → review-implementation
  → qa-execution
```

Small, already-defined work can enter later in the chain. Each skill resolves its own target
and prerequisites. [Create an implementation plan](skills/create-implementation-plan/SKILL.md)
turns requirements into a technical design, test scenarios and an ordered proposal. You
approve the task breakdown before the skill writes task files.

Use **Review only** for findings without project edits. **Review and fix** lets the
agent correct confirmed defects within the authorized scope. **Review and improve**
also covers specifically approved refactors or improvements.
The [implementation loop examples](loops/task-implementation.md) explicitly authorize
in-scope fixes. Starting a loop on its own grants no extra permissions.

Implementation and review can reuse a passing deterministic check when its scope,
inputs and environment still match. Cite the original run in the task notes.
[Final QA](skills/qa-execution/SKILL.md) runs the full applicable checks independently.
Use **Verification only** for findings without repairs. **QA and repair** diagnoses
failures before making authorized fixes. A required check that cannot run stays
`BLOCKED` and prevents a GO recommendation unless the owner accepts that specific risk.

| What you need | Skill | Output |
| --- | --- | --- |
| Design and tasks from requirements | `create-implementation-plan` | `techspec.md`, then `tasks.md` and `task_NN.md` after approval |
| Only the design or impact analysis | `create-implementation-plan` with a spec-only request | `techspec.md` with the test plan |
| Tasks for an approved design | `create-implementation-plan` with a tasks-only request | `tasks.md` and `task_NN.md` after approval |

Bugs and incidents start with evidence-based diagnosis, then join the same delivery path:

```text
bug-investigation
  → create-implementation-plan (fix or hotfix mode)
  → implement-task
  → review-implementation
  → qa-execution
```

Documentation has its own related set: `docs-tasks-creator` inventories handlers, `document-workflow` traces one operation, and `update-workflow-docs` refreshes stale workflow docs. `document-terraform` documents Terraform estates.

## Other live capabilities

- **UI design:** `ui-process` takes a new UI or redesign through context, research, branding, a design system, and a components library before any prototype is built.
- **Learning:** `breakout-session`, `triage-learning-content`, and `build-interactive-lessons` (turns any topic or material into a self-contained bilingual `en-US` / `pt-BR`, light-and-dark interactive HTML lesson with short guided screens, one Continue button, deterministic causal-motion diagrams, realistic mocks, and practice with causal feedback, verified frame by frame with Playwright).
- **Visual documents and presentations:** `create-visual-doc` turns an idea, topic or rough notes into a calm, high-utility self-contained HTML guide, explainer or reference with bespoke diagrams, inline term help and a searchable glossary. `create-visual-presentation` turns a talk or demo into a stage-sized, presenter-paced interactive HTML presentation. Both interview you, pilot distinct directions, and ship complete English and Brazilian Portuguese plus light and dark themes in one offline HTML file.
- **Review views** guide readers through a spec, techspec, decision round or implementation tour in a single offline HTML file. `render-view` follows a concrete example through interactive experiments, trade-offs and questions to challenge before approval. Read opens the full source. Review collects pending items. Return the Respond block to the originating skill or session for source updates. Comments and reading progress never imply approval.
- **Maintenance and lifecycle:** `close`, `consolidate-sessions`, `improve`, and `write-skills`.

Third-party skills installed locally—including `grill-me`, `grill-with-docs`,
`improve-codebase-architecture`, and `teach` from
[Matt Pocock's skills repository](https://github.com/mattpocock/skills)—are not part of ai-kit
and do not count as live skills. Local links under `skills/` are ignored by synchronization and
portability checks. See [`INVENTORY.md`](INVENTORY.md) for remaining external handoffs.

## Design principles

- **One skill, one job.** Each live folder has one `SKILL.md`; supporting templates and rules stay beside the skill that consumes them.
- **Loose inputs, explicit resolution.** Most workflows accept a description, path, task number, or existing artifact and resolve the concrete target before acting.
- **Evidence before confidence.** Source reads, executed checks, runtime observations, and external documentation support conclusions; a score never replaces evidence.
- **Separate stages.** Reconnaissance, requirements, design, implementation, review, and QA/release readiness have different owners.
- **Bounded writes.** Documentation skills separate source roots from documentation roots; review and improvement workflows stage or request approval before broader changes.
- **Review depth follows risk.** Implementation and review handle low-risk changes inline, use one independent reviewer for medium risk and split high-risk checks by failure mode. Even a one-line change can affect authorization.
- **Markdown is the source; views are build output.** Generated review pages are rebuilt from the docs, git-ignored, and never edited or committed. Pages built by `create-visual-doc`, `create-visual-presentation`, or `build-interactive-lessons` have no Markdown behind them, so the HTML file itself is the source.
- **Archive-first evolution.** Retired material remains under `archive/` rather than being presented as live.

## The self-improving loop

1. `close` records session state and workflow friction. It links new evidence to an existing
   skill candidate when the project and purpose match.
2. `improve` compares observation filenames with prior CSV indexes, reviews a batch and
   keeps unresolved proposals in the owner’s backlog.
3. The owner reviews proposed wording and authorizes live edits separately. Use
   `write-skills` to create or refine focused skills.
4. Track applied changes until verification is complete. Check portability, installation
   and relevant host behavior separately.

## Install and synchronize

Prerequisites: Git, Python 3.12 or newer, and a supported agent host. Clone or download the
repository into a stable path and run commands from its root.

The common engine manages links for repository-owned, real skill directories in
`~/.claude/skills/` and `~/.agents/skills/`. It ignores linked directories inside the source
tree. On Windows it creates directory junctions; on macOS and Linux it creates symbolic links.
It also registers this checkout's `skills/` directory in `~/.gemini/config/skills.json` (preserving
any other entries or keys) so Antigravity (`agy`) discovers all skills directly on both Windows
(where it skips NTFS junctions) and Linux/macOS. Preview normal-home changes before applying them:

```bash
# macOS / Linux
python3 sync-skills.py --dry-run
python3 sync-skills.py
python3 sync-skills.py --check
```

On Windows, use `py -3` in place of `python3`. To rehearse against an isolated home, add
`--home <isolated-home>` to each command. `--check` is read-only. Other recovery or exception
switches are documented by `python3 sync-skills.py --help` and require deliberate use.

The same run installs [`root/AGENTS.md`](root/AGENTS.md) as the shared global instructions.
Review this file before installing. If you fork the kit, replace it with your own first.

| Destination | Installation |
| --- | --- |
| `~/.agents/AGENTS.md` | Shared compatibility symlink |
| `~/.claude/CLAUDE.md` | Claude Code symlink |
| `~/.codex/AGENTS.md` | Codex symlink in the default Codex home |
| `~/.gemini/config/AGENTS.md` | Antigravity copy |

Edits through any of the three symlinks change the same tracked file. Keep private
instructions outside the public checkout. Sync converts an existing regular file to a
symlink only if the bytes match. A different file or unrelated link blocks installation
even with `--force`. Use `--force` to refresh the Antigravity copy after reviewing its differences.
Sync warns if `~/.codex/AGENTS.override.md` exists and leaves it untouched. See the
[Codex adapter](adapters/codex/README.md#global-instructions) for the startup check.

`--uninstall` turns the symlinks into plain copies, leaves
`~/.gemini/config/AGENTS.md` in place, and removes this checkout's entry from
`~/.gemini/config/skills.json`. Windows needs Developer Mode (Settings > System > For developers)
to create file symlinks.

The link-based installation needs the checkout to remain in place. For a detached install,
copy the complete `skills/<name>/` folder, including its references, scripts, assets, and
provider metadata. No separate top-level `docs/` copy is required; required live support files
are bundled with their consuming skills.

After a sync, restart or refresh the host's skill catalog. A successful link check proves the
installation shape, not skill discovery or task execution; validate those separately in the
target host.

### Optional Playwright tooling for `build-interactive-lessons`

`build-interactive-lessons` uses Node.js 18+ with `playwright` and `sharp` (kept outside this
repository) to pack, capture, storyboard, and audit lessons. Install them once in the shared
user cache that the skill probes automatically:

```bash
# macOS / Linux
mkdir -p ~/.cache/build-interactive-lessons
npm --prefix ~/.cache/build-interactive-lessons install playwright sharp
```

```powershell
# Windows (PowerShell)
New-Item -ItemType Directory -Force "$HOME/.cache/build-interactive-lessons" | Out-Null
npm --prefix "$HOME/.cache/build-interactive-lessons" install playwright sharp
```

Verify with `node skills/build-interactive-lessons/scripts/check_env.mjs --channel chrome`.
If Google Chrome is not installed locally, run
`npx --prefix ~/.cache/build-interactive-lessons playwright install chromium` and omit
`--channel chrome`. You can also point `LESSON_NODE_MODULES` to any existing `node_modules`
directory that already contains `playwright` and `sharp`.

## Portability check

The [Portability workflow](.github/workflows/portability.yml) runs on pushes, pull requests
and manual dispatches for Linux, macOS and Windows. It checks skill names and frontmatter,
inventory membership, catalog counts, local Markdown links and inline Markdown reference
paths in skill instructions. It also checks Python and adapter syntax, previews adapter
syncs in an isolated home and tests Codex instruction conflicts and override warnings.

For a local installation, run `python3 sync-skills.py --check`. Verify discovery and
behavior separately in each host you use. CI does not start agent sessions.

Run the offline `render-view` tests separately from the repository root with
`python3 specs/render-view-redesign/fixture/test_render_view.py`. Run the
`build-interactive-lessons` runtime self-test with
`node skills/build-interactive-lessons/scripts/test_runtime.mjs --channel chrome` (or omit
`--channel chrome` to use Playwright's bundled Chromium).

## Provider adapters

Provider-specific invocation and runtime mechanics live in thin overlays:

- [Codex adapter mechanics](adapters/codex/README.md)
- [Cursor adapter mechanics](adapters/cursor/README.md)

Both adapters use the common synchronization engine. Their provider-specific operating notes
remain separate from the live skill inventory.

## Archive

- [`archive/v1/`](archive/v1/) contains the complete pre-refactor command, agent, template,
  and skill kit.
- [`archive/v2/`](archive/v2/) contains retired v2 skills and the former top-level shared
  documentation sources.
- [`archive/v3/`](archive/v3/) contains skills retired during v3 consolidation.

The former `create-implementation-tasks` workflow is now `create-implementation-plan`.
It also covers the archived `techspec` skill's design-only use case. Existing `techspec.md`
files remain valid. Archived material and locally linked third-party skills are outside the 22 live skills.

## License

[MIT](LICENSE). Copyright (c) 2026 Jimmy Leung. Preserve third-party attribution when adapting bundled material.
