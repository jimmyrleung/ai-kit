# Causal Motion and Deterministic Runtime

## 1. Motion that proves the mechanism

Cover the step's voice line with your hand. On a mechanism screen, the animation alone must still show what
happened.

For every mechanism step, specify four things in `script.md` before writing code:
- **Real object:** named item carrying real case data (`POST /orders`, `#42`, `202 Accepted`, `$10.00`).
- **From → to:** named source and destination components connected by a visible directed edge.
- **Causal state change:** what changes *at the instant of arrival* (counter increments, queue fills `0 → 1`,
  database records `1 row`, status flips `pending → accepted`).
- **Active component:** only the acting component glows (`glow: 1`); resting parts remain neutral.

Forbidden as the sole animation of a mechanism step:
- Fade-in of generic boxes
- Decorative pulsing without a triggering event
- Edges appearing instantaneously without a travelling payload or causal progression
- Two competing large motions at once (unless conservation or simultaneity is the concept being taught)

Calm fade-and-rise (`LessonMotion.enter` + `stagger`) is for introducing the cast once on step 0 or bringing
in summary cards. After step 0, steps advance by causal transfer.

## 2. Deterministic pure-render contract

`slide.render({ state, slide, step, time, progress, motion, lang, t })` is a pure function of its arguments:

- Same `{ slide, step, time, inputs, lang, theme }` MUST produce the identical DOM and visual frame, even
  after jumping out of order (`audit.mjs` verifies this pixel-by-pixel).
- Forbidden inside `render`: `Date.now()`, `performance.now()`, `Math.random()` without `motion.seeded`,
  `setTimeout`/`setInterval`, CSS `transition` or CSS `@keyframes` on stage elements, or accumulated state
  (`x += dx`).
- Earlier steps appear complete (`state.step > k ? 1 : ...`); later steps are absent.
- Every step ends cleanly at rest (`time === step.duration`). Nothing loops forever on stage.
- Under `prefers-reduced-motion: reduce`, stepping jumps directly to `time = step.duration` without skipping
  steps or hiding state.

## 3. Pacing and easing reference

| Motion role | Helper | Typical duration |
| --- | --- | --- |
| Cast entrance (step 0) | `M.enter(t, start, 0.5, 14)` + `M.stagger` (`0.08–0.15s` gap) | `0.45–0.80 s` |
| Attention highlight | `M.segment(t, a, b, M.easeOutCubic)` | `0.20–0.35 s` |
| Payload travel along edge | `M.segment(t, a, b, M.linear)` into `K.packet` (which eases in-out) | `0.85–1.40 s` |
| Arrival emphasis | `M.pulse(t, arrival, 0.5)` or `M.spring(u)` (≤ 4% overshoot) | `0.35–0.55 s` |
| Terminal typing | `M.typed(text, t, start, 30)` | `~28–34 chars/s` |
| Camera pan/zoom (≥ 8 parts) | `M.camera(boxA, boxB, M.easeInOutCubic(u))` | `0.70–1.20 s` |

Reserve linear curves for constant-rate physical or throughput comparisons; use `easeInOutCubic` for entity
travel; never apply spring overshoot to bounded quantities like percentages or non-negative balances.

## 4. Bundled runtime files

Load scripts in order (classic scripts work offline over `file://` and inline cleanly via `pack.mjs`):

```html
<link rel="stylesheet" href="assets/fonts.css">
<link rel="stylesheet" href="templates/player.css">
<script src="templates/motion.js"></script>
<script src="templates/kit.js"></script>
<script src="templates/player.js"></script>
```

### `LessonMotion` (`templates/motion.js`)

| Helper | Purpose |
| --- | --- |
| `clamp(v, a=0, b=1)`, `lerp(a, b, p)` | Clamping and linear interpolation |
| `segment(t, start, end, easing=linear)` | Local 0→1 progress for time window `[start, end]` |
| `linear`, `easeOutCubic`, `easeInOutCubic`, `easeOutQuint`, `easeInOutQuart`, `spring` | Deterministic easing curves |
| `enter(t, start, len=0.5, rise=14)` | Returns `{ opacity, y, p, style }` for calm fade + vertical settle |
| `stagger(t, i, start, gap=0.09, len=0.45)` | Staggered progress for item `i` |
| `pulse(t, at, len=0.55)` | Smooth `0 → 1 → 0` arrival bump |
| `quad(a, b, bend, p)`, `quadLength(a, b, bend)` | Quadratic Bézier point, tangent angle, control point, and length (positive `bend` arches downward when `b.x > a.x` and upward on right-to-left return edges where `b.x < a.x`) |
| `cubic(a, b, c, d, p)` | Cubic Bézier interpolation |
| `camera(boxA, boxB, p)` | Interpolated SVG `viewBox` string |
| `typed(text, t, start, cps=30)` | Deterministic typing slice |
| `seeded(seed, index)` | Deterministic `[0, 1)` pseudo-random number |
| `escape(str)`, `formatNumber(val, { lang, digits })` | Safe HTML escaping and locale-aware numbers |

### `LessonKit` (`templates/kit.js`)

All kit builders accept resolved strings (pass through `t(en, pt)` inside `render` or pass `{ en, pt }` to
`LessonKit.quiz`):

