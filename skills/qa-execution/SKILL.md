---
name: qa-execution
description: "Verifies a finished implementation end-to-end and records evidence and a GO/NO-GO decision in specs/[slug]/qa.md. Use for QA execution, build and test runs, live validation, acceptance checks, release readiness, or an independent verification-only assessment. Supports in-scope repairs with regression tests and report-only requests. Use implement-task for implementation and review-implementation for code-quality review."
---

# QA execution

Verify observable behavior against the approved design. Record evidence in `specs/[slug]/qa.md` and reach an explicit **GO / NO-GO** decision. Code quality and internal architecture belong to `review-implementation`.

In both modes, execute the full applicable QA cycle on the release candidate. Earlier implementation and review results guide coverage but cannot satisfy a required QA check. Mark unavailable required checks `BLOCKED`.

## Choose the mode from the request

- **QA and repair (default).** Fix confirmed defects within the authorized scope and repository rules. Ask before changing the design, implementation plan or scope.
- **Verification only.** For an independent assessment, report-only request or explicit instruction to avoid fixes, investigate and report findings. Limit edits to the QA report and evidence. Leave application code, tests, configuration and other docs untouched until repairs are authorized.

If the user prohibits all writes, use read-only checks and report in chat throughout. Mark required checks that would write files as `BLOCKED`.

## Diagnose failures before editing

Apply this rule to build, automated, live and accessibility checks in both modes. Preserve the original failure. Compare the expected result with the approved acceptance criterion (AC) or build contract. Check the target, starting data, selectors, timing and environment. Reproduce on a controlled input where possible. If the cause is uncertain, leave the finding open and record the next check.

| Finding | Action when repairs are authorized |
| --- | --- |
| Application defect | Fix the responsible behavior and cover it with a regression test. |
| Test defect | Correct the check or fixture against the approved contract. Keep the original requirement intact. |
| Environment issue | Restore the prerequisite within scope or mark affected checks `BLOCKED` with the reason. |
| Ambiguous requirement | Mark the affected check `BLOCKED` and ask the user to resolve the expectation before editing. |

Link each finding to the original evidence and any rerun. Only a successful rerun can change a failed check to `PASS`. For example, if a setting must retain its value, compare the parsed value. A change in JSON key order alone does not violate that requirement.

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

7. Record the mode and scope in the initial QA report following [references/TEMPLATE.md](./references/TEMPLATE.md) at `./specs/[slug]/qa.md` or in chat for a no-write request. Leave sections not yet run blank for now.

### 2. Build and automated tests

Run cheap automated checks first so broken builds or failing tests are caught before spinning up live services.

1. Verify that every testable acceptance criterion is covered by automated tests.

2. Run the build (when applicable) and all automated test suites that do not require manually started services (unit, integration, self-contained E2E). Check the repository's coverage target if one is defined.

3. If the repository has E2E tests that require services started in **Prepare**, mark them as deferred and run them right after **Prepare**, before interactive live validation.

4. Record every build and test command in the QA report with an explicit status:
   - `PASS` — the check ran and passed (record exact command and brief result)
   - `FAIL` — the check ran and failed (record command, failure digest and finding)
   - `BLOCKED` — a prerequisite prevented verification (record command, reason and next action)

5. Diagnose failures immediately. For authorized repairs, apply Step 6's fix and targeted rerun before starting dependent work. If a prerequisite still fails or is unavailable, mark dependent checks `BLOCKED`. Continue independent checks and report unresolved findings in either mode.

### 3. Prepare

1. Use `NOT APPLICABLE` only when the scope has no such requirement. Explain why. Evaluate live, deferred E2E and accessibility checks separately.

2. List the services, databases, browsers and processes needed for applicable checks. Ask the user to start anything you cannot launch yourself.

3. Launch and health-check every required dependency before testing:
   - APIs: healthy response from `/health` or an equivalent endpoint
   - UI: launch the app in the browser tool and confirm it renders
   - Databases / containers: listening on the expected port and answering a no-op query

If a dependency remains unavailable, record each affected required check and AC as `BLOCKED` with the reason. Run the remaining checks, including manual confirmations.

### 4. Execute live validation

1. If any environment-dependent E2E test suites were deferred from **Build and automated tests**, run them first and record their `PASS` / `FAIL` / `BLOCKED` results.

2. Validate each verification item against its acceptance criterion using real tools, checking:
   - Intended application behavior and edge flows
   - Expected application and persisted data state
   - Expected UI design and responsiveness (for UI work)

