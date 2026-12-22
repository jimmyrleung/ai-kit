---
name: implement-task
description: "Implements and verifies a given task. Use to implement, work on, or pick up a task from where it was left. Accepts a prefix, tasks-doc path, a specs folder/doc, task number, task ID, or short description. Batched code review belongs to review-implementation."
---

# implement-task

## Goal

Implement a specific task end-to-end ans verify its implementation.

## Approach

**The approach should follow each subsection below sequentially.**

### Resolve the target

The first thing to do is to resolve the target task first.

Accept whatever the invocation provides and understand what type of task are you going to work:

- An ad-hoc implementation, like a straightforward implementation from a plan, investigation, or even inline prompt
- A specific task from a tasks document, and it could be:
  - A single tasks document - in that case, identify what is the next task to be implemented
  - If it is a task from a tasks document created with the `tasks-breakdown` skill, resolve both the `tasks.md` and the specific `task_[num].md` you are going to work next

If you can't resolve the target, ask rather than guess.

### Initial context

With the target resolved, gather additional context for its execution.

1. Read the target task thoroughly and referenced documents

2. Read the AGENTS.md file(s) and any referenced documents in it (especially rules) to gather context from each project involved.

3. If not done on step 1, read any relevant sibling documents that can provide additional context (requirements, techspec, past tasks, etc.)

