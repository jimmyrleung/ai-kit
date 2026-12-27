# Visual System, Themes, and Bilingual Craft

Every lesson uses a tactile editorial-and-blueprint aesthetic with first-class **Light**, **Dark**, and
**System (`Auto`)** themes, complete **English (`en-US`)** and **Brazilian Portuguese (`pt-BR`)** copy, and
zero external network requests.

## 1. Visual identity and three built-in surface presets

Choose one preset on `<html data-preset="...">` (and optionally tune `--accent` / `--accent-soft` /
`--accent-ink` in `<style>`) to fit the subject — never ask the learner for aesthetic preferences.

| Preset | Mood | Best subjects | Light ground / paper / ink | Dark ground / paper / ink |
| --- | --- | --- | --- | --- |
| `paper` (default) | Warm tactile paper, dotted drafting grid, `1.5px` ink border, crisp `4px 4px 0` offset stage shadow | System design, AI/agents, architecture, general science, finance, conceptual mechanisms | `#F3EEE4` / `#FBF8F1` / `#1B1A17` | `#161513` / `#1E1D1A` / `#EFEBE2` |
| `archival` | Crisp editorial manual, tight structural lines, vermilion accent (`#B3361A` / `#FF9072`) | Operations, workflows, history, compliance, troubleshooting, formal analysis | `#FCFCFA` / `#FFFFFF` / `#17191C` | `#15171A` / `#1C1F23` / `#E9E7E2` |
| `blueprint` | Clean engineering notebook, cobalt accent (`#1D5BD6` / `#8FB0FF`), subtle cool drafting grid | Protocols, networking, backend services, data pipelines, databases, tooling | `#F4F5F2` / `#FFFFFF` / `#16181D` | `#0F1216` / `#171B21` / `#E9ECEF` |

Optional subject accents you can override in `:root` (Light) and `[data-theme="dark"]` (Dark) when a domain
benefits from a distinct signature color:
- Teal (`#0B7A75` / `#3C9591`) for distributed systems and infrastructure
- Indigo (`#5746E0` / `#8174F4`) for AI, models, and algorithms
- Vermilion (`#D63F24` / `#DD5E47`) for product engineering and mechanics
- Forest (`#1A8046` / `#439767`) for finance and biology
- Deep Cobalt (`#1D5BD6` / `#8FB0FF`) for protocols and networking

## 2. Five semantic role triples (Light + Dark calibrated)

Use roles consistently across every screen so color carries stable meaning alongside shape and label:

| Role | Tokens (`-bg`, `-stroke`, `-ink`) | Primary meaning |
| --- | --- | --- |
| `blue` | `--role-blue-*` | Client, caller, entry point, guide, control plane |
| `amber` | `--role-amber-*` | Active focus right now, queued work, warning, timing/TTL |
| `red` | `--role-red-*` | Failure, guardrail, rejection, timeout, wrong practice feedback |
| `green` | `--role-green-*` | Worker, persistence, verification, success, right practice feedback |
| `plum` | `--role-plum-*` | External dependency, protocol boundary, protocol/schema layer |

Never use red/green solely as decorative category stripes, and never dim inactive nodes with low opacity that
ruins legibility — switch inactive elements to `--surface` / `--rule-strong` / `--ink-2` instead.

## 3. Typography and offline fonts

Bundle the three OFL font families in `assets/fonts/` (`assets/fonts.css`), which `pack.mjs` embeds inline as
base64 WOFF2 data URLs so offline rendering is identical on every machine:

- **Display (`--font-display`):** `Bricolage Grotesque` — titles, hero numbers, diagram component titles,
  card headings (tight display tracking `-0.025em`).
- **Body (`--font-text`):** `Hanken Grotesk` — voice line, `split` prose, quiz prompts, feedback, UI buttons.
- **Mono (`--font-mono`):** `IBM Plex Mono` — code wells, terminal mocks, live numeric counters, edge labels,
  kicker badges (`tabular-nums` for changing values).

Keep ergonomic scale: never scale root `html` `font-size` linearly with `vw`. Every essential rendered SVG
label must stay `≥ 11 px` (hard check in `capture.mjs`) and comfortably `≥ 14 px` on mobile via tight
viewBoxes or a recomposed `narrow` SVG.

