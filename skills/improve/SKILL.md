---
name: improve
description: "Reviews recorded workflow problems in batches and prepares evidence-backed proposals for owner review. Use when reviewing observations, resuming an interrupted improvement round, checking unresolved changes, or investigating recurring friction across sessions. For structural checks, inspect the live skills and run the kit's portability checks."
---

# Improve

Use observations from `close`, existing proposals and evidence supplied by the user. Keep the original observations and review history. A review can produce zero proposals.

This review writes only to the private improvement records and review timestamp. Do not edit live skills, instructions or memory during review. Approval of wording alone never authorizes installation.

## 1. Select a batch

1. Read `~/.agents/improvements/BACKLOG.md` and `~/.agents/improvements/REJECTED.md` if present. Check unfinished decisions and verification work even when there are no new observations, and avoid re-proposing previously rejected ideas unless materially new evidence arrived.
2. From the `ai-kit` root, run the bundled queue helper instead of diffing files manually:
   ```powershell
   node skills/improve/scripts/improve_queue.mjs audit
   node skills/improve/scripts/improve_queue.mjs pending
   node skills/improve/scripts/improve_queue.mjs cluster --pending-only
   ```
   `audit` reports always-loaded bytes (`root/AGENTS.md` + skill frontmatter), `SKILL.md` files over soft size ceilings, and any unlinked skill copies in host homes. `pending` diffs `~/.agents/observations/*.md` against `~/.agents/improvements/*_observations.csv`, and `cluster` groups notes by YAML `target` (falling back to filename tokens for legacy notes). Use `validate` to check YAML frontmatter and filename schemas. For structural checks, run `scripts/check_portability.py` and `sync-skills.py --check` directly.
3. Unindexed filenames are unprocessed, regardless of their date or the value of `lastExecutedAt`. Include user-selected evidence. Revisit indexed items when corrected, requested or due for follow-up.
4. For a large queue, choose a manageable batch by topic or date. State its scope, size and remaining count. Leave unread files unindexed. A new file with an older date must still appear next time.

## 2. Review and checkpoint

1. Read each selected observation, including free-form notes. Check the relevant references, current skills, project instructions and rules. Distinguish historical evidence from current behavior. If a required source is missing, record the gap and what would resolve it.
2. Group evidence by project, target and problem. Match existing proposals by purpose and source filenames before creating one. Attach corroborating or conflicting evidence to the same item. Multiple notes about one event count as one example.
3. Apply two anti-rot gates before proposing any edit to `root/AGENTS.md` or a `SKILL.md`:
   - **Code / Hook Before Prose:** If a safety or boundary rule failed `>= 2` times, propose a mechanical hook, linter, or script check rather than adding more prose. If an agent rewrote the same scratch script `>= 2` times, propose promoting a bundled script into `scripts/` and removing the prose it replaces.
   - **Replace, Don't Append:** Every proposal adding lines to `root/AGENTS.md` or a `SKILL.md` must state why a script or hook cannot enforce it and name any stale or overlapping prose to trim or remove.
4. For each supported change, record its category, target, proposed wording, evidence, confidence and remaining uncertainty. Distinguish shared instructions and skills from project instructions, rules and local skills. Use `write-skills` for proposed new skill content, keeping it in the review until authorized.
5. Save proposals and follow-ups in `BACKLOG.md` before indexing their sources. Preserve existing decisions, reasons and links. If replacing a backlog, keep its dated snapshot under `archive/`. For deferred evidence, record what should trigger another look. A retry after interruption must reuse any saved proposal.
6. After each completed batch, append one deduplicated row per reviewed observation to `yyyyMMdd_observations.csv` and atomically update `~/.agents/observations/state.json` using:
   ```powershell
   node skills/improve/scripts/improve_queue.mjs record --row-json <batch.json> --touch-state
   ```
   Each row records `Observation` (exact filename), `Candidate` (proposal reference if any), `Disposition` (`Reviewed`, `Deferred`, or `Already addressed`), `ConfidencePct`, and `ScopeAndUncertainty`. Keep proposal decisions separate from evidence dispositions, verify referenced proposals are reachable before passing `--touch-state`, and never infer completion from the timestamp.

## 3. Review decisions with the owner

Summarize the batch. Group proposals by category and sort by descending confidence. Include the confidence percentage and remaining uncertainty for each. Offer a walkthrough with a recommendation for each proposal. Include items below 85% in the walkthrough only on request.

Record decisions individually in `BACKLOG.md` and update the corresponding round in `REVIEW.md` if present. For every `Rejected` proposal, also append a row (date, target, summary, reason, source links) to `~/.agents/improvements/REJECTED.md`. When responses arrive through `render-view`, apply explicit choices only. Respect exceptions to bulk decisions. Keep unanswered or comment-only items open.

| Status | Evidence required |
| --- | --- |
| Proposed | Wording and supporting evidence await a decision. |
| Deferred | The owner postponed the proposal. Record the reason and when to revisit it. |
| Approved | The owner accepted the wording. Keep the item open until the authorized change reaches its targets. |
| Applied | A separately authorized change is present in the live target files. Record the actual changes in `applied/yyyyMMdd_[slug].md`. A prepared patch or dry run is insufficient. |
| Verified | Relevant checks passed for the intended targets. Link the evidence and state exactly what was tested. |
| Rejected | The owner declined the change. Preserve the reason and source links in `BACKLOG.md` and `REJECTED.md`. |

## 4. Report what remains

- Keep Proposed, Deferred, Approved and unverified Applied items in the backlog. Preserve a linked decision record for Verified and Rejected items before closing them.
- For each affected host, distinguish linked files from copies that need synchronization. Record partial rollout, failed or pending checks and the next action. If activation is part of the change, check discovery in a fresh session before marking it Verified. A matching file alone cannot establish discovery or behavior.
- Report how many observations were reviewed, deferred, already addressed and still unprocessed. Name the next batch or outstanding decision. Leave source retention to the owner.
