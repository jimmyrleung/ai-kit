---
name: create-visual-doc
description: "Creates a new visual document from an idea, topic or rough notes: a self-contained offline HTML guide, explainer, handbook, reference or async one-pager in English and Brazilian Portuguese, with calm reading typography and bespoke diagrams. Use when the user wants to document a system, write a step-by-step guide or reference people can read and return to later, explain a topic to a specific audience, or replace a wall of text. For live screen-share presentations or visual decks, use create-visual-presentation. To review an existing spec, plan, decision round or PR, use render-view."
---

# create-visual-doc — calm, high-utility visual documents

Goal: build a new document that balances **high-craft bespoke diagrams** with **calm, day-to-day usefulness**.
Every document gets its own visual identity and structure tailored to its subject — there is no house template.

You interview the user, study references, pilot different directions, and build the one they choose. You
do **not** start from a rigid template, invent facts, or build the full document before the choice.

## When to use

- "Build a guide / handbook / reference for X", "explain X to Y so anyone on the team can follow it",
  "turn these notes into visual documentation", "make an async one-pager for…",
  "quero criar um documento visual sobre…".
- A page reads like a wall of text and the user wants it redesigned for comprehension and lookup.

## When NOT to use

- A live presentation, interactive deck, talk or screen-share walkthrough → `create-visual-presentation`.
- A self-paced guided interactive lesson with short Continue-stepped screens, causal motion and practice with feedback → `build-interactive-lessons`.
- Reviewing a spec, plan, decision round or PR that already exists → `render-view`.
- An app or product interface → `ui-process`. One backend workflow traced from source → `document-workflow`.
- Slides (`.pptx`), video, Word or PDF as the final format → the host's tool for that format.
- The repository has its own skill for this kind of page → that one.

## Input contract

One line with an idea is enough. Notes, links, data, code and pages the user likes are optional. If
`docs/<slug>/brief.md` already exists, read it and continue from the step it names.

## Core balance: calm text, expressive diagrams, Day-14 utility

A great technical or explanatory document works at three moments: **first read** (grasp the mental model
fast), **working from it** (follow steps beside a terminal or editor), and **Day-14 lookup** (return two
weeks later and find one contact, command, error message or term in seconds).

### 1. Ergonomic reading scale (not keynote scale)

- **Fixed, comfortable reading size:** keep body text at **15–17px** (`16px` root). Never scale root
  `html` `font-size` linearly with `vw`.
- **Restrained heading hierarchy:** cap `h1` around **34–44px**, `h2` around **24–32px**, and `h3` around
  **17–21px**. Headings organize the page; they do not shout.
- **Readable measure and bounds:** keep prose around **60–72ch**, main container around **1080–1180px** max
  width, and diagrams generously sized inside that container so they fit cleanly on laptop (`1366px`) and
  desktop (`1920px`) screens without swallowing the viewport.
- **Compact opening:** no `100vh` splash wall. The opening answers the reader's question in one sentence,
  gives a visual mental model of the whole idea, and lets the next section start naturally without massive
  empty gaps.

### 2. Avoid walls of text through structure — not by hiding content

- **Short prose stretches:** keep any single uninterrupted paragraph or prose run to about 2–4 sentences
  (under ~100–120 words), then break rhythm with structured visuals: bespoke diagrams, 2–3 column cards,
  comparison tables, checklists, callouts or annotated code blocks.
- **Keep core substance visible:** essential steps, copyable commands and messages, people to contact, wait
  times and critical gotchas stay **visibly open and `Ctrl+F`-searchable** as the reader scrolls.
- **Use `<details>` sparingly:** fold only genuinely optional deep dives, long raw scripts or overflow
  reference tables. Never hide primary workflow steps inside collapsed rows, and never nest `<details>`
  inside `<details>`.
- **One example from start to end:** its parts keep the same name, color and shape in every figure, so
  color is never the only cue.

### 3. Craft diagrams with presence — and earn every animation

- **Bespoke visuals over flat boxes:** vary node silhouettes by role (e.g., elevated 2.5D architectural
  strata, cylinders, shields, capsules, cutaways), draw crisp inline SVG stroke icons, use subtle depth
  (soft drop-shadows in Light mode, restrained ambient glow on active elements in Dark mode), and route
  curved Bézier signal paths with clear labels.