3. For any subjective or manual AC, ask the user and record their actual confirmation in the report.

4. For every verification item:
   - Mark it `PASS`, `FAIL`, or `BLOCKED` in the QA report with concise details.
   - When writes are allowed, save evidence (screenshots, logs, request/response payloads, DB outputs, workflow traces) under `./specs/[slug]/evidences/` and link it from the verification item. Otherwise summarize observed results in chat.
   - Diagnose any failure, including deferred E2E failures. Link the finding from the affected check and AC.

This step is complete when every applicable item has a status and evidence, a user confirmation or a concrete blocker.

### 5. Accessibility testing

For UI work, use browser tools on each affected screen. Mark required checks on unavailable screens `BLOCKED`. For non-UI work record `NOT APPLICABLE`.

- [ ] Keyboard navigation (Tab, Enter, Esc)
- [ ] Interactive elements have descriptive labels
- [ ] Images have appropriate alternative text (`alt`)
- [ ] Adequate color contrast
- [ ] Form controls have associated labels
- [ ] Clear and accessible error messages
- [ ] Appropriately sized fonts

Record results in the QA report. Diagnose failures and link the findings.

### 6. Fix and revalidate

In **verification only**, report unresolved findings and proceed to Step 7 without repairs.

For each authorized repair, including early fixes in Step 2, follow the repository's `AGENTS.md` rules.

1. Change only the layer responsible for the failure. For an application defect, add or update a regression test that fails without the fix.
2. Rerun the affected check and capture fresh evidence under `./specs/[slug]/evidences/`.
   For a concurrency fix, repeat the failing operation order or workload in an authorized test environment. Compare with the pre-fix evidence. If a partial fix is known, verify that the check catches it. If the conditions cannot be reproduced, state exactly what remains unverified.
3. Update the finding and affected checks with the change, regression test where relevant and actual rerun result.

After the last code or test change anywhere in QA, rerun the full build and automated suites, including deferred E2E. Record all results and diagnose any new failures.

### 7. Final readiness checks

1. **Observable spec and task alignment:** Confirm that shipped observable contracts match the spec (endpoints/APIs, request/response shapes, data models, integrations) and that every completed task in the tasks document has implementation, AC coverage, and executed tests.

2. **Docs consistency:** Confirm specs and repository docs align with what actually shipped (including any QA-time fixes):
   - Did implementation or QA fixes reveal a gap a doc should record?
   - Are file paths, function names, and API signatures in docs consistent with what shipped?
   - Are there stale docs or outdated decisions?
   Update docs only in QA and repair mode when authorized. Otherwise record follow-ups.

3. **Release readiness checklist:** Build a concise checklist of everything required to release safely (migrations, env vars, configuration, feature flags, infra changes, rollout/manual steps) and verify each item. Every item must either be checked `[x]` or carry an explicit justification (e.g., `"user must apply migration manually before deploy"`, `"cannot verify from local environment"`).

Record all three subsections in the QA report.

### 8. Post-execution and GO/NO-GO

1. Gracefully stop any services or background processes you launched during this run (only the ones you launched; never touch processes belonging to the user or other worktrees).

2. Calculate and record the confidence score in the QA report:
   - Use an explicit 0–100% assessment for the scoped conclusion or next workflow step. This is a structured judgment of evidence and remaining uncertainty, not a calibrated probability of correctness, success, or safety. A score never supplies facts, turns worker agreement into proof, passes an unrun/failed check, or grants authorization.
   - Factors and weights:
     - Requirement/AC and changed-scope coverage: 30%
     - Direct source and executed-check evidence for the claimed stage: 35%
     - Data-flow, dependency, and environment understanding: 20%
     - Risk and regressions: 15%

3. Determine and record the final **GO / NO-GO** decision in the QA report:
   - Resolve every remaining deferred or unrun required check as `BLOCKED` with a reason. Include build, automated tests, live validation, accessibility, ACs, task closure and critical readiness checks.
   - Any required `FAIL` or unaccepted `BLOCKED` means **NO-GO**. Only the user can explicitly accept a specific block. Record their decision and residual risk, keeping the status `BLOCKED`.
   - Recommend **GO** only when all required checks pass or have explicit acceptance for their blocks. Highlight accepted risks and ask for final user sign-off.

4. Present a concise final summary ending with the decision and confidence score in this format:

```text
Decision: GO (pending your sign-off) | NO-GO — {reason}
Confidence: X% - {release assessment and supporting evidence}
Remaining uncertainty: {unverified assumption or gap and its effect on release readiness}
```
