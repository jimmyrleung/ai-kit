---
name: review-implementation
description: "Reviews completed work for correctness, simplicity, repository fit and regressions. Use for a code review, a batch of completed tasks before qa-execution, or authorized corrections to review findings. Supports review only, review and fix, and review and improve. Use implement-task for implementation."
---

# review-implementation

## Approach

### Scope

1. Status check: if reviewing a task or set of tasks that have a spec, ensure its implementation is completed. Do not proceed with reviewing a task if it is blocked or interrupted.

2. Identify what's the review scope: a completed task or a set of completed tasks, a specific commit for a given repo, a branch with a given implementation, etc.

### Choose the review mode

State the mode and scope from the user's instructions. A review-only request takes precedence over prior implementation authority. Honor explicit limits and exclusions.

| Mode | Authority |
| --- | --- |
| **Review only** | Default for a standalone review or unclear repair authority. Inspect, reproduce and report findings. Leave project files untouched except for an explicitly requested report. |
| **Review and fix** | When the user authorized implementation and in-scope corrections, or explicitly requested fixes, correct confirmed defects and gaps against the approved requirements. Leave optional improvements for the user. |
| **Review and improve** | Include the same fixes plus only the improvements or refactors the user specifically authorized within the agreed boundaries. |

A loop such as `/goal` grants no additional authority. Preserve the user's confidence thresholds, approval requirements, risky-command restrictions and Git rules in every mode. Stop and ask before changing architecture or expanding scope. Report unrelated issues separately. If an out-of-scope issue is critical, pause for the user's decision.

### Initial context

1. When available, read any relevant references pointed out in the tasks documents you are going to review

2. Read the AGENTS.md file(s) and any referenced documents in it (especially rules) to gather context from each project involved in the implementation to be reviewed.

3. If not done on step 1, read any relevant sibling documents that provide additional context (requirements, techspec, past tasks, implementation plan, etc.)

4. Double check any searched information for any relevant framework, lib, docs, or any other thing that is relevant for the tasks to be reviewed.

### Diff and compare

Inspect committed, staged, unstaged, and untracked content, and inventory what was implemented and which files were changed.

