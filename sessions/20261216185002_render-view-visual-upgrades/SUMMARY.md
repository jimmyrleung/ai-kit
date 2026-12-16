# Session Summary — `render-view` Visual & Interactive Exhibit Upgrades

Date: 2026-12-16

## Decisions made

- **Target `render-view` only; keep `html-wiki` unchanged:** `html-wiki` flow-with-steps pages are already clean and readable, so all upgrades landed in `C:/ai-kit/skills/render-view`.
- **Engineering-notebook look + purposeful motion:** Adopted calm `light-dark()` semantic zone tints (from *Anatomia do Harness*) plus packet travel along SVG paths, scenario/flag switching, and synced code highlighting (from *Clean Architecture Claude Fable*), skipping dark neon particle effects.
- **Full-width diagrams and code snippets:** Removed narrow sidebars beside diagrams. Placed the Live State HUD horizontally below diagrams and mounted linked code/diffs full-width underneath; exempted wide visual/code journeys from the `47rem` essay cap in `explore.css`.
- **Focused exhibit extensions (`MANIFEST_VERSION = 6`):**
  - Added `topology` (2D zoned flow with auto-routed wires, scenario tabs, optional mitigation toggle, `getPointAtLength` packet motion, `0.5× / 1× / 2×` speed control, horizontal Live State HUD, clickable node inspector, permanent step rail, and live synced `codeExhibit`).
  - Added optional `simulator` to `states` (first-match-wins rules with complete input-combination validation driving the SVG state diagram + Outcome/Rule cards).
  - Added `initial` + live full-width `.dg-exhibit-host` + corner indicator dot to `graph`.
  - Added inline `pins` + `data-line` attributes to `diff` (and `data-line` to `code`).
  - Added playback speed controls (`0.5× / 1× / 2×`), packet animation, and optional horizontal Live State HUD to `sequence`.
- **DOM-first text for i18n and safety:** Rendered all user-visible labels, steps, state values, pins, and simulator rules as real HTML DOM nodes rather than JSON blobs so `Language` and `language.js` translate them in place and XSS escaping stays structural.

## Learnings, surprises & inefficiencies

- `article.guided:has(.journey .ex-experiment)` previously narrowed the entire Explore column to `47rem`, squeezing wide diagrams and code blocks whenever a journey mixed experiments with diagrams/code.
- SVG `<marker>` defaults to `markerUnits="strokeWidth"`, causing oversized arrowheads on thick active wires (`stroke-width: 3.1`); switching to `markerUnits="userSpaceOnUse"` fixed arrowhead scaling across all diagram types.
- Headless Chrome screenshot inspection caught three real visual defects (`markerUnits`, mobile `Expand` button wrapping + `.seg` scenario tabs, and `states` initial dot overlapping an arrow when `initial` was not in column 0) that unit tests and DOM telemetry missed.
- On this Windows host, `python` / `py` are not on `PATH`; Python 3.12 runs from `C:/Users/jimmy/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe`.

## Dead ends

- Initially built two `html-wiki` pilots (`pilot-a-sales-order-submission.html`, `pilot-b-charge-provider-routing.html`) before clarifying the improvement target was `render-view`.
- Pilot A v1 put a vertical Live State sidebar next to the topology SVG, squeezing both the diagram and code snippets; replaced with full-width stacked layout in Pilot A v2 and the final renderer.

## Open tasks / next step

1. Use the upgraded live view (`C:/Users/jimmy/mktool_kb/specs/292851/.views/view.html`) and newly generated `render-view` pages on real specs to gather practical feedback.
2. Review and commit the 10 unstaged files in `C:/ai-kit`.
3. Decide whether to delete the temporary gitignored pilot files (`specs/292851/.views/pilot-render-view.html` and `html-wiki/pilots/`).
4. Later: stress-test dense 5+ zone topologies and long `pt-BR` labels on real bilingual specs.

## References

- `https://neyltonbenjamim.com.br/estudos/clean-architecture-claude-fable.html`
- `https://neyltonbenjamim.com.br/estudos/Anatomia%20do%20Harness.html`
- Live spec: `C:/Users/jimmy/mktool_kb/specs/292851/techspec.md` → `C:/Users/jimmy/mktool_kb/specs/292851/.views/view.html`
- Prior session: `sessions/20261216121351_render-view-guided-reviews/SUMMARY.md`

## Files touched

`C:/ai-kit` (10 unstaged modified files, `+1737 / -137`):
- `skills/render-view/SKILL.md`
- `skills/render-view/references/exhibits.md`
- `skills/render-view/references/journeys.md`
- `skills/render-view/scripts/render_view.py`
- `skills/render-view/assets/explore.js`
- `skills/render-view/assets/explore.css`
- `skills/render-view/assets/view.css`
- `skills/render-view/assets/language.js`
- `skills/render-view/assets/pt-BR.json`
- `specs/render-view-redesign/fixture/test_render_view.py`

`C:/Users/jimmy/mktool_kb` (gitignored `.views/` build output only; zero tracked files modified):
- `specs/292851/.views/exhibits/` (`save-topology.json`, `card-modes.json`, `component-graph.json`, `square-code.json`, `save-diff.json`, `checkout-journey.json`)
- `specs/292851/.views/view.html`

## Verification

- `test_render_view.py`: 21/21 passing.
- `render_view.py build` + `check` on `specs/292851`: `10 fresh` exhibits, `1/16 guided documents`, `Fresh: the view matches its sources.`
- Headless offline Chrome (`file://`) on `specs/292851/.views/view.html`: verified desktop Light/Dark and 390px mobile screenshots, Explore/Read/Review round-trips, scenario/toggle switching, packet animation, synced diff highlighting + pins, state simulator, and graph code swapping (`0` console errors, `0` page errors, `0` external requests).