- **Animate only when motion teaches:** animate flows, loops, waits, retries or failure propagation where
  movement across time clarifies causality. Static concepts (naming rules, checklists, contacts,
  prerequisites, comparisons) belong in crisp static diagrams, cards or tables — no fake Play/Pause bar.
- **No ephemeral-only explanations:** never auto-advance captions that vanish while the reader is reading.
  Pair every step-through animation with a **persistent, clickable step list or synced explanation/code
  panel** (Play / Pause / Prev / Next / Speed + click any step directly). Open in a meaningful resting state
  and honor `prefers-reduced-motion: reduce`.
- **Coupled companion panels are welcome:** pairing a diagram with **one** tightly coupled inspector, step
  list or code panel beside or directly below it works cleanly (and prevents walls of text). Never cram 3+
  competing panes into a locked `100vh` dashboard.

### 4. Built-in reference and technical support layer

- **Visible orientation:** use a slim sticky top bar with direct, readable phase/section links (4–7 phases
  plus Glossary), a thin scroll-progress bar, and Language + Theme switches. Avoid hiding the whole outline
  inside a single dropdown.
- **Inline term tooltips + searchable Glossary (default for domain terms):** whenever the document uses ~5
  or more unfamiliar, internal or domain-specific terms, mark them subtly in prose (e.g., dotted underline)
  so hovering, tapping or keyboard-focusing opens a plain-language popover definition, **and** include a
  searchable, category-filterable Glossary section at the bottom. Readers who know a term skim past; readers
  who jump straight into Step 6 are never stranded.
- **Non-code reality first-class:** in guides and operational docs, surface contacts, ownership boundaries,
  approval lead times and real production gotchas/error strings prominently where they happen and in an easy
  lookup view.

### 5. Distinct look, zero house template

- **Start from the reader:** use the visual artifacts they already trust (architecture strata, sequence
  traces, YAML/code cutaways, metrics, timelines, checklists). [Forms and figures](references/forms.md) maps
  readers, forms and figures.
- **Follow pages the user likes:** at least one pilot stays close to a reference they admire, while keeping
  every direction within the ergonomic and usefulness rules above.
- **Every effect has a job:** glow marks the active element, color encodes state or ownership, motion shows
  signal travel. Leave out purely decorative noise.
- **Offline font hygiene:** zero external network requests. Use crisp system/local sans and monospace stacks
  (embed an open-license font only after the user agrees to the download).
- **Do not repeat an earlier document's look** unless the user asks for a series.

## Patterns to avoid

1. **Single-screen cramming:** locking map, steps, forms, search and logs into one `100vh` split dashboard
   where 3+ panes compete for attention.
2. **Billboard typography:** `vw`-scaled root `font-size`, `70px+` headings, `22px+` body text, `100vh`
   splash heroes or oversized vertical voids.
3. **Flat boxy diagrams OR loud theatre:** avoid lifeless uniform text rectangles with no craft, and avoid
   slapping auto-playing animations onto static facts.
4. **Hiding core content behind clicks:** burying primary steps, contacts or gotchas inside collapsed/nested
   accordions or ephemeral captions just to keep a screen looking empty.
5. **Linear-only jargon:** explaining a term once in Step 1 prose and leaving returning readers without inline
   tooltips or a glossary.

## Always two languages and two themes

Every document is complete in English (`en-US`) and Brazilian Portuguese (`pt-BR`), and in Light, Dark and
System (`Auto`) themes, inside one offline HTML file. Two switches in the slim top bar control them, and
dynamic text (including search input placeholders, button states and SVG labels) stays synced on switch.
Read [Languages and themes](references/languages-and-themes.md) before the pilots. A pilot needs both themes
(because the choice includes its look), and may build only the opening language until a direction is chosen.

## Process

Write each decision and result into `docs/<slug>/brief.md` as it happens so work can resume cleanly.

1. **Align.** Read everything the user gave. Copy [the brief](references/TEMPLATE.md) to
   `docs/<slug>/brief.md` (or the folder the user names) and fill in what is known. Ask only for what is
   missing, in at most two rounds of up to five single-purpose questions, highest-impact first. Only the user
   decides:
   - primary use: **follow** while building/setting up, **understand** a system/concept, **look up** as a
     reference, or **decide** (many engineering docs combine onboarding + Day-14 lookup — confirm both);
   - what the reader can do, decide or explain afterwards;
   - who the reader is, what terms they already know, and which diagrams, tools and languages they use daily;
   - reading situation: when, where (file, wiki, website — check script support before piloting) and how long;
   - what the user would tell a colleague in 30 seconds — especially **what is NOT in the code** (people,
     wait times, approvals, gotchas);
   - what people usually get wrong;
   - every rule, instruction or promise the document makes and who owns it;
   - a real or realistic running example (propose one if none given);
   - one or two pages whose style or clarity the user likes, if any.

   Verify the running example's numbers or commands. Send a short summary (reader, purpose, question, answer,
   example, non-code reality, exclusions, format/language/privacy assumptions) and wait for confirmation.
