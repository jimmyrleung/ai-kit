# QA Report — [Feature Name]

Link evidence in `specs/[slug]/evidences/` below. Keep the original failure and rerun evidence separate. For a no-write request, report in chat with concise observations and existing evidence links.

## Summary

- Date: [YYYY-MM-DD]
- Mode: QA and repair / Verification only
- Scope: [target and any limits on changes]
- Decision: GO (pending sign-off) / GO / NO-GO
- Prior review evidence: Present ([link or note]) / Missing (warned)
- Total acceptance criteria: [X]
- Acceptance criteria met: [Y]
- Confirmed application defects: [total, fixed and open]

## Build and Automated Tests

| Layer / Check | Command | Status | Digest / Notes | Resolution |
| --- | --- | --- | --- | --- |
| Build | `[command]` | PASS / FAIL / BLOCKED / NOT APPLICABLE | [brief result or 2–3 line digest] | [none / fix / action] |
| Unit / Integration | `[command]` | PASS / FAIL / BLOCKED / NOT APPLICABLE | [brief result or 2–3 line digest] | [none / fix / action] |
| E2E | `[command]` | PASS / FAIL / BLOCKED / DEFERRED / NOT APPLICABLE | [brief result or 2–3 line digest] | [none / fix / action] |

- Coverage: [value, target, or NOT APPLICABLE]
- Final build and suite rerun: [PASS / FAIL / BLOCKED with command results / NOT NEEDED if no code or tests changed]

## Live Validation

> Use `NOT APPLICABLE` only for checks outside the required scope. Record each required check that could not run as `BLOCKED` with a reason.

| ID | Flow | Result | Evidence | Notes |
| --- | --- | --- | --- | --- |
| LV-01 | [flow] | PASS / FAIL / BLOCKED | [link to screenshot, log, payload] | [notes] |

## Acceptance Criteria Verified

| ID | Acceptance Criterion | Evidence Type | Test / Check Ref | Status | Evidence / Confirmation | Findings |
| --- | --- | --- | --- | --- | --- | --- |
| AC-01 | [description] | Test / Live / Code / Manual | [UT-01 / `file:line` / user] | PASS / FAIL / BLOCKED | [link to evidence or user confirmation] | [finding IDs or —] |

## Accessibility

> Use `NOT APPLICABLE` for non-UI work. For UI work, record results per screen and label unchecked items `FAIL` or `BLOCKED` with a reason and finding ID.

- [ ] Keyboard navigation (Tab, Enter, Esc)
- [ ] Interactive elements have descriptive labels
- [ ] Images have appropriate alternative text (`alt`)
- [ ] Adequate color contrast
- [ ] Form controls have associated labels
- [ ] Clear and accessible error messages
- [ ] Appropriately sized fonts

## Findings and Reruns

| ID / Check | Classification | Expected vs observed | Severity / Status | Action or next step | Original evidence | Rerun |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 / [check or AC] | Application defect / Test defect / Environment issue / Ambiguous requirement / Under investigation | [contract and controlled reproduction] | High / Medium / Low · Open / Resolved / Blocked | [fix and regression test, or next step] | [link] | [result and link, or why pending] |

## Final Readiness Checks

### Spec and Task Alignment

- [ ] Completed tasks map to implementation, acceptance criteria, and executed tests (or `NOT APPLICABLE`)
- [ ] Observable contracts (endpoints/APIs, data models, integrations) match the spec

### Docs Consistency

- [ ] Specs and repo docs match shipped file paths, signatures, and decisions (note updates or follow-ups)

### Release Readiness Checklist

- [ ] [Migration / env var / config / feature flag / rollout item] — [verified or justification]

## Conclusion

[Final QA assessment]

- Accepted blocks: [check ID, reason, explicit user acceptance and residual risk, or none]. Keep these checks `BLOCKED`.
- Any required `FAIL` or unaccepted `BLOCKED` means **NO-GO**. Mark outstanding required checks `BLOCKED` before deciding.

**Decision:** GO (pending user sign-off) / GO / NO-GO — [reason]

### Confidence Score

- Requirement/AC and changed-scope coverage (30%): [notes]
- Direct source and executed-check evidence (35%): [notes]
- Data-flow, dependency, and environment understanding (20%): [notes]
- Risk and regressions (15%): [notes]

```text
Decision: GO (pending your sign-off) | NO-GO — {reason}
Confidence: X% - {release assessment and supporting evidence}
Remaining uncertainty: {unverified assumption or gap and its effect on release readiness}
```
