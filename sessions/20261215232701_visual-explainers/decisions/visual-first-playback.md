# Lead with the visual and keep every step readable

**Status** · Accepted for render-view on 2026-12-15.

## Context

Readers wanted less repeated text and more direct exploration. In the first demo, the caption
changed before the reader had finished connecting the explanation to the diagram.

## Decision

Use Explore to show the most useful representation, Read to reach the complete source and Review
to find items that need attention. Keep qualifications and uncovered facts visible. Number each
event on the diagram and in a persistent explanation below it. Either number selects and pauses
at the event. Playback changes emphasis while all explanations stay available.

## Consequences

Readers can inspect any step without replaying the sequence. Long sequences take more space.
Use concise labels, a single list and a focused view. Verify both step controls, paused reading,
reduced motion and access to the source. See the [fixture](../../../specs/render-view-redesign/fixture/README.md).
