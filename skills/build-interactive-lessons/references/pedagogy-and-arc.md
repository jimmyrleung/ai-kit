# Pedagogy, Arc, and Writing Craft

This reference defines what the learner sees, reads, and does on every screen. A factually accurate,
deterministic lesson still fails when the learner does not know where to look, which sentence to read, or
why a step matters.

## 1. Cognitive rules turned into mechanical checks

| Learning principle | Concrete rule in this skill |
| --- | --- |
| Working-memory limit | One idea per screen; one voice sentence per step; optional deeper block (`read`) in one calm region only |
| Coherence | No citation footnotes, version banners, decorative captions, or extra typographic accents on stage |
| Signaling | One active focus per step (amber/accent highlight); supporting parts stay calm and neutral |
| Segmenting | Learner controls pace: each click on `Continue` plays one causal step and stops at rest |
| Pre-training | Define every technical term on its own screen (with a visual pointing to it) before using it in a mechanism |
| Spatial contiguity | Short labels sit directly on or next to diagram parts; the single voice line sits right under the stage |
| Anti-redundancy | One voice per step; header is a short label, never a sentence; diagram labels name parts without echoing the voice |
| Worked example before practice | Show the mechanism end-to-end on a concrete case before asking the learner to predict or diagnose |
| Retrieval with causal feedback | Practice questions run on a *new* case and explain *why* each wrong option fails using numbers or causal steps |
| Concrete before abstract | Show the real tool, output, or everyday situation in a mock before introducing the abstract diagram |

## 2. Navigation contract

The learner should never wonder what to click next:

- **One primary action:** `Continue →` (`Continuar →`), fixed in the bottom-right footer. Its label states the
  next action (`Check →` / `Conferir →` on practice, `Choose an answer` / `Escolha uma resposta` when locked).
- **Single-step rhythm:** clicking `Continue` plays the next step and halts cleanly. On the final step of a
  screen, it opens the next screen and plays its opening entrance. Clicking `Continue` mid-animation snaps
  that step cleanly to its resting endpoint.
- **Secondary controls stay quiet:** `← Back` (`← Voltar`) and `↺` replay (shown only when `duration > 0`).
  Never add play/pause/timeline scrubbers to the learner chrome.
- **Keyboard:** `ArrowRight`, `Space`, and `PageDown` advance; `ArrowLeft` and `PageUp` step back; `Escape`
  closes the Sources drawer. Keys never hijack focus inside form controls.
- **Visible orientation:** segmented screen progress bar in the top bar; step dots in the footer.

## 3. One voice per step and calm typography

Learners will happily read substance when the screen is calm. Clutter happens when two prose zones compete or
when text scatters in five sizes and six colors.

| Screen kind | Where the single voice lives | What else appears on stage |
| --- | --- | --- |
| `opening` (visual), `mock`, `diagram` | `.lp-voice` directly under the stage | Domain-shaped visual or mock with explicit plain-language states, formulas, snippets, and an optional `K.slab` takeaway bar (never echoing `.lp-voice`) |
| `explain`, `hero`, `practice` | Inside the scene (`data-voice="scene"` hides `.lp-voice`) | One focused copy column (`say` + optional `sub`/`read`) + paired visual, or centered statement/question |
| `summary` | `.lp-voice` under the stage | 2–4 crisp takeaway cards (short phrases, not paragraphs) |

Text budgets enforced mechanically by `capture.mjs`:

| Region | Limit | Notes |
| --- | --- | --- |
| Screen title (header label) | ≤ 12 words | States the idea or question; never repeats the voice |
| Kicker | ≤ 4 words | Short chapter or movement tag |
| Step voice (`.lp-voice`) | 1–2 sentences, ≤ 30 words | Tells what to watch or what just changed causally |
| Deeper note (`read`) | ≤ ~5 lines (~90 words) | Optional single calm paragraph inside `split` |
| Total painted words in scene | ≤ 120 (`practice` 140, `summary` 80) | Mocks (`mock`, `codeCutaway`, `app`) are exempt as real evidence |
| Diagram word-labels | ≤ 28 unique text labels | Plenty of room for 7-rung ladders, timelines, decision tables, and consequence slabs without crowding |
| Type scale | ≤ 4 distinct size tiers per scene | Sizes within ~18% count as one tier |
| Text colors | ≤ 5 distinct rendered text colors | Ink, muted, subject accent, plus active/feedback role inks |
| Non-mono font families | ≤ 2 (`Bricolage Grotesque` + `Hanken Grotesk`) | Plus `IBM Plex Mono` for code, counters, and labels |

Never place citations, "Source: …", or doc section numbers on stage. Put every reference in `sources` so it
renders cleanly in the Sources drawer.

## 4. Seven decisions before any screen (Gate P1)

Fill all seven in `$WORK/brief.md` before scripting:

1. **Observable outcome:** What can the learner *do* at the end (trace, predict, compute, diagnose) on a fresh
   case? Never write "Understand X".
2. **Single running case:** One concrete case with exact readable names and pre-computed values carried from
   hook through proof (for example, `POST /orders #42` through API, queue, worker, and DB — or `$1,000` at
   `1%/month` over `24 months`). Compute and verify every number before drawing.
3. **Hook moment:** Where the learner already hits this tension. For a technical learner, open directly on the
   concrete system failure or constraint (no fictional mascot or forced story).
4. **Revelation:** One concrete surprising fact revealed in a realistic mock early in the lesson.
5. **Real proof:** How the learner sees the diagram confirmed by the real world (verified command output, real
   API/log/wire format, measured datasheet, published experiment, primary source, or numeric verification).
   Never invent plausible-looking fake output.
