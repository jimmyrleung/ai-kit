# Quality Rubric, Gates, and Verification Protocol

Never mark a lesson ready because the browser opened or a script exited zero. Every gate has concrete
evidence, and automated checks complement — never replace — visual inspection of rendered PNGs.

## 1. Five production gates

| Gate | When | Artifact | Pass condition |
| --- | --- | --- | --- |
| **P1 Brief** | Before scripting | `$WORK/brief.md` + `$WORK/sources.json` | All 7 decisions filled with concrete case details, computed values verified, visual preset chosen |
| **P2 Script** | Before coding | `$WORK/script.md` | Every step has EN + PT-BR voice (≤ 30 words) and causal motion spec; read-aloud passes in both languages; all terms defined before use; kinds alternate |
| **P3 Early Look** | After first 2–3 screens | Early storyboard PNGs (Light + Dark) | Typography, palette, contrast, and SVG craft look finished before scaling to remaining screens |
| **P4 Full Review** | Complete lesson | Storyboards (EN/PT, Light/Dark, Desktop/Mobile, wrong practice) + motion sheets + `$WORK/test_lesson.mjs` + `$WORK/quality.md` | Experience checklist "yes" on every screen; zero capture problems; 3-role critique clean; every rubric dimension `≥ 4` |
| **P5 Delivery** | Before handing over | Final packed `index.html` + `$WORK/qa/audit.json` | `audit.mjs` passes (with `--require-visual` once `review.json` is recorded); packed file opened and walked offline |

When a gate fails, fix the upstream artifact (often `script.md`), not just a CSS patch.

## 2. Rubric (score 1–5 per dimension in `$WORK/quality.md`)

Every dimension MUST score **4 or higher** with a one-line evidence note before delivery.

| Dimension | 1 (Fail) | 3 (Acceptable draft) | 5 (Ship bar) |
| --- | --- | --- | --- |
| **Arc** | Disconnected topic list | Has mechanism, missing hook, proof, or closing | All 8 movements present in order on one running case |
| **Running case** | Changes example every screen | Mostly one case with drift | Same concrete case, names, and numbers throughout; practice intentionally swaps to a fresh case |
| **Screen focus** | Multiple competing ideas | Single idea, too dense | Idea clear in 3 seconds; one focus at a time |
| **Writing** | Generic, verbose, hype, or footnotes on stage | Clean but abstract | Concrete causal sentences in idiomatic EN and PT-BR; calm deeper block only when earned |
| **Visual calm** | Competing text zones, scattered sizes/colors | Mostly calm with minor echo | Strictly one voice per step, ≤ 4 size tiers, ≤ 5 text colors, ≤ 28 diagram labels |
| **Vocabulary** | Jargon used undefined | Defined in a wall | One term per step with visual before mechanism; stable naming |
| **Mechanism** | Static box diagram with play button | Unclear causality | One causal event per step, live state/counter, visible trail of past steps |
| **Real proof** | None or fabricated output | Unverified generic mock | Verified command, format, measurement, or primary source linked explicitly to the diagram |
| **Practice** | Missing or rote recall | Correct/wrong label only | Fresh case, plausible distractors, causal feedback naming the exact reasoning error; varied types |
| **Visual craft** | Misaligned, tiny, sparse, or flat SaaS boxes | Clean but plain or forced into generic node boxes | Domain-shaped tactile drafting-grid figures (ladders, timelines, fact cards, decision rows, or bespoke SVG silhouettes) with explicit plain-language labels and balanced Light/Dark themes |
| **Causal motion** | None or fade-in boxes only (max score 2) | Moves without real object/state link (3) | Named real object travels between named parts, changes state on arrival; story holds with voice covered |
| **Bilingual parity** | Missing translation, literal stiffness, or clipped PT labels | Translated with awkward layout | Idiomatic EN and PT-BR, zero clipping or overflow in either language, instant stateful toggle |
| **Mobile** | Tiny unreadable SVG or horizontal scroll | Readable only with awkward zooming | Clean recomposed `narrow` diagrams, ≥ 14 px effective labels, zero horizontal overflow |
| **Honesty** | Fake outputs posed as real; drifting numbers | Labeled with minor mismatch | Verified formats, visible Simulation badges, numbers derived from one model, stated simplifications |

## 3. Mechanical checks run by `capture.mjs` and `audit.mjs`

