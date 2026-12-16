# Give Explore a review order independent of the source

**Status** Accepted for local trial on 16 December 2026.

## Context

Following the Markdown outline made a visually rich page feel like documentation. Readers had to
assemble a single design argument from sections written for different purposes.

## Decision

Author a journey for each substantial document under review. Order chapters around the reader's
questions. Carry a concrete case across chapters and use an optional next link to continue into
a related document. Leave supporting evidence available on demand.

Read retains the source order. Review uses the original queue, comments and decision controls.
Move live figures between their source positions and guided slots to preserve state and avoid
duplicate IDs. Bind answers to original source anchors.

## Consequences

Authors must check coverage against the whole document, including constraints outside the chosen
chapters. A source change invalidates the journey for review. Missing or unusable journeys fall
back to the section layout. The build summary makes this visible. Short documents may retain
the section layout deliberately.

[Authoring contract](../../../skills/render-view/references/journeys.md) · [Renderer](../../../skills/render-view/scripts/render_view.py)
