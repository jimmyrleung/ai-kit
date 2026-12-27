# create-visual-doc: a skill for new visual documents

On 23 and 24 December 2026 we wrote [create-visual-doc](../../skills/create-visual-doc/SKILL.md). It interviews the
user, studies references, pilots different directions and builds the chosen one. We tried it on an invented topic, on a
real step-by-step guide, and in one fresh run. Its pages now flow, in two languages and two themes.

One problem is open. The owner likes the pictures and the animations of the chosen pilot, but finds the page more
beautiful than useful, and its text and figures too big. The owner's prompt for the next session says this:
`specs/tweak-create-visual-docs/prompt.md`, a local file.

## Decisions

- [New documents get their own skill](decisions/new-documents-get-their-own-skill.md). render-view stays for reviews.
- [The page flows](decisions/the-page-flows.md). One idea at a time, instead of everything on one screen.
- [Two languages and two themes in one file](decisions/two-languages-and-two-themes.md). Always, without being asked.

Smaller ones are in the skill: the interview asks what the reader does with the document. Each pilot gets its own path.
An effect needs a job, unless the user likes it.

## What changed

- New: `skills/create-visual-doc/`, with the process, four references and two scripts that run in the page.
- Changed: `skills/render-view/SKILL.md` sends new documents to the new skill. `README.md` and `INVENTORY.md` list it.
- `specs/tweak-create-visual-docs/` holds the owner's prompt and copies of both pages of the fresh run.
- Nothing is staged, and the skill is not installed yet.

## Measured for the next session

All with `scripts/reading-load.js` at 1366 x 650:

| Page | Longest stretch of text | Words per screen | Screens |
| --- | --- | --- | --- |
| Anatomia do Harness | 653 | 116 | 18 |
| Clean Architecture | 63 | 43 | 8 |
| Pilot F, the chosen one, with 6 of 12 steps complete | 123 | 29 | 18 |
| The line, from the fresh run | 106 | 50 | 12 |
| Limits in the skill | 120 | 100 | - |

The owner finds the first two pages more useful than ours.

- **Our limits would refuse the page with the most text,** although the owner finds it more useful.
- **Pilot F is as long as that page, with a quarter of its text on each screen.**
- **Our text is bigger.** On a window of 1920 px, the reading text has 21 to 24 px in F and 22 px in The line. The base
  size of the two liked pages is 16 or 17 px on every window, and only their titles grow.
- **No pilot has a glossary,** and the skill does not ask for one. Anatomia do Harness ends with one.

## Lessons

- **Numbers do not show if a page works.** Two crowded pilots kept to the word limits: 96 and 119 words in the longest
  stretch, and at most 94 and 104 per screen.
- **Readers found what scripts had passed.** Some agents read a page as its reader, and others followed the guide on a
  copy. They found harmful errors. Each run that followed the guide cost about 235,000 to 325,000 tokens.
- **A fresh run shows unclear places in a skill.** It reported twelve, and ten are repaired. Still open: the script must
  run once per screen when a page shows one idea per screen, and the checks table in the template has no column for each
  pilot.
- **That run is not a clean proof.** The agent could see the list of saved memories about these documents.
- **Click by hand, too.** All state checks had passed. Then one real click on the theme switch moved the page by 340 px.
- **Compute the contrast on tinted boxes, not only on the page.** Some small labels were below 4.5 to 1 there.

## What did not work

- Everything on one screen. The reader does not know where to look.
- Pictures from everyday life for engineers. They expect architecture diagrams, code and metrics.
- Pilots that explain a system, when the reader wants to build one.
- Counting the things to click, as a measure of crowding. Liked pages have more of them than the crowded pilot.
- The trigger test with `claude -p`. The usage limit blocks it until 2027-01-01 00:00 UTC.

## Drafts

No new skill. The draft [check-view-page](../20261022101915_render-view-rounds-tours/skills/check-view-page.md) covers the
browser checks. New evidence for it:

- Its step 4 prefers page scripts to clicks. Add at least one real click on each switch.
- An iframe of the right size also works for a laptop and a shared screen, in a loop over languages and themes.

One draft rule for the global instructions is in [long_term_memory.md](long_term_memory.md). The next step is in
[LOGS.md](LOGS.md).

## References

- The owner's two examples: [Clean Architecture](https://neyltonbenjamim.com.br/estudos/clean-architecture-claude-fable.html)
  and [Anatomia do Harness](https://neyltonbenjamim.com.br/estudos/Anatomia%20do%20Harness.html)
- `light-dark()`: [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value/light-dark),
  [browser support](https://web-platform-dx.github.io/web-features-explorer/features/light-dark/)
- [Browsers whose search opens closed parts of a page](https://coywolf.com/news/web-development/details-disclosure-element-can-now-auto-expand-using-the-browsers-find-on-page-feature/)
- The research behind the rules: last section of [forms and figures](../../skills/create-visual-doc/references/forms.md)
