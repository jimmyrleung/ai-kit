# QA Report — [Feature Name]

Save evidence files in `specs/[slug]/evidences/` and link them below; do not paste raw dumps here.

## Summary

- Date: [YYYY-MM-DD]
- Decision: GO (pending sign-off) / GO / NO-GO
- Prior review evidence: Present ([link or note]) / Missing (warned)
- Total acceptance criteria: [X]
- Acceptance criteria met: [Y]
- Bugs found: [Z] (Fixed: [A], Blocked: [B])

## Build and Automated Tests

| Layer / Check | Command | Status | Digest / Notes | Resolution |
| --- | --- | --- | --- | --- |
| Build | `[command]` | PASS / FAIL / BLOCKED / NOT APPLICABLE | [brief result or 2–3 line digest] | [none / fix / action] |
| Unit / Integration | `[command]` | PASS / FAIL / BLOCKED / NOT APPLICABLE | [brief result or 2–3 line digest] | [none / fix / action] |
| E2E | `[command]` | PASS / FAIL / BLOCKED / DEFERRED / NOT APPLICABLE | [brief result or 2–3 line digest] | [none / fix / action] |

- Coverage: [value, target, or NOT APPLICABLE]
- Final post-fix re-run: [PASS (`[commands]`) / NOT NEEDED (no code changes during QA)]

## Live Validation

> If skipped: `SKIPPED — [concrete justification]`

| ID | Flow | Result | Evidence | Notes |
| --- | --- | --- | --- | --- |
| LV-01 | [flow] | PASS / FAIL / BLOCKED | [link to screenshot, log, payload] | [notes] |

## Acceptance Criteria Verified

| ID | Acceptance Criterion | Evidence Type | Test / Check Ref | Status | Evidence / Confirmation | Bugs |
| --- | --- | --- | --- | --- | --- | --- |
| AC-01 | [description] | Test / Live / Code / Manual | [UT-01 / `file:line` / user] | PASS / FAIL / BLOCKED | [link to evidence or user confirmation] | [bug IDs or —] |

## Accessibility

> `NOT APPLICABLE` (non-UI change or live validation skipped) or complete checklist:

- [ ] Keyboard navigation (Tab, Enter, Esc)
- [ ] Interactive elements have descriptive labels
- [ ] Images have appropriate alternative text (`alt`)
- [ ] Adequate color contrast
- [ ] Form controls have associated labels
- [ ] Clear and accessible error messages
- [ ] Appropriately sized fonts

## Bugs Found and Fixed

| ID | Description | Severity | Status | Fix | Regression Test | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| BUG-01 | [description] | High / Medium / Low | Fixed / Blocked | [fix summary or blocker reason] | [test ref] | [evidence link] |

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

**Decision:** GO (pending user sign-off) / GO / NO-GO — [reason]

### Confidence Score

- Requirement/AC and changed-scope coverage (30%): [notes]
- Direct source and executed-check evidence (35%): [notes]
- Data-flow, dependency, and environment understanding (20%): [notes]
- Risk and regressions (15%): [notes]

```text
Decision: GO (pending your sign-off) | NO-GO — {reason}
Confidence: X% - {justification}
Remaining uncertainty: {justification}
```
