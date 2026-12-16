# Use interactive experiments to test a review claim

**Status** Accepted for local trial on 16 December 2026.

## Context

Question headings improved navigation but still left the reader asking why each diagram mattered.
The useful moment came when the reader could move a payment past the last status check and see
why an extra read might still allow a reminder to be sent.

## Decision

Use an experiment when a reader can learn something by varying one condition. Establish the
normal case, keep the stages and alternatives stable, then display the consequences and the reason
for each authored case. Distinguish hypothetical failures from observed behavior. End with the
test or decision the comparison motivates.

Exploring a case never records an answer. Reviewers use the original decision cards to act.
Use a simpler scenario, table or sentence when it explains the issue more directly.

## Consequences

The author supplies the states and outcomes explicitly and cites supporting evidence. The renderer
validates the shape of each case. Reviewers still need to verify the claims against the source.
The local trial will show whether these interactions improve real reviews.

[Experiment contract](../../../skills/render-view/references/exhibits.md#experiment) · [Payment example](../../../specs/render-view-redesign/fixture/exhibits/payment-window.json)
