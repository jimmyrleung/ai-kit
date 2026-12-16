# Preserve the end-to-end Flow grid

**Status** · Accepted rollout constraint for the two Flow wikis on 2026-12-15.

## Context

A reader uses the continuous grid to find every system touched by a process. Grouping calls
by service or showing one event at a time would hide the order and repeated contacts.

## Decision

Keep the existing path tabs, named lanes, arrows, call labels, notes and evidence links on one
page. Add number markers to the existing graphics and reuse the rows as the permanent transcript.
Keep navigation to evidence separate from selecting a step. Playback and comparison are optional.

## Consequences

Each renderer needs its own regression baseline. One shows skipped steps for context and the
other omits them. Only reachable steps play. Compare the same paths before and after changes.
A reader must be able to trace the full route without playback or opening each step.
