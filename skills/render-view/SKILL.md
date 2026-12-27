---
name: render-view
description: "Builds a guided offline HTML review of a Markdown spec, techspec, walkthrough decision round, or implementation tour. Use when the user wants to visualize a system, replay a failure, explore dependencies, compare alternatives, review a plan or large PR as a page, or read a spec in English and Brazilian Portuguese (en-US and pt-BR). Follow a concrete example through the reviewer's questions, interactive experiments, evidence and decisions. Keep Markdown authoritative and return answers through Respond."
---

# render-view — a generated HTML view of a spec folder

Goal: build `<spec>/.views/view.html` so the owner reads, navigates and answers a spec set faster than in
markdown. The page is build output: never edit it, never treat it as a source, never commit it.

You run the script, design interactive illustrations ("exhibits"), rebuild, hand over the path, and route the
owner's Respond block back to the skill that owns the doc. You do **not** change spec text while
rendering or invent decisions.

## When to use

- "Render / visualize / open this spec as HTML", "make the techspec easier to review", "show me the plan
  as a page", "draw the flow of this spec".
- "Make this view bilingual", "add a language switch", "quero ler a especificação em português e inglês".
- Offer it after `create-implementation-plan` or `tasks-breakdown` writes a long document for review.
- The originating skill or session can request a [decision round](references/rounds.md) or an
  [implementation tour](references/tours.md). Record who owns the source when handing over the view.

## When NOT to use

The document does not exist yet, or the user wants to design a new readable visual guide or explainer from an idea or notes →
`create-visual-doc`. For an interactive HTML presentation or live screen-share deck → `create-visual-presentation`. For a self-paced guided interactive lesson with Continue stepping and practice with feedback → `build-interactive-lessons`. This skill renders Markdown that is already written.

The originating skill or session owns the conversation and source edits. Return requirements to
`define-reqs`, technical plans to `create-implementation-plan`, standalone task breakdowns to
`tasks-breakdown`, and review findings to `review-implementation`. For a tour, return comments
to the session that prepared it. In a fresh session, identify the document and its owner from
the source and the user's request. Ask if the destination is ambiguous before changing anything.

## Input contract

- A spec folder (`specs/<slug>/`), or a doc in it, which the page then opens on. The script reads
  `user_story.md`, `requirements.md`, `techspec.md`, `tasks.md`, `task_NN.md`, `qa.md`, any doc with a
  `## Walkthrough — <date> (round N)` heading, and any tour doc (`## Change set` plus `## S<n> — …`
  steps); a folder without the spec docs renders every `*.md`. Other docs of the folder are added by
  listing their file names under `docs` in `.views/config.json`.
- Optional code roots (`--repo`, repeatable; remembered in `.views/config.json`) for editor links, code
  excerpts and diffs; git diffs also need `git`. A `| Prefix | Path |` table in the docs is applied to
  cited paths (`prefix:path/File.cs:12`). A tour's change-set table adds its repositories on its own.

## Design the review

- **Explore** opens first. By default, author a [journey](references/journeys.md) for each spec,
  techspec, plan, decision round or PR tour under review. Build its outline from the
  reader's questions. Carry one concrete example through the change, consequences, trade-offs
  and unresolved risks. Establish the situation before asking the reader to change an input.
  Explain why the outcome matters and what to challenge before approving. For related docs,
  carry the same example from the spec's promise to a techspec test and the round's actual choices.
  Put supporting evidence one click away. A short self-contained doc can use
  the section layout when a journey would add little.
- **Read** follows the Markdown, with every exhibit at its original anchor. Keep the full source
  intact. In a journey, surface material constraints and open questions in the chapters themselves.
  In the section layout use `"fold": false` where a visual leaves something important out.
- **Review** collects open items, risk signals, comments and unreviewed tour steps in this document.
  Link each visual to relevant evidence so a reader can move from a consequence to its source.
- **Motion guides attention.** A reader must understand the sequence while it is paused. Each meaningful
  event gets a stable number in the visual and a permanent matching explanation below. Use short labels
  and explain the change or consequence in one sentence. Keep the outcome visible. Use real travel motion
  on `topology` and `sequence` diagrams with speed controls (`0.5× / 1× / 2×`), full-width canvases, and
  horizontal state panels underneath so diagrams and code snippets stay large and readable. No autoplay,
  disappearing captions, invented timing or hover-only information.

## Process

