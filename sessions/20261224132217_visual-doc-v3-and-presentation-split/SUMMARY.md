# Visual docs v3 balance and presentation split

On 24 December 2026 we diagnosed why the first version of [create-visual-doc](../../skills/create-visual-doc/SKILL.md)
produced pages that felt "more beautiful than useful" with oversized text and diagrams, tested two rounds of
clean-room pilots (v2 and v3) across two distinct documents, updated `create-visual-doc` to v3, split live
presentations into [create-visual-presentation](../../skills/create-visual-presentation/SKILL.md), left
[render-view](../../skills/render-view/SKILL.md) untouched, and synchronized all 22 live skills across local hosts.

This continues from [20261224120637_create-visual-doc-skill](../20261224120637_create-visual-doc-skill/SUMMARY.md).

## Decisions made

- [Split visual documents and live presentations](decisions/split-visual-doc-and-visual-presentation.md). Solo
  reading/working docs and live screen-share talks have conflicting typography, density, and pacing rules. Keeping
  `render-view` standardized preserves review muscle memory and deterministic staleness checks.
- [Calm text, expressive diagrams, Day-14 utility (v3)](decisions/calm-text-expressive-diagrams-v3.md). Replaced
  `vw`-scaled root typography, the `<100` words/screen limit, the companion-panel ban, and closed-accordion defaults
  with fixed `15–17px` body scale, structured scannability, elevated bespoke SVGs with persistent step lists, default
  inline term tooltips + searchable glossary, and a Day-14 lookup check.
- Applied [sync-skills.py](../../sync-skills.py) via the `uv`-managed Python 3.12 runtime so Claude Code, Codex CLI,
  Cursor CLI, and Antigravity all resolve the 22 live skills immediately after host reload.

## Learnings and surprises

- **Clean-room subagent A/B piloting validated rules fast:** Two independent subagents per round (disregarding the
  old skill and prior pilots) exposed real trade-offs before editing live skills. Round v2 fixed usefulness and calm
  scale (`16px`), but flattened custom SVGs into plain cards and made both documents converge on a similar layout.
  Round v3 restored bespoke 2.5D/tactile SVG craft, distinct silhouettes, curved paths, and smooth travelling packets
  while keeping every v2 ergonomics and Day-14 lookup win.
- **Visual screenshot inspection catches bugs scripts miss:** Inspecting rendered 1920×1080 and 1366×768 Light/Dark
  screenshots caught dynamic `<input placeholder>` language drift, tight `pt-BR` SVG label margins, and `100vh`
  splash spacing. `check-languages.js` and `languages-and-themes.md` now cover `data-placeholder-en`/`data-placeholder-pt`.
- **Windows Python PATH quirk:** Default `python`/`py` resolves to the Microsoft Store alias in this environment;
  `~/AppData/Roaming/uv/python/cpython-3.12-windows-x86_64-none/python.exe` (or `uv run --no-project python`) runs
  `sync-skills.py` and the portability validator cleanly.

## Dead ends — what did NOT work

- **v1 reading-doc rules:** `vw`-scaled root fonts ("grow with the window"), `<100` words/screen cap, banning coupled
  companion panels, and collapsing steps into nested `<details>` consistently produced oversized, spectacle-first
  guides even across very different visual styles.
- **v2 overly concrete UI guidance:** Listing specific card/panel components made independent pilots visually neat
  but flat-boxy and structurally similar.

## Open tasks and next step

1. Review unstaged changes in `ai-kit` and commit cleanly (**keep `specs/tweak-create-visual-docs/` out of commits**,
   as its local prompt contains private paths and `ai-kit` is public).
2. Restart or start fresh sessions in Claude Code, Cursor, Codex, and Antigravity so each reloads the 22-skill catalog.
3. Test `create-visual-presentation` on a real live talk or demo and verify trigger routing across `create-visual-doc`,
   `create-visual-presentation`, and `render-view`.
4. Continue the full internal landing zone guide build on the work machine using the updated `create-visual-doc` v3 rules.

## References

- Benchmarks studied: [Anatomia do Harness](https://neyltonbenjamim.com.br/estudos/Anatomia%20do%20Harness.html),
  [Clean Architecture](https://neyltonbenjamim.com.br/estudos/clean-architecture-claude-fable.html)
- Prior session: [20261224120637_create-visual-doc-skill](../20261224120637_create-visual-doc-skill/SUMMARY.md)
- Clean-room v2 and v3 HTML pilots were stored outside `ai-kit` alongside the original pilot outputs for side-by-side
  comparison.

## Files touched (unstaged in `ai-kit`, no commits made)

- **Modified (`git diff --stat HEAD`: 3 files, +20/-6):** `INVENTORY.md`, `README.md`, `skills/render-view/SKILL.md`
- **Updated (`skills/create-visual-doc/`):** `SKILL.md`, `references/forms.md`, `references/fresh-reader.md`,
  `references/languages-and-themes.md`, `references/TEMPLATE.md`, `scripts/reading-load.js`, `scripts/check-languages.js`
- **New (`skills/create-visual-presentation/`):** `SKILL.md`, `references/formats.md`,
  `references/languages-and-themes.md`, `references/audience-check.md`, `references/TEMPLATE.md`,
  `scripts/stage-check.js`, `scripts/check-languages.js`
- **Host links outside repo:** Created 4 NTFS junctions in `~/.claude/skills/` and `~/.agents/skills/` for
  `create-visual-doc` and `create-visual-presentation` (`sync-skills.py --check`: 22 canonical skills, 44 links OK;
  `~/.gemini/config/skills.json` already serves `~/…/ai-kit/skills`).
- **Pre-existing uncommitted files left untouched:** `sessions/20261224120637_create-visual-doc-skill/*` and local
  `specs/tweak-create-visual-docs/*`.

## Verification

- Official Python 3.12 portability check (`.github/workflows/portability.yml` logic): **passed** (22 live skills,
  frontmatter, `INVENTORY.md`/`README.md` counts, all local Markdown links).
- `sync-skills.py --check`, `py_compile`, `node --check` on all 4 JS scripts, PowerShell adapter parser check, and
  public-repo leak scan: **all passed**.
