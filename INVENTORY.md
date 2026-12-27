# ai-kit Inventory (v3)

The live catalog contains 23 skills, with one row per tracked `skills/<name>/SKILL.md`
file. The live directory tree is the source of truth. Historical material is preserved under
[`archive/v1/`](archive/v1/), [`archive/v2/`](archive/v2/), and [`archive/v3/`](archive/v3/).

## Skills

### Discovery, requirements, and design

| Skill | Invocation | Current role |
| --- | --- | --- |
| `lay-of-the-land` | Normal | Maps the sourced current state of an unfamiliar code area before requirements or change design. |
| `define-reqs` | Normal | Maps scope, entry points, existing patterns, risks, and acceptance context for feature, greenfield, or refactor work. Produces `specs/<slug>/requirements.md`. |
| `bug-investigation` | Normal | Diagnoses a bug or incident from source and runtime evidence, then records the chosen minimal fix or next probe in `investigations/<slug>/investigation.md`. |
| `create-implementation-plan` | Normal | Designs a feature, greenfield project, refactor or fix. Writes `techspec.md` with scenarios, then `tasks.md` and `task_NN.md` after approval. A spec-only request stops after the technical design and test plan. |
| `tasks-breakdown` | Normal | Converts an already approved design into ordered `tasks.md` and `task_NN.md` files with dependencies, tests and acceptance criteria. |

### UI design

| Skill | Invocation | Current role |
| --- | --- | --- |
| `ui-process` | Normal | Builds a new UI or redesigns one in gated steps: user interview, research of authoritative references, branding alignment, design system, then components library. Produces context, research, branding, design system, and components library artifacts that later prototyping tools use as the source of truth. |

### Implementation, review, and QA

| Skill | Invocation | Current role |
| --- | --- | --- |
| `implement-task` | Normal | Implements one task, chooses independent verification by risk and records completion evidence. |
| `review-implementation` | Normal | Reviews completed work for correctness, repository fit, simplicity and regressions. Reports findings by default and applies only authorized fixes or improvements. |
| `qa-execution` | Normal | Verifies a finished implementation end-to-end, diagnoses failures before in-scope repairs and supports verification-only requests. Records evidence, accepted blocks and the GO/NO-GO decision in `specs/<slug>/qa.md`. |

### Repository and workflow documentation

| Skill | Invocation | Current role |
| --- | --- | --- |
| `docs-tasks-creator` | Normal | Inventories supported HTTP, message, GRPC, function, and background-job entry points; creates or refreshes `_docs-tasks.md`, `project-overview.md`, and a `workflows/` scaffold. |
| `document-workflow` | Normal | Traces one backend or explicitly full-stack operation through real source and writes its canonical workflow document. |
| `update-workflow-docs` | Normal | Classifies existing workflow docs as Current, Stale, or Unverifiable and updates only stale sections in place. |
| `document-terraform` | Normal | Documents Terraform roots and environments, resolved resources, module provenance, permission evidence, and external or cross-stack dependencies. |

### Learning

| Skill | Invocation | Current role |
| --- | --- | --- |
| `triage-learning-content` | Normal | Recommends `TTS`, `TTS_PLUS_REVIEW`, or `READ` for supplied learning content, with scores, review targets, and a 1× listening estimate. |
| `breakout-session` | Normal | Runs a short Socratic checkpoint in which the user demonstrates previously studied material and receives a scoped go/no-go assessment. |
| `build-interactive-lessons` | Normal | Builds a self-contained bilingual (`en-US` and `pt-BR`), light-and-dark interactive HTML lesson with short guided screens, one Continue action, deterministic causal-motion diagrams, realistic mocks, and practice with causal feedback, verified frame by frame with Playwright. |

### Visual documents and presentations

