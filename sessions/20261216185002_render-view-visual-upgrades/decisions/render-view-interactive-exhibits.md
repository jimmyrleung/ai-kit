# ADR: Interactive Visual Exhibits & Full-Width Code Sync in `render-view`

Date: 2026-12-16
Status: Accepted (local trial; unstaged in `C:/ai-kit`)

## Context

`render-view` already delivered clean offline Read/Explore/Review views and verified code/diff exhibits, but Explore chapters felt less visual and interactive than reference engineering explainers (*Anatomia do Harness* and *Clean Architecture Claude Fable*). At the same time, `html-wiki`'s flow-with-steps pages were already clean and did not need changes.

## Decision

1. **Scope:** Upgrade `C:/ai-kit/skills/render-view` only; keep `mktool_kb/tools/html-wiki` unchanged.
2. **New & extended exhibits (`MANIFEST_VERSION = 6`):**
   - Add `topology` for 2D zoned flows with auto-routed wires, scenario tabs, optional mitigation toggle (`offSteps`), animated packet travel (`getPointAtLength`), speed controls (`0.5× / 1× / 2×`), horizontal Live State HUD, clickable node inspector, permanent step rail, and live synced `codeExhibit`.
   - Extend `states` with an optional declarative `simulator` (`inputs` + ordered first-match-wins `rules` validated for complete input-space coverage) that drives the SVG state diagram and Outcome/Rule cards.
   - Extend `graph` with optional `initial` selection and full-width inline `.dg-exhibit-host` swapping when clicking nodes linked via `exhibit`.
   - Extend `diff` with inline `pins` and `data-line` attributes; extend `sequence` with packet animation, speed controls, and optional horizontal state HUD.
3. **Single-source live DOM hosting:** Unslotted `code`/`diff` exhibits linked from `topology.codeExhibit` or `graph` nodes move into full-width Explore hosts without cloning DOM nodes, and return cleanly to their original Read anchors on mode change or print.
4. **Sizing:** Keep diagrams and code/diff snippets full-width (`--wide`) rather than squeezing them beside sidebars.

## Consequences

- Existing exhibit JSON files remain 100% backward-compatible (all 18 prior tests pass unmodified, plus 3 new test suites).
- Real git/file hash freshness checking continues to govern synced code and diff exhibits with zero duplication.
- Old cached `view.html` pages report format drift (`MANIFEST_VERSION` 5 → 6) on `check` so they rebuild into the upgraded UI.
