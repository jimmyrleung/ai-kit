# Guided reviews in render-view

16 December 2026 · Applied locally for a trial on real engineering reviews.

The starting page had 15 illustrations. After showing why a paid customer received a reminder, it
returned to the invoice lifecycle and left the reviewer to connect the two. The first redesign
reordered the illustrations under questions. The user still found the explanation disconnected.

The useful change was to stay with invoice #1042. Moving payment past the last status check
reveals a possible failure. That gives the reviewer a concrete test to request before approval.
The user accepted this direction for a trial across three linked pages.

| Page | What the reviewer can investigate |
|---|---|
| Spec | Change when the customer pays or voids the invoice and check which emails they should receive. |
| Techspec | Move payment across the second read, inspect the handoff to the mailer and ask what prevents a late send. |
| Decisions | Compare rechecking with cancellation, then test a restart before the send marker is written. Follow the affected cards to answer. |

## Decisions and lessons

- [Give Explore its own narrative](decisions/guided-explore.md). Read preserves the Markdown order and Review collects pending work. Moving the same figures between modes preserves the reader's selections.
- [Let the reader test a design claim](decisions/interactive-experiments.md). Brief prose establishes the stakes, explains what changed and connects the result to a review question.
- A decision under a fourth-level heading was initially attributed to its parent section. Respond now uses the original exhibit anchor. Test the exported answer as well as the visible selection.

## Changes and verification

The [skill](../../skills/render-view/SKILL.md), [authoring guide](../../skills/render-view/references/journeys.md),
[exhibit contracts](../../skills/render-view/references/exhibits.md), renderer, browser assets, round
and tour guidance, README and inventory were updated. The [fixture](../../specs/render-view-redesign/fixture/README.md)
adds synthetic requirements, four guided documents, experiment data and regression coverage.

- All 18 regression tests passed on Python 3.10 and 3.12. JavaScript syntax, portability and installation checks passed.
- Isolated DOM tests exercised 11 cases, six premise or decision links, navigation back to source and an explicit D4 answer. Exploration alone left Respond unchanged.
- All three entry pages passed freshness checks. Four of six documents used guided Explore. Tasks and the single task file exercised the section layout.
- The final layouts still need visual verification across viewport sizes and themes. The fixture does not establish how well the approach works on a real large PR.

Both managed skill roots resolve to the checkout. Before this handoff, the worktree had 17 modified
and 10 new files. No commit or push was made. Generated views remain ignored.

## References

[Clean Architecture](https://neyltonbenjamim.com.br/estudos/clean-architecture-claude-fable.html)
illustrated progressive explanation. [Anatomia do Harness](https://neyltonbenjamim.com.br/estudos/Anatomia%20do%20Harness.html)
showed how changing a single input can make a consequence visible. The existing visual identity was retained.

See [continuation notes](LOGS.md) and the [memory draft](long_term_memory.md).