| Builder | Purpose |
| --- | --- |
| `diagram(body, { w, h, view, camera, scroll, defs, narrow })` | Responsive full-stage SVG with optional `narrow: { body, w, h }` mobile layout and optional camera |
| `split({ kicker, say, sub, read, visual })` | Two-column `explain` screen (`data-voice="scene"`): copy left, visual right |
| `hero({ big, say, sub, badge })` | Centered bold metric or turning-point statement (`data-voice="scene"`) |
| `terminal(state, time, script, { title, prompt, badge })` | Dark syntax terminal mock with deterministic typing, step highlights (`hl`, `keep`), and `Simulation` badge |
| `codeCutaway({ title, meta, badge, lines, highlight, pins, compact })` | Line-numbered dark syntax code block with highlighted lines and causal callout pins; pass `compact: true` for 13–18 line manifests |
| `app({ title, body, badge, note })` | Clean product/interface mock card (`.app-hero`, `.app-row`, `.app-btn`, `.app-toast`) |
| `quiz({ id, kicker, title, question, hint, options, correct, feedback, sources })` | Bilingual practice slide generator: blocks Continue until answered, reveals causal feedback per option, defines `right` and `wrong` auditCases automatically |
| `cards(items, time)` | 2–4 summary cards entering cleanly in sequence |
| `node({ x, y, w, h, title, sub, value, shape, icon, role, glow, enter, qa })` | Named SVG component (`shape`: `module` \| `cylinder` \| `shield` \| `capsule` \| `stack`; `role`: `blue` \| `amber` \| `red` \| `green` \| `plum` \| `accent`; keep resting nodes `glow <= 0.35` so only the acting component adopts role-ink text) |
| `edge({ from, to, p, bend, flow, role, dashed, label })` | Directed curved or straight SVG path that draws on with arrowhead and optional flow dashes |
| `packet({ from, to, bend, p, label, role, w })` / `sendPacket(link, opts)` | Real labelled travelling payload pill with departure pop, easing, fading trail, and arrival pulse; `sendPacket` clamps endpoint padding on short edges so direction never inverts |
| `queue({ x, y, slots, filled, slotW, slotH, gap, role, label, items })` | Dashed buffer slots that spring-fill causally as work arrives |
| `slab({ x, y, w, h, text, sub, role, dashed, enter, qa, mono })` | Prominent plain-language consequence, rule, or counter bar inside the diagram (`token + role = access`, `Pod 2 fails: 3 of 3`, `no password in any of them`) — prefer this over tiny telemetry chips when explaining causality |
| `factCard({ x, y, w, title, rows, role, time, keyW, rowH, gap, monoKeys })` | Structured key-value anatomy card (`[key, value]` rows) for `explain` / vocabulary screens |
| `bar({ x, y, w, h, fillRatio, label, rightLabel, role, rightRole, dashed })` | Labeled proportional bar for timelines, latency, and timing-budget labs (`probe allows: 10 × 6 = 60 s`) |
| `checkMark({ x, y, ok, r, scale })` | Crisp green check / red cross vector status icon for probe timelines and threshold sequences |
| `stateHud(entries)` | Optional compact telemetry strip (`[{ key, value, role, changed }]`) when small numeric counters add clarity |

### `LessonPlayer` (`templates/player.js`)

```js
window.lesson = LessonPlayer.create({
  root: '#lesson',
  title: { en: 'Async Queues in Practice', pt: 'Filas Assíncronas na Prática' },
  defaultLang: 'en-US',
  defaultTheme: 'system',
  preset: 'paper',
  sources: [
    { id: 'rfc9110', title: { en: 'RFC 9110 — 202 Accepted', pt: 'RFC 9110 — 202 Accepted' }, url: 'https://...', note: { en: 'HTTP status semantics', pt: 'Semântica do status HTTP' } }
  ],
  slides: [
    {
      id: 'mechanism',
      kind: 'diagram',
      kicker: { en: 'Mechanism', pt: 'Mecanismo' },
      title: { en: 'How an order moves without blocking', pt: 'Como um pedido anda sem travar' },
      sources: ['rfc9110'],
      steps: [
        { id: 'arrive', duration: 1.5, label: { en: '...', pt: '...' } }
      ],
      render({ state, time, motion, lang, t }) {
        return { html: LessonKit.diagram('...', { w: 960, h: 400 }) };
      }
    }
  ]
});
```

Required tool API exposed on `window.lesson`:
- `ready`, `error`, `readyPromise`
- `getManifest()` — returns full bilingual metadata, slides, steps, inputs, and auditCases
- `seek({ slide, step, time, inputs, lang, theme })` — deterministic state + language + theme seek
- `getState()` — serializable copy `{ slide, step, time, inputs, lang, theme }`
- `updateInputs(patch)`, `setLanguage(lang)`, `setTheme(theme)`
- `proceed()`, `back()`, `replay()`, `nextStep({ animate })`, `previousStep()`, `reset()`, `play()`, `pause()`, `playing`

## 5. Instrumentation attributes for automated QA

- `data-qa-text="name"` — essential label or text block checked for clipping, min font size, and overlap
- `data-qa-boundary="scene"` — set automatically on `.lp-scene`
- `data-qa-focal="name"` — object that must stay inside camera/scene bounds
- `data-qa-camera="reason"` — set automatically when `diagram(..., { camera: true })` is used
- `data-qa-scroll="reason"` — intentionally scrollable container
- `data-qa-allow-overlap="reason"` — local exception only (for example, moving packet crossing an edge); never
  annotate an entire scene to silence checks
- `data-qa-mock` — marks custom evidence mocks exempt from scene word-count and color budgets
