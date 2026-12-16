## 2026-12-16 — Visual & interactive exhibit upgrades in render-view

**Summary:** Implemented full-width zoned `topology` flows (packet travel, scenarios/toggle, horizontal state HUD, synced real code/diffs), `states` interactive `simulator`, `graph` live full-width code/diff hosting, `diff` inline pins, and speed controls in `C:/ai-kit/skills/render-view`, verified with 21 unit tests and live headless Chrome on `specs/292851/.views/view.html`.

**Next:** Use `render-view` live on `specs/292851/.views/view.html` and upcoming real specs to collect UX feedback; review and commit the 10 unstaged files in `C:/ai-kit`; optionally remove temporary gitignored pilot files (`specs/292851/.views/pilot-render-view.html`, `html-wiki/pilots/`).

**Blockers:** None. All changes in `C:/ai-kit` are local and unstaged for manual review/commit.

**Didn't work:** Built two `html-wiki` pilots before confirming the target was `render-view`; Pilot A v1 squeezed the topology SVG beside a vertical state sidebar (fixed in Pilot A v2 and the final skill by stacking a full-width canvas, horizontal HUD, and full-width synced `.codeblock`).

**Artifacts:** [Summary](SUMMARY.md), [Decision](decisions/render-view-interactive-exhibits.md), [Long-term memory draft](long_term_memory.md), [render-view SKILL.md](../../skills/render-view/SKILL.md), [exhibits reference](../../skills/render-view/references/exhibits.md), [renderer](../../skills/render-view/scripts/render_view.py), [tests](../../specs/render-view-redesign/fixture/test_render_view.py), live view at `C:/Users/jimmy/mktool_kb/specs/292851/.views/view.html`.
