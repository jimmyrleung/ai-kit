---
name: qa-execution
description: "Verifies a finished implementation end-to-end against requirements, specs, tasks, and release readiness, fixes verified defects with regression tests, and produces a GO/NO-GO decision in specs/[slug]/qa.md. Use when executing QA, running build/tests and live validation, checking acceptance criteria, docs consistency, or release readiness, or doing final verification and GO/NO-GO on completed work. Task implementation belongs to implement-task; code-quality review belongs to review-implementation."
---

# QA execution

Verify a finished implementation end-to-end, fix verified defects within the approved design, record evidence in `specs/[slug]/qa.md`, and reach an explicit **GO / NO-GO** decision.

Goals:

- Confirm the build and automated tests pass before spending time on live validation
- Verify intended behavior with real-world live validation when applicable
- Verify every acceptance criterion (AC) with appropriate evidence and confirm requirements goals are met
- Root-cause and fix defects found during QA, hardening regression tests to cover them
- Confirm observable spec/task alignment, docs consistency, and release readiness
- Record all evidence and produce a final **GO / NO-GO** decision

**IMPORTANT**: Do **not** review code style, conventions, or internal architecture — that belongs to `review-implementation`. Verify outcomes, observable contracts, and release readiness. (Any bug fix you make during QA must still follow the repository's `AGENTS.md` and referenced rules.)

## Real-world testing

Simulate how a QA engineer validates the feature using the available tools:

- **UI / front-end:** Use browser tools (Playwright MCP, DevTools MCP, agent browser tools, or similar) to verify behavior, layout, responsiveness, and accessibility.
- **APIs / back-end:** Send real requests and inspect responses (status, headers, payloads).
- **Data stores:** Use database MCPs or CLI tools (`sqlcmd`, `psql`, etc.) to confirm how data landed.
- **Workers / background jobs:** Inspect execution logs, queues, and side effects.

## Approach

**Follow each section below sequentially.**

### 1. Resolve target and initial context

1. Accept a loose target: a feature/specs folder, implementation plan, prefix, doc path, or inline description. If you cannot lock down the target implementation, stop and ask the user for details.

2. Read all available artifacts for the target: requirements/PRD, techspec, tasks docs, investigation, implementation plan, and relevant history.

3. Read the project `AGENTS.md` file(s) and any referenced rules to know required build/test commands, environment constraints, and standards for any QA-time fixes.

4. Check for `review-implementation` evidence. If none is found, record a warning in the QA report and notify the user, then continue (do not hard-block).

5. When a tasks document exists, verify that every task marked complete has an associated implementation, tracked acceptance criteria, and tests. Record any gap as a finding to resolve or block on.

6. Build a verification list with one or more verification items per acceptance criterion, linked to automated test scenarios when available. Match each AC to its required evidence type:
   - **Testable AC** — automated test reference (test ID and `file:line`)
   - **Observable runtime/UI AC** — live evidence (screenshot, request/response, logs, DB query output)
   - **Code-level / non-UI AC** — `file:line` evidence confirming the behavior
   - **Subjective / manual AC** — ask the user and record their actual confirmation

7. Write the initial QA report following [references/TEMPLATE.md](./references/TEMPLATE.md) at `./specs/[slug]/qa.md` (alongside the target spec docs when a spec folder exists). Leave sections not yet run blank for now.

### 2. Build and automated tests

Run cheap automated checks first so broken builds or failing tests are caught before spinning up live services.

1. Verify that every testable acceptance criterion is covered by automated tests.

2. Run the build (when applicable) and all automated test suites that do not require manually started services (unit, integration, self-contained E2E). Check the repository's coverage target if one is defined.

3. If the repository has E2E tests that require services started in **Prepare**, mark them as deferred and run them right after **Prepare**, before interactive live validation.

4. Record every build and test command in `specs/[slug]/qa.md` with an explicit status:
   - `PASS` — command exited 0 (record exact command and brief result)
   - `FAIL` — command exited non-zero (record command, 2–3 line failure digest, and resolution)
   - `BLOCKED` — could not execute due to sandbox/permission/missing toolchain (record command, reason, and resolution)

5. **Fail-fast fix rule:** If the build or any automated test fails, fix the root cause inline before moving to **Prepare** (do not mask symptoms; log the defect in `Bugs found and fixed`; add or update a regression test as needed; re-run until green). **Pause and request user approval** if a fix requires changing the techspec or implementation plan.

This step is complete when the build and all non-deferred automated test suites pass (or any `BLOCKED` check is recorded with its reason and resolution).

### 3. Prepare

1. If live validation is not applicable or cannot run in this environment, record the concrete justification in `specs/[slug]/qa.md`, confirm any subjective/manual ACs with the user, and skip **Execute live validation** and **Accessibility testing** (proceed to **Fix and revalidate** if open bugs exist, otherwise go to **Final readiness checks**).

2. Otherwise, list every service, database, browser, or process needed for live validation. Ask the user to start anything you cannot launch yourself.

3. Launch and health-check every required dependency before testing:
   - APIs: healthy response from `/health` or an equivalent endpoint
   - UI: launch the app in the browser tool and confirm it renders
   - Databases / containers: listening on the expected port and answering a no-op query

This step is complete when every required dependency is confirmed healthy.

### 4. Execute live validation

1. If any environment-dependent E2E test suites were deferred from **Build and automated tests**, run them first and record their `PASS` / `FAIL` / `BLOCKED` results.

2. Validate each verification item against its acceptance criterion using real tools, checking:
   - Intended application behavior and edge flows
   - Expected application and persisted data state
   - Expected UI design and responsiveness (for UI work)

3. For any subjective or manual AC, ask the user and record their actual confirmation in the report.

4. For every verification item:
   - Mark it `PASS`, `FAIL`, or `BLOCKED` in `specs/[slug]/qa.md` with concise details.
   - Save evidence (screenshots, logs, request/response payloads, DB outputs, workflow traces) under `./specs/[slug]/evidences/` and link it from the verification item — do not paste raw dumps into `qa.md`.
   - Before logging a product bug, check the expected result against the acceptance criterion and verify the actual starting state and target. If the script was wrong, keep the original evidence, explain the correction and link the rerun. Leave the item unresolved until verified.
   - For confirmed product defects, log a bug in `Bugs found and fixed` and link the bug ID from `Acceptance criteria verified`.

This step is complete when every verification item is marked `PASS`, `FAIL`, or `BLOCKED` with linked evidence or user confirmation.

### 5. Accessibility testing

**Only applicable for UI work** (skip when there is no UI or live validation was skipped): on each affected screen, use browser tools to verify:

- [ ] Keyboard navigation (Tab, Enter, Esc)
- [ ] Interactive elements have descriptive labels
- [ ] Images have appropriate alternative text (`alt`)
- [ ] Adequate color contrast
- [ ] Form controls have associated labels
- [ ] Clear and accessible error messages
- [ ] Appropriately sized fonts

Record results in `specs/[slug]/qa.md` and log any failures in `Bugs found and fixed`.

### 6. Fix and revalidate

Skip this step if no open bugs were found in Steps 4–5.

For each open bug in `Bugs found and fixed`:

1. Apply a root-cause fix following the repository's `AGENTS.md` rules. Do not mask symptoms.
2. Add or update a regression test that fails without the fix.
3. Revalidate the affected flow and capture new evidence under `./specs/[slug]/evidences/` confirming it passes.
   For a concurrency fix, repeat the failing operation order or workload in an authorized test environment. Compare with the pre-fix evidence. If a partial fix is known, verify that the check catches it. If the conditions cannot be reproduced, state exactly what remains unverified.
4. Update both `Bugs found and fixed` and `Acceptance criteria verified` in `specs/[slug]/qa.md` with the fix details, regression test reference, and new evidence link.

**IMPORTANT**: If a fix requires changing the implementation plan or techspec, pause and request user approval with details on why it is needed and what will change.

**Final green re-run:** Whenever any code or test changed in this step, re-run the full build and automated test suites (including any deferred E2E tests) to confirm zero regressions, and update `Build and automated tests` in `specs/[slug]/qa.md`.

This step is complete when every failed item passes with covering tests, or is explicitly blocked or accepted by the user.

### 7. Final readiness checks

1. **Observable spec and task alignment:** Confirm that shipped observable contracts match the spec (endpoints/APIs, request/response shapes, data models, integrations) and that every completed task in the tasks document has implementation, AC coverage, and executed tests.

2. **Docs consistency:** Confirm specs and repository docs align with what actually shipped (including any QA-time fixes):
   - Did implementation or QA fixes reveal a gap a doc should record?
   - Are file paths, function names, and API signatures in docs consistent with what shipped?
   - Are there stale docs or outdated decisions?
   Update docs when in scope, or record remaining doc follow-ups clearly.

3. **Release readiness checklist:** Build a concise checklist of everything required to release safely (migrations, env vars, configuration, feature flags, infra changes, rollout/manual steps) and verify each item. Every item must either be checked `[x]` or carry an explicit justification (e.g., `"user must apply migration manually before deploy"`, `"cannot verify from local environment"`).

Record all three subsections in `specs/[slug]/qa.md`.

### 8. Post-execution and GO/NO-GO

1. Gracefully stop any services or background processes you launched during this run (only the ones you launched; never touch processes belonging to the user or other worktrees).

2. Calculate and record the confidence score in `specs/[slug]/qa.md`:
   - Use an explicit 0–100% assessment for the scoped conclusion or next workflow step. This is a structured judgment of evidence and remaining uncertainty, not a calibrated probability of correctness, success, or safety. A score never supplies facts, turns worker agreement into proof, passes an unrun/failed check, or grants authorization.
   - Factors and weights:
     - Requirement/AC and changed-scope coverage: 30%
     - Direct source and executed-check evidence for the claimed stage: 35%
     - Data-flow, dependency, and environment understanding: 20%
     - Risk and regressions: 15%

3. Determine and record the final **GO / NO-GO** decision in `specs/[slug]/qa.md`:
   - If any build, automated test, acceptance criterion, task closure, or critical readiness check is `FAIL` or unaccepted `BLOCKED`, the decision is **NO-GO** with explicit reasons.
   - If all checks pass (and any skipped live validation or manual release items have valid justifications or user confirmations), recommend **GO** and ask the user for final **GO / NO-GO** sign-off.

4. Present a concise final summary ending with the decision and confidence score in this format:

```text
Decision: GO (pending your sign-off) | NO-GO — {reason}
Confidence: X% - {justification}
Remaining uncertainty: {justification}
```
