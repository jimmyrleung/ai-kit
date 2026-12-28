# Gotchas: Skill Authoring, Registration, and Local HTML Verification

## 1. Keep skill examples strictly fictional

- Examples drift toward the real project a skill was tested on. Before committing a new or edited skill, grep for client repository names, ticket IDs, real local paths, and real commit hashes.

## 2. Registering, renaming, or retiring a skill touches 4 places

Whenever a directory under `skills/` is added, renamed, or archived:
1. Update the row and live count (`contains N skills`) in `INVENTORY.md`.
2. Update all three live counts (`N tracked skills`, `N live skills`, and archive line) plus the capability list in `README.md`.
3. Run `uv run --no-project python scripts/check_portability.py`.
4. Run `uv run --no-project python sync-skills.py --dry-run`, apply `sync-skills.py`, and verify with `sync-skills.py --check`. *(CI does not check local host links.)*

## 3. Test skill handoffs with real writer output

- When one skill parses an artifact another skill writes (decision rounds, tours, task sets), test the parser against an actual output produced by the writing skill — not only hand-crafted fixtures.

## 4. Checking local generated HTML pages in a browser

- Browser extensions refuse `file://` URLs. Serve the folder on loopback (`http://127.0.0.1:<port>`) and stop the server when done; copy private specs to a scratch directory first.
- Resizing a browser window may not shrink the viewport. Verify narrow phone/tablet layouts inside a fixed-width same-origin iframe (`390px`) or Playwright viewport and compare `scrollWidth` to `clientWidth`.
- Always set `markerUnits="userSpaceOnUse"` on SVG `<marker>` arrowheads so thicker active strokes do not blow up arrowhead sizes.
- On bilingual HTML pages (`en-US` + `pt-BR` side by side in DOM), read visible text with `innerText` rather than `textContent` (which concatenates both hidden and visible languages).
- Avoid calling `navigator.clipboard.readText()` from automated browser checks (it can hang); stub `writeText` to test copy logic.