| Skill | Invocation | Current role |
| --- | --- | --- |
| `create-visual-doc` | Normal | Builds a new visual document (guide, explainer, handbook, reference or async one-pager) from an idea, topic or rough notes: calm reading typography, bespoke diagrams, inline term tooltips and searchable glossary, one offline HTML file in English and Brazilian Portuguese with light and dark themes. Produces `docs/<slug>/brief.md`, `pilots/` and `index.html`. |
| `create-visual-presentation` | Normal | Builds an interactive offline HTML presentation, visual deck or live screen-share walkthrough from an idea, topic or notes: stage-sized visuals, beat-by-beat presenter controls, live Q&A toggles, English and Brazilian Portuguese, light and dark themes. Produces `presentations/<slug>/brief.md`, `pilots/` and `index.html`. |

### Review views

| Skill | Invocation | Current role |
| --- | --- | --- |
| `render-view` | Normal | Builds a guided offline HTML review of specs, techspecs, decision rounds and implementation tours, optionally in English and Brazilian Portuguese. Follow a concrete example, test outcomes, inspect source evidence and review open decisions. Answers, comments and tour progress return through Respond. |

### Lifecycle and skill ecosystem

| Skill | Invocation | Current role |
| --- | --- | --- |
| `close` | Normal | Records continuation state, decisions, learnings and observations. Reuses skill candidates by project and purpose. |
| `consolidate-sessions` | Normal | Moves `close` session logs older than the current Sunday-to-Saturday week into weekly folders after the user approves the plan, and keeps current-week sessions and links into `sessions/` intact. |
| `improve` | Normal | Reviews observations in batches using dated CSV indexes and tracks owner decisions, application and verification in the improvement backlog. |
| `write-skills` | Normal | Authors a focused global or repository-local skill, or refactors a skill that does not trigger reliably. |

## Bundled support files

The live tree also includes the support material consumed by individual skills:

- Output templates for investigations, requirements, workflow docs, QA reports, technical specs, and task sets.
- Detector rules for `docs-tasks-creator` and Terraform resolution heuristics for `document-terraform`.
- The brief template, the forms and figures guide, the language and theme switches, the fresh reader's prompt, and the reading-load and language check scripts for `create-visual-doc`.
- The presentation brief template, stage formats guide, language and theme switches, audience rehearsal check, and stage/language check scripts for `create-visual-presentation`.
- The brief and script templates, pedagogy/visual/motion/QA guides, bundled OFL fonts, bilingual light/dark tactile runtime, Playwright capture/storyboard/contact-sheet/audit scripts, and reference exemplar for `build-interactive-lessons`.
- The standard-library view builder, page assets, and journey, exhibit, decision-round and tour references for `render-view`.
- Skill-local evidence, authorization, feedback, and provider-capability references where required; each copy is maintained with its consuming skill.

## External local skills

`grill-me`, `grill-with-docs`, `improve-codebase-architecture`, and `teach` are authored and
distributed through [Matt Pocock's skills repository](https://github.com/mattpocock/skills).
They may appear as local links under `skills/`, but they are not tracked, counted, validated, or
synchronized as ai-kit skills.

## External and retired dependencies

- `breakout-session` can use an external `teach` workspace, but ai-kit does not bundle or install
  `teach`.
- `build-interactive-lessons` requires Node.js 18+ plus external `playwright` and `sharp`
  packages (and Chrome or Playwright's Chromium) installed outside the repository — by default in
  `~/.cache/build-interactive-lessons/node_modules` or via `LESSON_NODE_MODULES`.
- `document-workflow` names `document-workflow-loop` as a cc-looper-owned external fork.
- `ui-process` recommends the external `taste-skill` and `impeccable` skills for its design
  system and components library steps, but ai-kit does not bundle or install them.
- The originating skill or session handles decision rounds and implementation tour feedback.
  `render-view` builds the view and returns responses to that owner.
- `create-implementation-plan` combines the former planning routes. See the
  [workflow guide](README.md#main-engineering-workflow) for the current entry points.