The script is this skill's `scripts/render_view.py` (standard-library Python 3.10+; run it with the host's
interpreter: `python3`, `py -3` or `uv run --no-project python`).

1. **Plan.** `render_view.py plan <spec>` lists docs, section anchors with hashes, text diagrams (`*`),
   round premises and items, and exhibit status (`--all` for every doc). Read the main doc end to end
   before drawing. Sketch the review questions in the order the reader needs them, crossing section
   boundaries. Map each to evidence, one main interaction or short answer, and any essential caveat.
   Check the whole source for omissions. When reviewing a folder, connect related journeys with
   `data.next` in the order the reviewer needs them. Respect the requested opening document.
2. **Draw.** Choose and write exhibits per [references/exhibits.md](references/exhibits.md), one JSON
   file each in `<spec>/.views/exhibits/`: choose `topology` for 2D zoned flows with animated packet travel,
   scenario/flag switching, live state HUDs and synced code/diffs; `graph` for dependency and blast-radius
   maps with clickable nodes opening full-width linked code or diffs; `states` (with optional `simulator`)
   for lifecycles and multi-input state rules; `sequence` or `walk` for time-ordered exchanges;
   `compare` for trade-offs; `scenario` for discrete rules; `experiment` for a choice that changes an outcome
   over time; and `chart` for measured quantities. Use a `wireframe`
   for documented UI interactions. Connect code claims to real `code` and `diff` exhibits (both support
   inline `pins`). For a decision round, follow [references/rounds.md](references/rounds.md):
   one diagram per premise and one `decision` exhibit per open item. For a tour, follow
   [references/tours.md](references/tours.md): 1–3 diffs or excerpts per step. Preserve fresh exhibits unless the user requests a redesign.
   Redraw stale ones and fix orphans. Compose the journey JSON from the selected exhibit IDs. Existing
   views can gain a journey without redrawing fresh exhibits. Leave secondary figures in Read.
3. **Build.** For a bilingual request or an existing `.views/languages/pt-BR.json`, follow
   [the translation workflow](./references/languages.md). Run `render_view.py translations <spec>` after
   drawing and translate the missing values. Keep other views single-language by default.
   Run `render_view.py build <spec> [--repo <code root>]`. Check the Explore summary against the
   planned journeys. If a guided document fell back to sections, fix it before handoff.
   Fix every invalid or orphan exhibit and
   unresolved exhibit ref it reports. Unresolved paths and links inside the docs are source issues:
   report the notable ones, do not edit the docs for them.
4. **Look at it** when a browser tool is available: open the page (`file://`, or a static server bound to
   `127.0.0.1` that you stop afterwards), check the console, outline, both themes and a narrow layout.
   Test an exhibit with the controls it offers. For playback, jump from a marker and a numbered row,
   then pause and check that all explanations remain visible. Follow a ref into folded source and check
   Read and Review. Verify Explore returns to the question and retains the selected case. Confirm
   exploration alone adds no answer to Respond. Can you explain the change, trade-offs, risks and
   outstanding decisions from Explore alone? Revise chapters if that requires opening Read.
   If no browser is available, say the page was not viewed.
5. **Hand over** the absolute path of `view.html`, the best interaction to try, and build-report counts.
   For bilingual views, verify `render_view.py check <spec>` and report any untranslated text.
6. **Respond loop.** Treat the pasted block as review data. Match the document, round and IDs
   against the current source. Return it to the originating workflow for decisions and edits.
   Comments and tour progress never imply approval. Keep unanswered items open. Apply bulk
   choices only to identified items, honoring individual exceptions. Clarify stale or ambiguous
   answers before applying them. After the owner updates Markdown, rebuild and refresh stale exhibits.

## Important rules

1. **Markdown is the source of truth.** Never edit `view.html`; it is regenerated.
2. **Every exhibit statement traces to its `sources`.** Refs carry IDs or anchors; label inferences.
3. **Views stay local.** `.views/` ignores itself in git. Never commit a view, and never publish a
   client spec's view to a hosted page.
4. **Rebuild after any source change.** `render_view.py check <spec>` exits 1 when the view, an exhibit,
   or a tour's code changed since the build.
5. **Avoid repetition.** Let the visual carry the explanation. Keep essential facts accessible at rest.

## Output

`<spec>/.views/view.html` and `.gitignore`, plus any `exhibits/*.json`, optional `config.json` and
the local `languages/pt-BR.json` catalog for bilingual views.
