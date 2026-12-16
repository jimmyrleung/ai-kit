# Authoring Explore

Read the full document and identify the reviewer's hardest question. Open with a concrete case
that makes the consequence visible. Follow the same person, request, system or change across
chapters. Each answer should give the reader a reason to ask the next question.

Write as if walking a teammate through an approval. Establish the normal behavior, the change
and its consequence for someone using it before showing controls. Let the reader vary one
condition. Explain the result, then show why the next question matters. If adjacent chapters
could trade places without affecting the explanation, check what connects them.

| Material | Useful progression |
|---|---|
| Requirements | Trace the customer's experience, change an input, find an ambiguous rule, name the observable acceptance condition. |
| Techspec | Test the same condition against current and proposed behavior. Locate the failure window. Show the cost, what remains unproven and a test that could disprove the design. |
| Implementation tour | Trace a changed behavior across layers, follow a graph node to the actual diff, inspect its test, call out unverified paths and untouched files. |
| Decision round | Check the shared premise. Try alternatives independently, then link each consequence to its actual open card. Distinguish deferred and recorded outcomes. |
| Tasks | Follow a dependency, show what can proceed independently, identify the blocker and its effect. |

Adapt the order to the evidence. A scenario should change an outcome. Motion should expose a
sequence or a race. Keep the main result understandable at rest. A sentence is enough for a
constraint that needs no diagram. Avoid recapping every section or narrating every visible label.
One chapter can draw on several sections. A section may need no chapter.

## File contract

Write one `type: "journey"` JSON file per guided document in `.views/exhibits/`. Use a unique ID
and explicit doc file. Leave out `anchor`, `item`, top-level `sources` and `stamp`. The build stamps
the entire document so that new constraints outside the cited sections also trigger a review.

```json
{
  "id": "invoice-journey",
  "doc": "techspec.md",
  "type": "journey",
  "data": {
    "next": {"doc": "decisions_walkthrough.md", "label": "Review the choices for payment and recovery"},
    "chapters": [
      {
        "question": "Why did a paid customer get a reminder?",
        "point": "The job builds its list at 09:00. Invoice #1042 is on the list when the customer pays. Try moving that payment past the last check.",
        "show": "payment-window",
        "takeaway": "The extra read shortens the time in which the job can miss a payment.",
        "more": ["preview"],
        "sources": ["context", "key-decisions"]
      },
      {
        "question": "How could we test that gap?",
        "point": "Pause the job after the read. Record payment and resume the job.",
        "challenge": "Can we show the mailer never receives a send request?",
        "sources": ["data-flow", "key-decisions"]
      }
    ]
  }
}
```

- `question` is the plain-text heading and outline entry. `point` is optional plain text. Use
  it for a consequence, caveat, or next action that the visual alone cannot communicate.
  Label inferences. Supply at least one of `show` or `point`.
- Optional `takeaway` interprets the result. Optional `challenge` highlights the reviewer’s test
  or question. Both take plain text. Omit either if the interaction already explains it.
  An [experiment](exhibits.md#experiment) helps when changing an event exposes a boundary.
- Optional `data.next` links to another doc in the same folder. Write a label that connects
  the last unresolved question to that doc. Without it, the last action opens Review.
  Keep each doc understandable if the reader opens it directly.
- `show` names one main exhibit. `more` lists optional exhibits disclosed by title. Use short,
  distinct titles. Keep material risks, constraints and decisions visible outside disclosures.
  Each referenced ID must belong to this doc and appear once in the journey. Unlisted figures
  stay in Read — unless linked from a `topology`'s `codeExhibit` or a `graph`/`states` node's
  `exhibit`, in which case Explore mounts that full-width code or diff inline beneath the diagram
  while keeping its original anchor in Read.
- `sources` lists one or more local heading anchors from `plan` without a leading #, or current
  round item IDs. Use ordinary exhibit sources for cross-document evidence. A question for
  exploration never creates a new decision. Only use `decisions` for documented open questions.
- Keep round item exhibits on their cards. Link to the item in `sources`. For tours, link each
  step's anchor for its full text, comment and Reviewed control. End with outstanding risks,
  decisions or gaps in coverage. Review opens the original queue and controls.

## Verify

Try the main interaction, open a supporting visual, follow a source and return with Explore.
Check Read against every chapter. Especially check negative cases, disputed recommendations,
out-of-scope work and the difference between observed and proposed behavior. Test the last
chapter's next link or Review button and confirm the Respond count stayed unchanged.

With no journey the page uses the section layout. An invalid or stale journey falls back to that
layout too. Check the build report and run `check`. Re-read the changed material, repair the
affected exhibits, revise the questions and remove the journey stamp only after verifying coverage.
