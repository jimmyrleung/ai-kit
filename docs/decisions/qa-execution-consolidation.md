# Decision: Merge `qa-gates` into Single-Pass Fail-Fast `qa-execution`

- **Date:** 2026-12-20
- **Status:** Accepted

## Context

Having both `qa-execution` and `qa-gates` at the end of the delivery chain duplicated context reads, acceptance-criteria checks, and test runs. Meanwhile, `qa-execution` ran automated tests after live setup, wasting environment preparation when builds or cheap tests failed, and lacked final release-readiness checks and an explicit GO/NO-GO verdict.

## Decision

1. **Consolidate into one `qa-execution` skill** and archive `skills/qa-gates/` under `archive/v3/qa-gates/`.
2. **Adopt a fail-fast 8-step order:** resolve target and context → build and automated tests → prepare live environment (or record a concrete skip reason) → execute live validation (deferred E2E first) → accessibility (UI only) → fix and revalidate → final readiness checks (spec/task alignment, docs consistency, release checklist) → cleanup and explicit GO/NO-GO decision.
3. **Preserve boundaries with `review-implementation`:** internal code conventions and architecture belong to review; `qa-execution` focuses on observable behavior, contracts, and release readiness (while requiring QA-time bug fixes to follow `AGENTS.md`).
4. **Keep one canonical report:** write all evidence, readiness checks, and GO/NO-GO into `specs/[slug]/qa.md` (auto-discovered by `render-view`).

## Consequences

- One QA stage with zero duplicated reads and faster failure when builds or automated tests break.
- Missing `review-implementation` evidence logs a warning rather than hard-blocking, relying on explicit owner GO/NO-GO sign-off.
