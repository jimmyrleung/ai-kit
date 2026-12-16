# Long-Term Memory Drafts (for Owner Review)

Candidate durable facts for `AGENTS.md` or skill rules — review before promoting:

1. **`render-view` layout invariant (full-width diagrams & code):** Never place narrow sidebars beside diagrams or code blocks in `render-view`. Put live state panels horizontally underneath the diagram and mount synced/linked code and diff exhibits full-width below the diagram/step rail. Keep wide visual/code journeys at `--wide` (never shrunk to essay width).
2. **`render-view` DOM-first text invariant:** Every user-visible string in an exhibit (labels, step details, state HUD keys/values, synced code pins, simulator rules) must render as real HTML DOM nodes — never buried only inside `<script type="application/json">` — so `Language` and `language.js` translate them automatically and XSS escaping stays structural.
3. **SVG markers with variable stroke width:** Always set `markerUnits="userSpaceOnUse"` on SVG `<marker>` arrowheads so active thicker paths (`stroke-width: 3+`) do not blow up arrowhead sizes.
4. **Windows Python runtime path:** On this host, `python` / `py` may trigger the Windows Store alias; Python 3.12 is available at `C:/Users/jimmy/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe`.