6. **Variation and failure:** At least one parameter/condition change and one failure mode on the same model.
7. **Boundary and simplifications:** What stays out of scope, and the exact screen/step where any simplification
   is explicitly stated.

## 5. Eight-movement arc

```text
1 HOOK → 2 REVELATION → 3 VOCABULARY → 4 MODEL → 5 MECHANISM
→ 6 REAL PROOF → 7 PRACTICE (predict · vary · diagnose) → 8 CLOSING
```

| Movement | Role | Typical kind | Ready when |
| --- | --- | --- | --- |
| 1 Hook | Frame the real tension and open the core question | `opening` | Learner grasps the question in 3 seconds |
| 2 Revelation | Show the hidden fact inside a real tool or artifact | `mock` | Final step highlights a surprising concrete detail |
| 3 Vocabulary | Name key pieces one at a time with a visual | `explain` | Every technical term appears here before mechanism steps |
| 4 Model | Show static roles and boundaries (who is who) | `explain` or `diagram` | Learner can point to each named role |
| 5 Mechanism | Animate one causal event per step with live state | `diagram` (4–8 steps) | Every `Continue` moves a real object and changes state/count |
| 6 Real proof | Reproduce the exact chain in a real command, log, or source | `mock` | Voice explicitly connects output to the mechanism diagram |
| 7 Practice | Apply the model to a *new* case | `practice` (+ optional interactive `diagram`) | Predict + failure at depth 1; predict + vary + diagnose at depth ≥ 2 |
| 8 Closing | Tie takeaways back to the opening hook | `summary` | Final sentence answers the hook question directly |

Depth scaling: depth `1` runs one complete arc (10–14 screens); depth `2` adds a second mechanism loop
(variation or deeper layer + proof, 18–26 screens); depth `3` chains 2–3 mechanisms with failure diagnosis
and operational boundaries (30–40 screens). Deeper lessons never shrink the hook or clutter screens — they
add clean loops. Long lessons (≥ 20 screens) include a mid-lesson orientation map screen ("where we are").

## 6. Screen kinds and rhythm

Declare `kind` on every slide: `opening`, `mock`, `explain`, `diagram`, `practice`, `summary`.
Alternate kinds — never place more than three identical kinds in a row. Standard concept rhythm:

```text
mock (real problem) → explain (term) → diagram (mechanism) → mock (verified proof) → practice
```

## 7. Anatomy of key screens

- **Choose the diagram shape that teaches the concept directly** — do NOT force every screen into a
  box-and-arrow graph:
  - **Vocabulary / concept anatomy (`explain`):** pair `K.split` copy with a structured `K.factCard`
    (`key | value` rows such as `is | a service principal`, `secret | kept by Azure`, `works | only on Azure`)
    or a concrete visual comparison — never vague unlabeled icons.
  - **Decision rules / branching tests:** draw a 3-column decision table-as-diagram
    (`you request` → `the response has <real snippet>` → `so you <action>`) with a bottom summary count
    (`browsers opened: 0`).
  - **Ranked tiers or escalation paths:** draw a full-width labeled ladder with a clear axis
    (`cost and block risk ↑`), naming every rung and its real tool on the right.
  - **Time, budgets, and retries:** draw proportional bars (`K.bar`) or multi-lane timelines with explicit
    formulas (`probe allows: 10 × 6 = 60 s`, `try 1 — stopped at 30 s`) and `K.checkMark` check ticks.
  - **Before/after or side-by-side comparisons:** draw explicit rows where every cell spells out the live
    state (`deleted | identity | role still works` vs `deleted | deleted | Identity not found`).
  - **Causal mechanism flow:** fixed cast enters neutrally on step 0. Each subsequent step animates one real
    payload via `K.sendPacket`, updates plain-language node subtitles (`needs a token` → `has a token` →
    `has the file`), highlights only the acting part, and displays a bold plain-language **`K.slab`
    consequence bar** right inside the diagram (`no secret in the request`, `token + role = access`,
    `Pod 2 fails: 3 of 3`) rather than cryptic tiny telemetry abbreviations.
- **Explicit inside-diagram wording:** write concrete questions, states, and outcomes inside the drawing
  (`has it started?` → `restart / new container`; `ready for work?` → `no traffic / no restart`;
  `no password in any of them`) so the learner grasps the diagram before reading the voice line — while
  still avoiding echoing the voice sentence word for word.
- **Practice screen:** Always uses a **new case** (new numbers, names, or scenario) with the **same model** so
  it tests transfer, not memorization. Every distractor represents a real misconception, and its feedback
  names that exact error and recomputes the causal chain. Never write "Wrong, try again."
- **Real mock:** Uses verified command/UI/code formats from `sources.json`, labels itself `Simulation` /
  `Simulação`, types or reveals output step by step, and highlights only the exact line named by the voice.

## 8. Writing rules (apply equally in EN and PT-BR)

- **Voice:** Direct, concrete, active present tense. Address the learner as "you" / "você"; describe system
  parts in third person. Zero marketing hype ("amazing", "powerful", "magic", "dive in", "journey").
- **Step voice (≤ 30 words):** Describe cause and effect ("The API pushes order #42 to the queue and replies
  202 immediately") — never narrate the UI ("Click Continue to see the next step").
- **Terms:** Define by *function in the running case*, wrap first occurrence in `<span class="sc-term">`,
  and keep one consistent term name throughout (no drifting synonyms).
- **Case vs general rule:** Say "in this example" / "here" when describing case-specific counts; state general
  laws only when backed by a source.
- **Read-aloud test (Gate P2):** Read only the step voices in sequence in both `en-US` and `pt-BR`. They must
  tell a coherent story on their own, define every term before use, avoid repetitive sentence openings, and
  fit one breath each.