2. **Find references and facts.** Study pages the user likes first, plus 3–5 strong examples from
   [Forms and figures](references/forms.md) or other domains. Borrow communication mechanics — never text,
   images, code or brand. Give facts equal rigor: verify claims against real code, configs or primary docs
   (read-only, never modify target systems). Mark illustrative values visibly; flag any contradiction with
   the user's notes immediately.
3. **Propose and pilot.** Write the content map in the brief: reader questions in order, the one-sentence
   idea, what shows it (diagram, card grid, table, cutaway, simulator), what genuinely needs motion, what
   the reader can change, and what stays optional. List domain terms for inline tooltips + Glossary.

   Design 2–3 directions with genuinely distinct **visual identities and structural forms** (not one layout
   in three color schemes), all honoring the calm scale, crafted diagrams and Day-14 lookup bar. Build a
   working pilot of each in `docs/<slug>/pilots/` covering the opening, key mental model / architecture and
   either the hardest concept or the first 2–3 complete actionable steps. Check each pilot in a browser in
   both themes and target widths.

   Present a short comparison table (pilot, form/rhythm, look, best at, trade-off), paths to each pilot, the
   first thing to try in each, and a recommendation (noting parts can be mixed). Wait for the user's choice.
4. **Build.** Update the content map for the chosen direction. Build `docs/<slug>/index.html` section by
   section in one self-contained offline file: inline CSS, JS and SVG, keeping shared numbers and live
   personalized strings in structured data so diagrams, code and text never disagree. Write both `en-US` and
   `pt-BR` as you go. Inspect the first two sections in a browser (Light + Dark) before building the rest.
5. **Check** the final file in a browser (if unavailable, state clearly that nobody rendered the page):
   - **Every state & SVG integrity.** Walk every interactive state, scenario, simulator and input validation
     in both languages and both themes; verify zero clipped SVG labels, zero overlapping text and zero
     console errors.
   - **Both languages.** Run `scripts/check-languages.js`, verify dynamic placeholders and labels update on
     switch, read the second language top-to-bottom, and confirm toggling EN/PT mid-page keeps scroll and
     state intact.
   - **Fresh reader (onboarding + Day-14 lookup).** Run a subagent with
     [references/fresh-reader.md](references/fresh-reader.md) (first-read comprehension, real execution on a
     copy for guides, Day-14 lookup speed, and reading comfort). Repair gaps and re-verify fixes with a new
     reader.
   - **Reading load & openness.** Run `scripts/reading-load.js` at `1366px` and `1920px` in both languages.
     Keep longest uninterrupted prose stretch under ~120 words, root/body text in the calm `15–17px` band,
     zero nested `<details>`, and zero horizontal overflow. (Do not chase an artificially low words-per-screen
     count by hiding real content or padding empty whitespace.)
   - **Skim & lookup.** Skim headings, diagrams, callouts and `Ctrl+F` for key contacts, error strings and
     terms — all must be reachable immediately without opening accordions.
   - **Conditions.** Laptop (`1366px`), desktop (`1920px`), narrow/phone if in brief, keyboard navigation,
     `prefers-reduced-motion`, zero console errors, zero external network requests, and print layout if
     needed.
6. **Hand over** the absolute file path, the best interactions to try first, verification measurements
   (computed font sizes, bilingual parity, SVG/overflow checks, Day-14 lookup results), anything not checked,
   and unconfirmed rules or assumptions.

## Important rules

1. **The HTML is the document.** No Markdown source stands behind it. Make later edits in the HTML and keep
   `brief.md` in step.
2. **Local by default.** Publish or host only when the user asks.
3. **Ask before deleting pilots.**

## Output

```text
docs/<slug>/
├── brief.md      purpose, reader, example, facts, references, content map, directions, checks
├── pilots/       one HTML file per direction
├── work/         calculations or verification scripts behind the example, if any
└── index.html    the document
```

Keep temporary test files outside `docs/`.
