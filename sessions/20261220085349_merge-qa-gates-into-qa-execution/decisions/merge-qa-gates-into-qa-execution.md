# ADR — Merge `qa-gates` into single-pass fail-fast `qa-execution`

- **Date:** 2026-12-20
- **Status:** Accepted

## Context

In the v3 delivery chain (`implement-task` → `review-implementation` → `qa-execution` → `qa-gates`), `qa-execution` was usually sufficient to ship, while `qa-gates` duplicated context reads, acceptance-criteria checks, and test runs. At the same time, `qa-gates` held several valuable closure checks missing from `qa-execution`: explicit build verification, `PASS`/`FAIL`/`BLOCKED` reporting, final post-fix green re-runs, task closure verification, subjective/manual AC confirmation, docs consistency, a release readiness checklist, and an explicit GO/NO-GO decision.

Additionally, `qa-execution` previously ran `Automated tests` *after* `Prepare` and `Execute` (live validation), which wasted local environment setup and risked invalidating live evidence when builds or cheap tests failed.

## Decision

1. **Consolidate into one `qa-execution` skill** (rewritten from scratch rather than patched) and archive `skills/qa-gates/` to `archive/v3/qa-gates/`.
2. **Adopt a fail-fast 8-step order:**
   1. Resolve target and initial context (loose target resolution, warn if `review-implementation` evidence is absent, verify completed tasks, map AC evidence types)
   2. Build and automated tests (fix root causes inline before `Prepare`; pause only if spec/plan changes; defer service-dependent E2E suites to right after `Prepare`)
   3. Prepare (or record a concrete justification to skip live validation)
   4. Execute live validation (deferred E2E first, then live checks, evidence links, and user confirmation for subjective/manual ACs)
   5. Accessibility testing (UI only)
   6. Fix and revalidate (root-cause fix + regression test + live revalidation + full build/test re-run when code/tests change)
   7. Final readiness checks (observable spec/task alignment, docs consistency, release readiness checklist)
   8. Post-execution and GO/NO-GO (stop only agent-launched processes, confidence score, explicit GO/NO-GO in `specs/[slug]/qa.md`)
3. **Preserve clear ownership boundaries with `review-implementation`:** drop Gate 1 (code rules/conventions) and internal architecture review from QA; keep QA focused on outcomes, observable contracts, and release readiness (while requiring QA-time bug fixes to obey `AGENTS.md`).
4. **Use one canonical report:** record all evidence, readiness checks, and GO/NO-GO inside `specs/[slug]/qa.md` (already discovered by `render-view`) instead of introducing `qa-gates.md`.

## Consequences

- **Positive:** One QA stage, zero duplicated context reads or AC passes, faster failure on broken builds/tests, automatic compatibility with `render-view`, and clean support for non-live-testable work via justified skips.
- **Trade-offs:** Missing `review-implementation` evidence now warns rather than hard-blocks; teams wanting strict review gating rely on the recorded warning and user GO/NO-GO sign-off.
- **Follow-ups:** Validate real-world triggering of the expanded `qa-execution` description on upcoming features.