- There might be unrelated changes that landed before the implementation was done (like user manual changes for a given config, files they don't want to commit, etc.) - you should identify those so you don't point these files as issues.

### Review

General guidance for the review:

1. **Correctness**:

- bugs, missed acceptance criteria, broken invariants
- **marker/alert ownership** — an event name an alert or scheduled query matches must be unique to the
  alert-worthy state (a shared marker could page on healthy work — caught in two runs);
- **mocked-variant reachability** — every mocked result variant a test introduces traces
  to a real production return site (a mocked failure branch proved unreachable: the real
  handler returns true or throws); financial/async ordering (webhook-vs-poller,
  confirm-vs-capture races).

2. **Conventions**:

- adherence to the codebase's documented and observed patterns, including `AGENTS.md` and referenced rules
- lint/format configs
- idioms of the neighboring code the diff touches.

3. **Simplicity + repository fit**: it is mandatory to follow the [Anti-overengineering] guidance described below

4. **Refactors**: unrelated refactor suggestions are opt-in; do not manufacture a mandatory refactor list.

#### Review depth

Choose review depth by the consequences of a missed defect, even for a one-line change.

- **Low risk** — Verify a local, well-tested change inline. Honor an explicit request for independent review.
- **Medium risk** — Ask one independent reviewer to test the highest-risk assumption, such as a changed contract between components or a path with weak coverage.
- **High risk** — Assign independent reviewers distinct failure modes. For example, check both unauthorized access and unintended denial after an authorization change. Consider payments, migrations, infrastructure and concurrency.

Use subagents only when authorized and available. Give each reviewer a focused question and ask for evidence without edits. If independent review is unavailable, run focused passes inline and disclose the missing independence. Leave any explicit independence requirement open. The lead verifies findings and owns authorized changes.

#### Anti-overengineering

This is a mandatory guidance that should be followed when reviewing the implementation, regardless if you are doing it or if independent subagents are doing it. In case of launching subagents, the following anti-overengineering guidance should be provided to them verbatim.

Identify the following:

- Overengineering, unnecessary abstractions, and unnecessary complexity
- Excessive validation, safety checks, fallbacks, or defensive branches
- Handling of unrealistic or unsupported edge cases
- Duplicate checks or layers with no clear owner
- Code made harder to understand for minor benefits
- Unrelated cleanup
- Excessive or unjustified test files and tests
- Introducing new patterns/conventions instead of using existing ones
- Variables and methods with names that doesn't follow existing naming conventions or patterns
- Violations to the repo AI-assisted development guidance (AGENTS.md and associated rules)

Once identified, evaluate what's really important and should be kept or not.

- What's really important guidance: anything that **really** prevents performance, scalability, availability, maintainability, or security issues.

When presenting the review result to the user, display the list of overengineering findings with confidence score and severity (critical/high/medium/low) for the user to decide what to keep and what to remove.

### Verify findings

Review the current change and its acceptance criteria independently. For each required check, reuse only a deterministic pass after inspecting the original result and confirming the same command, scope, source, tests, fixtures, dependencies, configuration, build inputs and environment. Compare the relevant working tree content, including unstaged and untracked files. A matching commit alone is insufficient.

Rerun affected checks when inputs changed, a later run failed or evidence is missing, incomplete or uncertain. A subset covers only that subset. Always execute checks requiring a fresh run and those sensitive to timing, concurrency or live state.

Before a finding is recorded or presented:

- re-verify its `file:line` against current source
- independently execute the reproduction before calling a suspected defect confirmed. If unavailable, state what remains unverified.
- drop stale/refuted findings with a one-line note.
- Distill — every recorded finding carries `file:line` + a one-line expected-vs-actual
- never paste raw build/test/tool output.

### Confidence score

Calculate the confidence score for the review: one score for each review item and one score for the entire review result, according to the following guidance:

- Use an explicit 0–100% assessment for the scoped conclusion or next workflow step. This is a structured judgment of evidence and remaining uncertainty, not a calibrated probability of correctness, success, or safety. A score never supplies facts, turns worker agreement into proof, passes an unrun/failed check, or grants authorization.

- Confidence score factors and weights:
  - Requirement/AC and changed-scope coverage 30%
  - Direct source and executed-check evidence for the claimed stage 35%
  - Data-flow, dependency and environment understanding 20%
  - Risk and regressions 15%.

### Present results

Present findings by severity with an **apply now / apply later / proceed as-is** recommendation. Separate authorized fixes from items needing a decision. Proceed with authorized corrections without asking again. Leave optional changes pending unless explicitly approved.

For a `render-view` response, match each answer to the current finding. Keep unanswered and comment-only items open. Limit bulk approval to the identified findings and honor explicit exceptions.

### Apply authorized review findings

In **Review only**, skip this step. Otherwise apply only verified findings covered by the selected mode and any item-specific decisions. Leave unconfirmed findings open.

After edits, reassess which checks are affected. Rerun those checks, including the original reproduction for a defect fix. If you cannot bound the impact, run the full relevant suite. Reuse unaffected results only under the rules above.

For a concurrency fix, repeat the failing operation order or workload in an authorized test environment. Compare with the pre-fix evidence. If a partial fix is known, verify that the check catches it. If the conditions cannot be reproduced, state exactly what remains unverified.

### Post-review

1. After edits, recompute the confidence score using the same factors and weights.

2. Report the mode, review coverage, decisions and pending items. Mark only actual edits as applied and state their verification results. In **Review only**, report in chat unless the user requested a report file.

   In the review report or authorized task notes, distinguish `Executed`, `Reused` and `Not run` from the result. Record the command or procedure, scope, result, relevant input versions or snapshot and execution context. For reuse, cite the original run and explain why it still applies. For unavailable checks, give the reason. Summarize these distinctions in the handoff.

3. Gracefully stop running any services or background processes you've launched (only the ones you launched, do not touch processes that belong to other worktrees or the user)

4. Summarize the review and confidence score. If edits were made, explain what changed from the initial assessment.
