# Presentation formats and stage visuals

How to pick the stage format, beat pacing and visual mechanics for a live presentation or walkthrough.

## Stage format: how the presenter moves

| Format | How it moves | Best for | Trade-off |
| --- | --- | --- | --- |
| Beat Deck | Full-viewport discrete stages advanced with `→` / `Space` / click, plus a `G` overview grid | Live talks, executive pitches, structured meetings, crisp Q&A jumping | Less suited for casual continuous scrolling |
| Scroll-Story Keynote | Full-stage vertical chapters with smooth snap or guided scroll beats where the system builds piece by piece | Async + live hybrid walkthroughs, narrative demos, product/architecture stories | Presenter must watch scroll position during live sharing |
| Progressive Stage Build | One persistent master architecture/diagram stays on stage while each beat lights up, transforms or breaks one layer | System architecture talks, onboarding showcases, incident postmortems | Needs careful visual hierarchy so the master stage never crowds |
| Live Interactive Demo | Few big beats where each stage lets the presenter toggle real scenarios ("normal" vs "failure" vs "scale") live | Engineering demos, architecture decision reviews, interactive Q&A | Requires rehearsing each toggle before the meeting |

Pick one primary format. Any format can include one or two interactive "what if" toggles for live Q&A.

## Beat visuals: matching visual form to the talk moment

| Talk moment | Stage visual |
| --- | --- |
| Opening hook / thesis | Bold display headline + 1-sentence answer + full-system signature visual |
| How the system builds up | Persistent 2.5D strata, layered stack or topology where each beat illuminates the next layer |
| Request / signal / workflow | Animated curved flow diagram with luminous travelling packets advancing on presenter step |
| The turning point / failure | Same diagram breaking at one exact node (dashed crimson path, blocked gate, error callout) |
| Before vs after / Option A vs B | Clean split stage on the exact same example, highlighting only what changed |
| Scale, latency or timeline impact | Clean proportional bar/timeline or single dramatic hero metric with concrete visual scale |
| Live Q&A "what if" | Explicit stage toggle switching state immediately without leaving the beat |
| Closing takeaway / leave-behind | 3–4 crisp numbered takeaways + owner/next-step card readable without a speaker |

## Stage craft guidelines

- **3-second scan rule:** if someone joins the call late, the headline and main visual alone should convey
  the current beat's message in three seconds.
- **Keep on-screen text sparse:** aim for a strong 6–12 word takeaway headline and at most 1–2 short anchor
  lines (~20–35 words total outside diagram labels). Put longer talking points in optional off-stage
  speaker notes (`N` toggle).
- **Bounded screen-share sizing:**
  - Body / anchor line: `clamp(17px, 15px + 0.25vw, 21px)` (readable on Teams/Zoom, never gigantic on 4K).
  - Beat headline: `clamp(30px, 22px + 1.5vw, 52px)` (opening title up to ~`60px`).
  - SVG diagram labels: minimum ~`13–14px` effective rendered size at `1366×768`.
- **Stage viewport fit:** design every beat to fit cleanly inside `1366×768` and `1920×1080` (`100dvh`
  minus the slim ~44px edge bar) with zero clipped labels and no awkward double scrollbars.
- **Presenter-paced motion:**
  - Trigger beat transitions and travelling packet animations when the presenter steps into a beat (or
    presses Replay/Play), settling cleanly on the complete visual state.
  - Never auto-advance to the next beat on a hidden timer.
  - Under `prefers-reduced-motion: reduce`, switch states cleanly without travel animations.
- **Distinct visual identity:** pick a bold, cohesive palette, shape grammar and bespoke inline SVG icons
  that belong to the subject (architectural blueprint, dark signal console, editorial poster, kinetic
  workbench) — never default to bullet lists on plain white boxes.

## Starting points for inspiration

Borrow pacing, visual clarity and stage craft — never text, code, images or brand:

| Reference | Study it for |
| --- | --- |
| [Clean Architecture](https://neyltonbenjamim.com.br/estudos/clean-architecture-claude-fable.html) | Dramatic dark stage contrast, distinct color-coded layers, travelling packets and clean before/after toggles |
| [Load Balancing](https://samwho.dev/load-balancing/) | Visual story adding one rule per beat while keeping the audience locked on a live model |
| [The Pudding](https://pudding.cool/) | Scroll-driven visual storytelling where one big graphic transforms across narrative beats |
| [Explorable Explanations](https://explorabl.es/) | Interactive stage models designed to prove a point live in seconds |