4. Do a web search (web search tool, firecrawl, etc. according to what's available) on any relevant framework, lib, docs, or any other thing that is relevant for the task and is not necessarily present in it or its files

> If running on a loop like `/goal` or similar, you don't have to re-read any documents that didn't have had any changes

### Pre-implementation checklist

With the initial context resolved, ensure all items from the following list are checked

- [ ] I have read the whole target task document and its referenced documents
- [ ] I have read the AGENTS.md file(s) and any referenced documents in it or there isn't an AGENTS.md file to read
- [ ] I have read any relevant sibling documents or there are no relevant sibling documents
- [ ] I did search for anything relevant or there isn't anything relevant to search
- [ ] Task dependencies and lifecycle prerequisites are met; write/resource conflicts are
      serialized or have explicit isolation and reconciliation
- [ ] I understand the acceptance criteria (for a fix: the investigation's expected
      behavior plus the ACs)
- [ ] For greenfield tasks: I understand the user-observable behavior
      this task moves forward

### Implement

1. Create a step-by-step implementation plan for the specific task. It must be aligned with the [Initial context], especially on:

- Completing it means progress on completing the requirements/techspec (when they are present) or progress on completing part of a given implementation plan
- Accounting for key information that relevant references and search results provide
- Following the chosen approach and architecture
- Following the repo's coding standards and rules

2. Calculate the confidence score for the plan with the following guidance, factors, and weights.

- Confidence score guidance: use an explicit 0–100% assessment for the scoped conclusion or next workflow step. This is a structured judgment of evidence and remaining uncertainty, not a calibrated probability of correctness, success, or safety. A score never supplies facts, turns worker agreement into proof, passes an unrun/failed check, or grants authorization.
- Confidence score factors and weights:
  - Requirement/AC and changed-scope coverage 30%
  - Direct source and executed-check evidence for the claimed stage 35%
  - Data-flow, dependency and environment understanding 20%
  - Risk and regressions 15%.

3. Scope guard: when the implementation surfaces work beyond the task's boundaries:

- **Critical issues** (bugs in surrounding code, architectural problems, code that needs
  refactoring for safety) → STOP, document the issue, propose it separately, and get
  explicit approval before proceeding. Never fold it into the current task — even in
  auto-accept mode.
- **Nice-to-haves** ("while we're here" improvements not required by the task) → capture
  them as named follow-ups in the prefix's reference files; do not implement them now.

4. Execute the implementation plan. A loop such as `/goal` keeps work moving within the authorized scope. Preserve the user's confidence thresholds, approval requirements, risky-command restrictions and Git rules throughout.

### Verify implementation

1. Identify the build, tests and other checks required by the change, acceptance criteria and repository rules.

2. Run each required check unless a prior result qualifies for reuse.

   - Reuse only a deterministic pass for the same command and scope. Inspect the original result and compare the relevant source, tests, fixtures, dependencies, configuration, build inputs and environment with the current working tree and execution context. Include staged, unstaged and untracked inputs. A matching commit alone is insufficient.
   - Rerun affected checks if inputs changed, evidence is incomplete or a later run failed. If the impact is uncertain, run the full relevant suite. A subset covers only that subset. Always execute checks requiring a fresh run, defect reproductions and checks sensitive to timing, concurrency or live state.

3. Ensure every item from the task's acceptance criteria is met.

4. Inspect the implementation to confirm it did what it was supposed to do and didn't violate its scope.

5. When applicable, execute a live validation using any tools, skills, and/or AGENTS.md instructions available to confirm the expected behavior is solid.

- If live validation is unavailable, record it as `Not run` with the reason. This alone does not block task completion. Flag any required live check for final QA.

#### Review depth for steps 3–5

Choose review depth by the consequences of a missed defect, even for a one-line change.

- **Low risk** — Verify a local, well-tested change inline. Honor an explicit request for independent review.
- **Medium risk** — Ask one independent reviewer to test the highest-risk assumption, such as a changed contract between components or a path with weak coverage.
- **High risk** — Assign independent reviewers distinct failure modes. For example, check both unauthorized access and unintended denial after an authorization change. Consider payments, migrations, infrastructure and concurrency.

Use subagents only when authorized and available. Give each reviewer a focused question and ask for evidence without edits. If independent review is unavailable, run focused passes inline and disclose the missing independence. Leave any explicit independence requirement open. The lead verifies findings and owns authorized changes.

Model recommendations when delegating, subject to the user's preferences and host capabilities:

- Claude code: Fable high
- Codex: Astra high
- Cursor: Grok high or Fable high
- Any other harness: ask the user

### Post-implementation

1. Update task progress and verification in the task notes, or in the handoff for ad hoc work. Mark completed work in both the task and its summary.

   - Mark checks `Executed` or `Reused` separately from the result. For each run, record the command or procedure, scope, result, relevant input versions or snapshot, and execution context. Group checks that share context.
   - For reuse, cite the original run and explain how you confirmed its inputs still match. Record unavailable checks as `Not run` with the reason. Distinguish executed and reused checks in the final summary.

2. When the task is completed and not blocked/interrupted, re-calculate the confidence score using the same guidance, factors, and weights.

- Document it in the task notes comparing with the plan confidence score.
- Once this process is complete, it is expected that you present the confidence summary to the user in the following format:

  ```
  Confidence: X% - {behavior verified and the checks that established it}
  Remaining uncertainty: {unverified assumption or gap and the behavior it could affect}
  ```

3. Add task notes in a specific task notes section for any implementation gaps or decisions made during the implementation.

4. Gracefully stop running any services or background processes you've launched (only the ones you launched, do not touch processes that belong to other worktrees or the user)

- This should be execute not only when the task is completed successfully, but also when it is blocked or interrupted for some reason.
- Skip condition: if running on a loop like `goal` and you know in subsequent tasks you will still need the services/processes running, you can skip this step

5. Provide a concise and brief final implementation summary for this whole process.

#### Finish boundary

Carry the task scope and the user's authorization into `review-implementation`. If review was requested, follow that instruction at the agreed boundary. Otherwise suggest a review prompt when:

- This is the last task of a set of implementation tasks
- This is the last task being implemented in a given boundary

Default to **Review only** for a standalone review or unclear repair authority. Use **Review and fix** when the user authorized in-scope corrections. Use **Review and improve** only for explicitly authorized improvements. A review-only request takes precedence over prior implementation authority. Keep exclusions and pending decisions in the handoff.

Example 1 - given we are implementing a set of 6 tasks, where 4 are backend and 2 are frontend tasks:

- If that's the 4th task (last backend task), suggest `review-implementation` for the whole back-end implementation
- If that's the 6th task (last task implemented), suggest `review-implementation` for either the whole implementation if no review was done, or just for the front-end tasks if the backend tasks were already reviewed.

Example 2 - given we are implementing a set of 10 tasks, where 6 are in repo 1, and 4 in repo 2:

- Suggest `review-implementation` at the right boundaries following [Example 1] for repo 1, and then do the same thing for repo 2.
- Even though the work is cross-repo it is expected that each repo has its own review passes as they are probably going into separate PRs