## 4. Bespoke SVG craft over flat boxes

Every diagram sits inside the tactile drafting-grid stage (`.lp-scene`). Elevate visual clarity without
clutter:

- **Distinct silhouettes by role** via `LessonKit.node({ shape, icon })`:
  - `module`: framed technical block with top semantic accent bar (APIs, services, engines)
  - `cylinder`: 2.5D database/storage cylinder with elliptical top cap (databases, caches, logs)
  - `shield`: guard/policy/auth gate silhouette (firewalls, validators, guardrails)
  - `capsule`: rounded actor/state pill (clients, browsers, users, states)
  - `stack`: layered strata card (queues, partitions, multi-layer modules)
- **Crisp inline stroke icons:** use built-in icons (`client`, `api`, `queue`, `worker`, `db`, `shield`,
  `clock`, `doc`, `terminal`, `bolt`) or clean custom stroke paths so parts are recognizable before reading.
- **Physical mechanisms:** when teaching physical machinery, biology, or hardware, draw connected parts in
  plausible proportions (cutaways where internal state matters, linked kinematics driven by the same
  parameter) — never detached generic icons.
- **Curved paths and travelling packets:** connect facing sides cleanly with `LessonKit.edge` and carry real
  named payloads with `LessonKit.packet`.
- **Dark code wells:** `LessonKit.terminal` and `LessonKit.codeCutaway` use calibrated dark surfaces
  (`#1A1F29` in Light mode, `#10131A` in Dark mode) with high-contrast syntax tokens (`--code-kw`,
  `--code-str`, `--code-fn`, `--code-type`, `--code-bad-*`, `--code-good-*`) and a clear `Simulation` /
  `Simulação` badge.
- **Tight viewBoxes and mobile recomposition:** size `w × h` tightly around content so the final state fills
  at least ~45% of the stage (`SCENE_SPARSE` check). For wide horizontal diagrams, pass `narrow: { body, w, h }`
  computed from the exact same model state in a vertical 4:5–1:1 composition.

## 5. Theme and language switching architecture

Place the zero-flash initializer script first inside `<head>` before stylesheets:

```html
<script>
  try {
    const savedLang = localStorage.getItem('lesson-language');
    const savedTheme = localStorage.getItem('lesson-theme');
    if (savedLang === 'en-US' || savedLang === 'pt-BR') document.documentElement.lang = savedLang;
    if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
      document.documentElement.dataset.theme = savedTheme;
    }
  } catch {}
</script>
```

The slim top bar holds:
1. Lesson title (truncated cleanly on narrow screens)
2. Segmented slide progress bar
3. `EN | PT` language radio switch
4. `Auto | Light | Dark` (`Auto | Claro | Escuro`) theme radio switch
5. `Sources` (`Fontes`) drawer toggle

**State preservation:** Switching language or theme re-renders the active screen at the exact same
`{ slide, step, time, inputs }` with zero reload or progress loss.

## 6. Writing natural EN and PT-BR side by side

- Use the player's `t(en, pt)` helper (and `{ en, pt }` bilingual objects on slide metadata, controls, quiz
  items, and sources) so every label, title, voice line, feedback, badge, and SVG text updates cleanly.
- Write idiomatic Brazilian technical Portuguese — never stiff literal translation. Keep standard terms
  engineers use daily in Brazil (`deploy`, `worker`, `cache`, `token`, `pipeline`, `commit`, `endpoint`,
  `payload`) while translating explanatory prose naturally.
- Keep unchanged across both languages: CLI commands, code snippets, exact HTTP status/error strings, and
  proper tool/product names.
- **Size SVG geometry for Portuguese:** PT-BR labels often run 25–50% longer than EN ("Queue" → "Fila",
  "Database" → "Banco de dados"). Always capture and inspect BOTH `en-US` and `pt-BR` storyboards so zero
  translated SVG text clips or overlaps.
- **Numbers and units:** format locale-aware numbers with `LessonMotion.formatNumber(val, { lang })` when
  decimal or thousands separators matter (`1,000.5` vs `1.000,5`).
