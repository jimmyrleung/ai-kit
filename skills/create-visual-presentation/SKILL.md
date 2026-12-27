---
name: create-visual-presentation
description: "Builds an interactive, self-contained offline HTML presentation, visual deck or live screen-share walkthrough from an idea, topic or notes, in English and Brazilian Portuguese with light and dark themes. Use when the user wants to present a topic live in a meeting, demo, tech talk, architecture pitch or team showcase with stage-sized visuals, beat-by-beat reveals and presenter controls. For readable guides, handbooks or references people work from and revisit later, use create-visual-doc. To review an existing spec, plan or PR, use render-view."
---

# create-visual-presentation — interactive visual decks and screen-share walkthroughs

Goal: build a high-impact, presenter-driven HTML presentation where bold custom visuals and clear
beat-by-beat storytelling carry the room on a shared screen, projector or meeting call. Every presentation
gets a visual identity and stage rhythm tailored to its topic — there is no corporate slide template.

You align on the talk and audience, study visual references, pilot distinct stage formats, and build the
chosen direction. You do **not** start from a generic bullet-slide template, invent facts, or build the full
deck before the user chooses a pilot.

## When to use

- "Build an interactive presentation / visual deck for X", "make a screen-share walkthrough for a demo or
  tech talk", "pitch this architecture visually to leadership", "turn these notes into a visual story I can
  present live", "quero criar uma apresentação visual interativa sobre…".

## When NOT to use

- A readable guide, handbook, explainer or Day-14 reference people work from on their own →
  `create-visual-doc`.
- A self-paced guided interactive lesson with short Continue-stepped screens and practice with feedback →
  `build-interactive-lessons`.
- Reviewing an existing Markdown spec, techspec, decision round or PR → `render-view`.
- PowerPoint (`.pptx`), Keynote, video or PDF as the required final file → the host's tool for that format.
- An app or product interface → `ui-process`.

## Input contract

One line with the talk idea and audience is enough. Notes, diagrams, metrics, code snippets and visual
references are optional. If `presentations/<slug>/brief.md` already exists, read it and continue from the
step it names.

## Design for the stage (not for a reading manual)

A presentation succeeds when every viewer — even on a compressed Teams/Zoom screen share — understands the
current beat in three seconds while listening to the speaker.

### 1. One focal idea per beat

- **One stage, one point:** each beat holds a short punchy headline (stating the takeaway, not a vague topic
  label), one large custom visual at center stage, and at most 1–2 short anchor lines (under ~35 words on
  screen). The speaker carries the nuance; the screen carries the structure and proof.
- **Opening beat lands the thesis:** beat 1 establishes the core question, the one-sentence answer and a
  signature visual of the whole story.
- **Closing beat works as a leave-behind:** finish with one clean summary/decision beat so colleagues who
  open the HTML file asynchronously still capture the key takeaways.
- **One running example from start to end:** parts keep consistent names, silhouettes, colors and positions
  across beats so viewers recognize changes immediately.

### 2. Bounded screen-share scale

- **Generous, readable, never runaway:** size stage text comfortably for live sharing — body/caption text
  around **18–21px** (scaled gently with `clamp()`, never uncapped linear `vw` that blows up to 90px on
  2560px/4K monitors), bold display headlines capped cleanly around **40–60px**, and diagrams proportioned to
  fit cleanly inside both `1366×768` and `1920×1080` viewports without clipping or vertical scrolling inside
  a beat.
- **Uncluttered stage:** keep controls minimal in a slim top or bottom edge bar (beat counter, progress
  line, jump-to-beat overview, Language switch, Theme switch). Nothing else competes with the stage.

### 3. Presenter-paced choreography (never fight the speaker)

- **Keyboard-first control:** `ArrowRight` / `Space` / `PageDown` advances to the next reveal or beat;
  `ArrowLeft` / `PageUp` steps back; `Home` / `End` jumps to start or finish; `G` (or clicking the beat
  counter) opens a quick jump overview; `N` (optional) toggles speaker/detail notes off-stage.
- **No rogue autoplay:** never let an animation race ahead on its own timer while a presenter is still
  talking. Advancing a beat plays that beat's transition smoothly and settles into a clean resting state.
  Offer an explicit Play/Replay control only on animated flow beats (or for async viewers), and honor
  `prefers-reduced-motion: reduce`.
- **Live Q&A switches:** where a talk explores trade-offs, failure modes or "what if" questions, include
  one clean scenario toggle right on the stage (e.g., *"Normal flow"* vs *"What if X fails?"*) so the
  presenter can demonstrate answers live.

### 4. Bold custom visual craft

- **Expressive stage diagrams:** use layered/isometric builds, glowing active paths, travelling signal
  packets, bold typographic contrast, animated builds where parts arrive step-by-step onto a persistent
  stage, and distinct custom SVG shapes/icons for each role.
- **Every effect has a job:** motion reveals causality or builds a system piece by piece; glow isolates the
  active component; color encodes state or ownership. Skip filler decoration that explains nothing.
- **Offline font hygiene:** zero external network requests. Use bold local/system display, sans and
  monospace stacks (embed an open-license font only after the user agrees to the download).
- **Do not repeat an earlier deck's look** unless the user asks for a series.

## Patterns to avoid

