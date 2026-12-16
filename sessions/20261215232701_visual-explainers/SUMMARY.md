# Visual explanations that stay readable when paused

On 15 December 2026 we updated [render-view](../../skills/render-view/SKILL.md) and prepared
independent rollout plans for three HTML wikis. Each wiki has a README, requirements, tasks and
QA plan in its own `specs/evolve-visual-explainer/` folder. Implementation belongs to separate
sessions in those repositories.

## Decisions

- [Lead with the visual and keep every step readable](decisions/visual-first-playback.md).
  Readers can inspect a consequence, check the original passage or review open items at their own pace.
- [Preserve the end-to-end Flow grid](decisions/preserve-flow-grids.md).
  Readers use one continuous view to trace repeated calls and handoffs across systems.

## What changed

- Updated `README.md`, `INVENTORY.md`, the skill instructions, exhibit references, Python renderer
  and browser assets. Added Explore, Read and Review modes, interactive comparisons, graph inspection,
  scenarios, charts, screen previews and numbered playback.
- Updated the [synthetic fixture](../../specs/render-view-redesign/fixture/README.md), its examples
  and regression tests. Six tests passed. The older local demo was stale. After refreshing the
  fixture exhibits and rebuilding, the freshness check passed for five documents and 25 exhibits.
- Checked the structure and links of all twelve wiki planning files. The wiki builds and browser
  acceptance tests remain with the individual implementation sessions.

## Lessons

A changing caption made readers replay the demo to recover earlier details. Keep the explanation
in place and move the highlight. Existing row and evidence actions must remain distinct from seeking.
The two Flow renderers handle skipped shared steps differently. Use local examples to preserve each
behavior. The third wiki needs a clear distinction between step numbers and source numbers.

The existing skill covers this workflow. No additional skill is proposed. See the
[memory draft](long_term_memory.md) and [continuation notes](LOGS.md).