| Code | What it detects |
| --- | --- |
| `TEXT_OVERLAP` | Two `data-qa-text` regions overlap without a local `data-qa-allow-overlap` reason |
| `OUTSIDE_BOUNDARY` / `OUTSIDE_PAGE_WIDTH` | Text leaves `.lp-scene` or viewport width outside a `data-qa-scroll` container |
| `TEXT_CLIPPED` | Text exceeds an ancestor's clipping box or SVG `viewBox` |
| `TEXT_TOO_SMALL` | Rendered font size (including SVG screen transform) falls below `11 px` |
| `CONTROLS_BELOW_FOLD` | Primary `Continue` button falls below viewport fold on desktop (`≥ 1000×700`) |
| `TITLE_TOO_LONG` / `CAPTION_TOO_LONG` | Header title > 12 words or step voice > 30 words |
| `TEXT_COMPETES` | Visible scene prose (`sc-say`/`sc-sub`/`sc-read`/`sc-feedback`) and visible `.lp-voice` appear together |
| `TEXT_REPEATS` / `TITLE_REPEATS_VOICE` | Diagram label or header title echoes ≥ 80% of the step voice's content words |
| `TOO_MANY_LABELS` | More than 28 unique word-bearing SVG `<text>` labels visible at once |
| `TYPE_SIZES` / `TEXT_COLORS` / `FONT_FAMILIES` | > 4 size tiers, > 5 text colors, or > 2 non-mono font families painted in scene |
| `TEXT_WALL` | Scene painted words exceed budget (`120`, `practice` `140`, `summary` `80`; mocks exempt) |
| `SCENE_SPARSE` | Final step fills less than 45% of stage area (30% for mocks) |
| `PAGE_HORIZONTAL_OVERFLOW` | Document scrolls horizontally |
| `FOCAL_CROPPED` | `data-qa-focal` element clipped by scene or camera |
| `UNCONTROLLED_ANIMATION` | Running CSS or Web Animation outside deterministic `seek()` |

`audit.mjs` additionally proves:
- File & dependency SHA-256 provenance matching the captured manifest
- Zero runtime console/page errors and zero external network requests
- Out-of-order `seek()` determinism (identical DOM and < 0.2% pixel diff) across every slide and step
- Single-step `nextStep()` stops accurately at step end; `prefers-reduced-motion` steps cleanly once
- `play()` stops at slide end without jumping slides
- Typing/pressing `ArrowRight` inside an input/select never triggers slide navigation
- Bilingual parity (`en-US` vs `pt-BR` titles/captions differ and switching `EN ↔ PT` preserves exact state)
- Theme switching (`light` ↔ `dark` ↔ `system`) preserves exact state and updates computed background cleanly

## 4. Visual inspection protocol

1. **Storyboards first:** generate and open every PNG from `storyboard.mjs` across:
   - Desktop Light (`1440x900`, `en-US`)
   - Desktop Dark (`1440x900`, `pt-BR`) — checks both the second theme and the longer language
   - Mobile (`390x844`, `en-US` and `pt-BR`) unless desktop-only
   - Practice error scenarios (`--scenario wrong`)
2. **Experience checklist per screen:**
   - Clear idea in 3 seconds?
   - One obvious visual focus?
   - Strictly one voice per step (cover voice → visual doesn't echo; cover visual → voice doesn't echo labels)?
   - Zero undefined terms?
   - Stage well-filled with zero awkward voids?
   - Next action obvious?
   - Looks crafted enough in both Light and Dark themes that someone wants to click Continue?
3. **Motion contact sheets:** inspect every `duration > 0` step at `--stride 3` (~10 fps, deduplicated static
   frames) and open full-size frames around any overlap, edge crossing, or label jump.
4. **Record real findings in `$WORK/qa/motion/review.json`:** mark each group `status: "pass"` (or `"fail"`),
   write concrete `notes`, and list its matching contact-sheet filenames from `sheets.json` in `sheets: [...]`
   (matching the capture `artifactHash`), then run `audit.mjs --capture $WORK/qa/motion/manifest.json --require-visual`.
   Never bulk-stamp "OK" without inspecting PNGs.

## 5. Three-role self-critique

After each full storyboard cycle, review the lesson three times and log concrete fixes in `$WORK/quality.md`:
1. **Beginner learner:** "Do I know where to look? Do I understand every word? Do I want to click Continue?"
2. **Domain expert:** "Is anything factually wrong, oversimplified without warning, or unfaithful in the mock?"
3. **Art director:** "Does this feel like a finished tactile tool in both Light and Dark themes? Are there
   voids, clipped PT-BR labels, tiny mobile text, or competing focal points?"

## 6. Lesson-specific functional test (`$WORK/test_lesson.mjs`)

Write a focused Node + Playwright script importing `launch` and `openLesson` from `$SKILL/scripts/lib.mjs`
that verifies:
- Computed model outputs at known inputs/steps
- Every practice choice triggers its distinct causal feedback and unlocks `Continue`
- Clicking `Continue` mid-animation finishes the current step; `Back` on step 0 returns to the previous slide's
  endpoint; `↺` replays the current step; Sources drawer opens and closes on `Escape`
- Toggling `EN ↔ PT` and `Light ↔ Dark` keeps slide, step, and selected inputs intact