1. **Reading-doc density on stage:** paragraphs of prose, dense multi-field forms, 20-row reference tables
   or long checklists crammed onto a presentation beat.
2. **Uncapped viewport explosion:** linear `vw` root scaling that makes headings 90px tall or clips stage
   diagrams off-screen at `1366×768` or `1920×1080`.
3. **Autoplay racing the speaker:** timed carousels or disappearing captions that move on before the
   presenter finishes explaining a beat.
4. **Bullet-slide templates:** repetitive heading + five bullet points with decorative stock icons instead
   of real bespoke diagrams.

## Always two languages and two themes

Every presentation is complete in English (`en-US`) and Brazilian Portuguese (`pt-BR`), and in Light, Dark
and System (`Auto`) themes, inside one offline HTML file. Switching language or theme in the slim edge bar
must keep the current beat, reveal state and scenario selection intact, and sync any dynamic labels or
speaker notes. Read [Languages and themes](references/languages-and-themes.md) before the pilots. A pilot
needs both themes, and may build only the opening language until a direction is chosen.

## Process

Record every decision and check in `presentations/<slug>/brief.md` so work can resume cleanly.

1. **Align.** Read everything the user gave. Copy [the brief](references/TEMPLATE.md) to
   `presentations/<slug>/brief.md` (or the folder the user names) and fill in what is known. Ask only for
   what is missing, in at most two rounds of up to five single-purpose questions. Only the user decides:
   - the venue and format: **live screen-share meeting**, **tech talk / stage**, **executive pitch**, or
     **async self-paced visual story**;
   - the audience: who is in the room, what they care about, and what they already know;
   - the single takeaway or decision the audience should leave with (and talk length, e.g. 5 / 15 / 30 min);
   - the 1–3 "aha" or live Q&A moments ("what if" switch, before/after comparison, failure replay);
   - the running example or real case (propose one if none given);
   - opening language (`en-US` or `pt-BR`), privacy limits, and any visual styles they admire.

   Verify key numbers and claims. Send a short summary (audience, venue, thesis, beat count, live switches,
   example, exclusions) and wait for confirmation.
2. **Find references and verify facts.** Study strong visual presentations and storytelling mechanics in
   [Presentation formats](references/formats.md) plus any pages the user likes. Borrow pacing and visual
   clarity — never text, code, images or brand. Verify every real metric, command or architecture claim
   against primary sources (read-only); mark illustrative values visibly.
3. **Propose and pilot.** Write the beat map in the brief: beat number, headline takeaway, stage visual,
   what reveals/moves on advance, live Q&A switch (if any), and speaker note.

   Design 2–3 genuinely distinct **stage formats** (for example: Beat Deck with keyboard stepping,
   Scroll-Story Keynote with full-bleed transitions, or Interactive Stage Demo — see
   [references/formats.md](references/formats.md)). Build a working pilot of each in
   `presentations/<slug>/pilots/` containing 3–4 real beats (opening beat + the hardest visual beat + one
   interactive switch beat). Check every pilot in a browser at `1366×768` and `1920×1080` in both themes.

   Present a short comparison table (pilot, stage format, look, best at, trade-off), paths to each pilot,
   the first interaction to try, and a recommendation. Wait for the user's choice.
4. **Build.** Update the beat map for the chosen direction. Build `presentations/<slug>/index.html` beat by
   beat in one offline file: inline CSS, JS and SVG, with shared data objects keeping labels and numbers in
   sync across both `en-US` and `pt-BR`. Inspect the first three beats in both themes before building the
   rest.
5. **Rehearse and check** in a browser (if unavailable, state clearly that nobody rendered the deck):
   - **Stage fit & bounds.** Run `scripts/stage-check.js` at `1366×768` and `1920×1080` in both languages
     and themes. Every beat must fit cleanly inside the viewport without clipping SVG labels, unintended
     overflow or runaway font sizes.
   - **Presenter stepping.** Walk the entire presentation using keyboard only (`ArrowRight`, `Space`,
     `ArrowLeft`, `G` jump overview, optional `N` notes, and live Q&A toggles). Confirm zero rogue autoplay
     and clean transitions.
   - **Both languages.** Run `scripts/check-languages.js`, read the second language through every beat, and
     toggle EN/PT + Light/Dark mid-deck to verify the active beat and scenario state stay put.
   - **Fresh audience check.** Run a subagent with [references/audience-check.md](references/audience-check.md)
     testing 3-second back-row comprehension, visual clarity and Q&A toggles. Repair findings and re-check.
   - **Conditions.** `prefers-reduced-motion`, zero console errors, zero external network requests, and
     clean print/PDF handout if requested.
6. **Hand over** the absolute file path, keyboard shortcuts, the best live Q&A switches to show,
   verification results (`stage-check.js`, bilingual parity, viewport checks), anything not checked, and
   unconfirmed claims.

## Important rules

1. **The HTML is the presentation.** No Markdown source stands behind it. Make later edits in the HTML and
   keep `brief.md` in step.
2. **Local by default.** Publish or host only when the user asks.
3. **Ask before deleting pilots.**

## Output

```text
presentations/<slug>/
├── brief.md      audience, venue, thesis, facts, references, beat map, pilots, checks
├── pilots/       one HTML file per stage direction
├── work/         calculations or data prep scripts, if any
└── index.html    the presentation
```

Keep temporary test files outside `presentations/`.
