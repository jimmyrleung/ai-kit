# Exhibits — the illustrations you draw

An exhibit is one JSON file in `<spec>/.views/exhibits/<id>.json`. The build script renders it with a
fixed component (HTML or inline SVG), places it at its anchor, and stamps it with the hash of its source
sections and, for `code` and `diff`, of the code it shows. You write data, never HTML or SVG.

## Choose what to draw

Choose the format that answers the reader's question fastest. For a [journey](journeys.md), choose
the opening visual with the first chapter's `show`. Keep figures anchored to the relevant evidence
in Read. For a section layout, use `top` for a flow, map or failure spanning the document. Give each
additional exhibit a distinct purpose. Prefer an existing table when it already answers the question.

| The section has… | Draw | Type |
|---|---|---|
| Alternatives or behavior before and after | Toggle between aligned differences | `compare` |
| Measurements in one unit | Filterable, sortable bars | `chart` |
| Input-dependent rules | Try the documented cases | `scenario` |
| A change in timing or policy affects two outcomes | Vary one condition on a shared three-stage timeline | `experiment` |
| Screens and actions | Click through a local preview | `wireframe` |
| Independent testable promises with no useful visual structure | Short checklist with evidence | `claims` |
| Parts that call or contain each other, with new / changed / shared parts | A selectable full-width dependency map whose nodes can open linked code or diffs inline | `graph` |
| A cross-layer runtime flow with branches, feature flags, state changes, or code sync | A 2D zoned canvas with animated packet travel, scenario/flag switcher, live state HUD, and optional synced code/diff | `topology` |
| An ordered exchange between parts (save flow, request, job tick) | A sequence diagram with travel motion, speed control, optional state HUD, and failure exits | `sequence` |
| A lifecycle or mode table whose transitions are spread through prose | A drawn state machine, optionally paired with an interactive multi-input `simulator` | `states` |
| Things that happen at set times (day 7, 24 h, a nightly run) | Numbered milestones | `timeline` |
| A claim that rests on existing code | The real lines from the repo, with pins | `code` |
| A change that already exists in git, or a proposed edit | A git-style diff | `diff` |
| A High risk, or a decision whose reason is non-obvious | A 3-step concrete failure walk (or a `sequence` with a struck line) | `walk` |
| A short ordered checklist with failure exits beside steps | Numbered steps and exits | `flow` |
| Files or components as a plain hierarchy | An indented tree with marks | `tree` |
| Questions the doc itself lists as open, with options | Decision forms with the doc's recommendation suggested | `decisions` |

Do not:

- restate a table that already reads well, or redraw an ASCII diagram unless the picture adds the
  missing exits, transitions or marks;
- invent decisions, options, numbers or behaviour the sources do not state. If you infer something, say
  "inferred" in a `detail` or the `caption`;
- use `decisions` for questions the doc records as answered;
- add a `diff` for a code block the spec already writes as `// before` … `// after`: the build renders
  those as diffs on its own.

## File shape

```json
{
  "id": "save-flow",
  "doc": "techspec.md",
  "anchor": "data-flow",
  "sources": ["data-flow", "key-decisions"],
  "type": "sequence",
  "title": "Save and continue, step by step",
  "caption": "Any failure stops the save and leaves no saved marker.",
  "data": {}
}
```

- `id`: kebab-case, unique; it is the file name without `.json`.
- `doc`: the doc file in the spec folder. Default: the main doc (`techspec.md` when present).
- `anchor`: the heading anchor the exhibit sits under, exactly as `render_view.py plan` lists it, or `top`
  for the start of the doc.
- `sources`: the anchors whose text the exhibit draws from. Default: `[anchor]` (`top` defaults to the
  whole doc, which goes stale on any edit, so list real sources for `top`). A source in another doc of the
  folder is `file.md#anchor` (or `file.md` for the whole doc).
- `item` instead of `anchor`: attaches the exhibit to a premise or item of a walkthrough round (`P1`,
  `D4`); see [rounds.md](rounds.md), which also defines the `decision` type.
- `stamp`: written by the build. Leave it out of a new file; delete it when you redraw.
- `title`, `caption`: optional, one line each. Text fields accept inline markdown (code, bold, links). The page
  draws each exhibit as a figure and writes a caption below it that starts with "Figure N." (counted per doc),
  then the `caption` text, then the sources.
- `refs` (inside items): IDs defined in the spec set (`RF1`, `UT-57`, `T6`), `#anchor` in the same doc,
  or `file.md#anchor`. Unresolved refs show in the build report.

## Experiment

Use an experiment when the reader can discover a difference by changing one condition. Keep three
stage labels and two comparison labels fixed. Give each case its own three states, two results and
a short reason. The optional event sits after stage 1 or 2. Keep labels short. Supply an explicit
outcome for each side, including uncertainty. Cite evidence and identify hypothetical cases in
the caption. Use a regular scenario for a single rule or a sequence for a longer exchange.

```json
{
  "prompt": "When does the customer pay?",
  "stages": ["Batch", "Recheck", "Send decision"],
  "compare": ["Batch only", "With recheck"],
  "cases": [
    {
      "label": "Before recheck", "event": "Paid", "after": 1,
      "states": ["Unpaid", "Paid", "Skip"],
      "results": [{"text": "Sent", "tone": "risk"}, {"text": "Skipped", "tone": "ok"}],
      "why": "The second read sees the payment. Try moving it later."
    },
    {
      "label": "After recheck", "event": "Paid", "after": 2,
      "states": ["Unpaid", "Unpaid", "Send possible"],
      "results": [{"text": "Sent", "tone": "risk"}, {"text": "Still possible", "tone": "warn"}],
      "why": "Both reads saw an unpaid invoice. Check what protects the final handoff."
    }
  ]
}
```

Use this shape inside `data`. Selectors only change the example. For a decision round, place
the experiment on a document heading, then include the affected item IDs in the journey chapter's
`sources`. The reader can follow the resulting links to answer the original cards.

## Disclosure and navigation

Without a journey, Explore folds the direct markdown under a heading with a current visual. The next heading starts its
own scope. At `top`, only the introduction folds. Review the source for material readers must see
before acting. Set top-level `"fold": false` to keep it visible. A lone checklist, code excerpt or diff
keeps its accompanying prose by default (`"fold": true` opts in). Read expands these disclosures.
Existing section links, comments and Respond still use the same markdown anchors.

Use short titles that name different questions. The page creates an overview of multiple visuals,
a jump menu on longer pages, and an Expand control for focused inspection. Keep detailed source
locations in `sources` and `refs` instead of copying them into titles or captions.

## Diagrams

Diagrams are laid out on a grid you give: `grid` is a list of rows, each a list of ids or `null` for an
empty cell. Put the main path on the top row and branches below it; ids missing from the grid are placed
after it. Keep labels short (a few words) and diagrams small (about 8 states or 12 nodes).

`states`: `initial` is the start state (default: the first); `final` marks a state with no way out; optional
`tone` (`ok`, `warn`, `risk`, `info`, `neutral`) tints a state box. Each `detail` shows in the inspector and in
Read notes. Select a state or follow its outgoing event buttons. Reset returns to `initial`. Every transition
must name existing states. In both `states` and `graph`, a node can carry `detail`, `refs`, and `exhibit`
(the ID of a separate exhibit, e.g. a real `code` or `diff`). In a guided Explore view, selecting a node
with an unslotted `exhibit` mounts that full-width code or diff directly below the diagram; in Read mode
it stays a jump link. Include the sections supporting those details in `sources` as well.

Add an optional `simulator` inside `states` `data` when multiple inputs determine the active state:

- `inputs`: list of `{ "id", "label", "options": [{"value", "label"}, ...] }` (at least two options each).
- `rules`: ordered first-match-wins list of `{ "when": {inputId: value}, "state": stateId, "why": "...", "badge"?, "tone"?, "fields"?: [{"label", "value", "tone"?}], "refs"? }`. Omitted keys in `when` match any value; rules must cover every documented input combination. Changing inputs updates the outcome/rule panels and lights up the matching state in the diagram above.

```json
{ "initial": "queued", "grid": [["queued", "sending", "sent"], [null, "failed", null]],
  "states": [
    { "id": "queued", "tone": "neutral", "detail": "Picked by the 09:00 run." },
    { "id": "sending", "tone": "info" },
    { "id": "failed", "tone": "risk" },
    { "id": "sent", "tone": "ok", "final": true }
  ],
  "transitions": [
    { "from": "queued", "to": "sending", "label": "still unpaid" },
    { "from": "sending", "to": "sent", "label": "ok" },
    { "from": "sending", "to": "failed", "label": "bounced" },
    { "from": "failed", "to": "sending", "label": "retry once" }
  ] }
```

`graph`: `mark` is `new`, `changed`, `shared` (changed and used elsewhere), `removed`, or `same`; `sub` is a
second line under the label; optional `initial` preselects a node on load (useful when nodes link to `code` or
`diff` exhibits via `exhibit`). Nodes carrying an `exhibit` show a corner dot. Edges from a row to a lower row
draw as elbows, so a top-down grid reads as a tree. `dashed: true` for optional or async links. Use
prerequisite → dependent edges for task roadmaps, include task IDs as refs and put status in `sub`.

```json
{ "initial": "store", "grid": [[null, "job", null], ["store", "mailer", "log"]],
  "nodes": [
    { "id": "job", "label": "ReminderJob", "sub": "daily batch", "mark": "new" },
    { "id": "store", "label": "InvoiceStore", "sub": "dueForReminder()", "mark": "changed", "exhibit": "store-diff" },
    { "id": "mailer", "label": "Mailer", "mark": "same" },
    { "id": "log", "label": "reminder_log", "sub": "new table", "mark": "new" }
  ],
  "edges": [ { "from": "job", "to": "store" }, { "from": "job", "to": "mailer" }, { "from": "job", "to": "log" } ] }
```

`topology`: a 2D zoned flow workbench. Columns are laid out left-to-right from `zones` (`tone`: `ui`, `state`,
`api`, `shared`, `neutral`) with `nodes` stacked inside their zone (`id`, `zone`, `label`, optional `sub`,
`mark`, `detail`, `refs`, `exhibit`). Supply either `steps` or multiple `scenarios` (`id`, `label`, `steps`,
optional `offSteps` paired with top-level `toggle: {"label": "...", "default": true}`). Each step has `from`,
`to`, `label`, optional `detail`, `kind` (`call`, `reply`, `lost`, `fail`), `tone` (`ok`, `warn`, `risk`,
`info`), `state` (key/value map for the horizontal Live State HUD below the canvas; values can be strings or
`{"value": "...", "tone": "ok|risk|warn|info|chg"}`), `lines` (highlighted line numbers in `codeExhibit`),
`pin` (`{"tone"?, "title"?, "text"}` inserted inline under those lines), and `refs`. Optional `codeExhibit`
names a `code` or `diff` exhibit in the same doc; in guided Explore mode it mounts full-width below the step
rail and stays synced to the active step.

```json
{
  "zones": [
    { "id": "ui", "label": "UI Layer", "tone": "ui" },
    { "id": "state", "label": "Client State", "tone": "state" },
    { "id": "api", "label": "Remote APIs", "tone": "api" }
  ],
  "nodes": [
    { "id": "form", "zone": "ui", "label": "CheckoutContainer", "sub": "handleSave()" },
    { "id": "slice", "zone": "state", "label": "checkoutSlice", "sub": "Redux + refs" },
    { "id": "sms", "zone": "api", "label": "Braze SMS", "sub": "updatePhone" }
  ],
  "codeExhibit": "save-diff",
  "toggle": { "label": "SMS reconciliation ref", "default": true },
  "scenarios": [
    {
      "id": "sms-fail",
      "label": "SMS fails, then retry",
      "steps": [
        { "from": "form", "to": "sms", "label": "POST SMS", "tone": "risk", "kind": "fail",
          "detail": "First save fails; ref marks reconciliation pending.",
          "state": { "smsPending": { "value": "true", "tone": "warn" } },
          "lines": "430-440",
          "pin": { "tone": "risk", "title": "Flag kept", "text": "Keeps retry armed even without edits." } }
      ],
      "offSteps": [
        { "from": "form", "to": "sms", "label": "POST SMS", "tone": "risk", "kind": "fail",
          "detail": "Without the ref, retry skips SMS and leaves drift.",
          "state": { "smsPending": { "value": "lost", "tone": "risk" } } }
      ]
    }
  ]
}
```

`sequence`: a step is a message (`from`, `to`, `text`), a `note` (with `over`: participant ids), or a
`divider`. Message `kind` is `call` (default), `reply` (dashed) or `lost` (ends in ✕). `mark` is `new`
(green, and its text starts with "+") or `removed` (red, struck). `fail` on a message or note writes its
failure exit in the right column. Optional `state` on steps renders a horizontal Live State HUD beneath the
diagram. Each message or note gets a numbered marker, animated packet travel, playback speed control, and a
permanent row. Add a short `detail` for the consequence and `refs` for evidence. Dividers group steps without
taking a number. Use separate `topology` scenarios or walks for mutually exclusive branches.

```json
{ "participants": [ { "id": "job", "label": "ReminderJob" }, { "id": "db", "label": "Invoices" }, { "id": "mail", "label": "Mailer" } ],
  "steps": [
    { "from": "job", "to": "db", "text": "read batch" },
    { "divider": "per invoice" },
    { "from": "job", "to": "db", "text": "re-read status", "mark": "new" },
    { "note": "Paid or Void: skip", "over": ["job"] },
    { "from": "job", "to": "mail", "text": "send reminder", "fail": "bounce: log failed, retry once" }
  ] }
```

## Folded source text

A `<details>` block in the Markdown, with its `<summary>` on its own line, stays closed in Read until the
reader opens it. Links into it and printing open it. Use Markdown inside it, but no headings.

## Code

Code exhibits need `build --repo <code root>`. Paths use the spec's own spelling; a `| Prefix | Path |`
table in the docs is applied (`BL/…`). They go stale when the code they show changes.

`code`: real lines from the working tree, or from `ref` (any commit or branch). `highlight` takes line
numbers and ranges (`"112,118-120"`); `pins` attach a note under a line (`tone`: `info`, `ok`, `warn`,
`risk`). At most 60 lines.

```json
{ "path": "BL/invoices/InvoiceStore.ts", "lines": "110-124", "highlight": "118",
  "pins": [ { "line": 118, "tone": "ok", "title": "Re-read", "text": "The status is read again just before each send." } ] }
```

`diff` from git: `base` and optional `head` (default: the working tree), any git ref such as a merge and
its first parent (`abc123^1` → `abc123`). `lines` keeps only the rows around those new-side lines;
`context` is 0–12 (default 3); optional `pins` attach inline callouts beneath new-side line numbers (`line`,
`tone`, `title`, `text`). Use it to show what actually shipped, or how code drifted from the spec.

```json
{ "path": "BL/reminders/ReminderJob.ts", "base": "abc123^1", "head": "abc123", "lines": "40-90" }
```

`diff` from text, for a change that does not exist yet (no repo needed):

```json
{ "lang": "ts", "label": "proposed retry", "before": "send(email)", "after": "await send(email)\nif (bounced) retryOnce(email)" }
```

## Other types

`claims`: each claim is a sentence that can be true or false, 20 words at most.

```json
{ "items": [ { "text": "A customer with an unpaid invoice gets an email on day 7 and day 14.", "refs": ["RF1", "UT-02"] } ] }
```

`walk` is a failure replay, typically three steps. Mark the wrong outcome and explain the
mitigation in `outcome`. The same contract works in a decision card's `walk`.

Walks, sequences, flows and timelines keep **every numbered step visible**. Clicking a marker or row
seeks and pauses. The page opens on the complete picture. Write labels and details so a reader can
learn everything without pressing Play. A walk's optional `lanes` compare events at the same instant.
Use one short label or null per step in every lane. An event can also be an object with `label`,
`icon` (dot, document, read, check, stop, clock, mail) and optional `tone` (ok, risk).
When the source gives elapsed times, supply `when` and numeric `seconds` at each step starting at
zero and strictly increasing. The player scales the total playback to 1–30 seconds. Omit `seconds`
for equal spacing or events too close together to label.

```json
{ "steps": [
  { "label": "Batch read", "seconds": 0, "when": "09:00:00", "text": "The job reads invoice #1042 as Sent." },
  { "label": "Payment", "seconds": 2, "when": "09:00:02", "text": "The customer pays; #1042 is Paid." },
  { "label": "Send", "seconds": 5, "when": "09:00:05", "text": "The job emails \"Your invoice is unpaid\".", "wrong": true }
], "lanes": [
  { "label": "Invoice", "events": ["Unpaid", {"label": "Paid", "icon": "check", "tone": "ok"}, null] },
  { "label": "As built", "events": ["Read", null, {"label": "Email sent", "icon": "mail", "tone": "risk"}] },
  { "label": "Proposed", "events": ["Read", null, "Skip email"] }
], "outcome": "The job re-reads the status before each send (D4)." }
```

`timeline`: points left to right; `tone` is `warn` (a bad or irreversible moment) or `ok`.

```json
{ "points": [ { "at": "Day 0", "label": "Sent" }, { "at": "Day 7", "label": "Reminder" },
  { "at": "Day 14", "label": "Overdue notice", "tone": "warn", "detail": "Late fee applies." } ] }
```

`flow`: `kind` is `step` (default), `key`, `new`, or `end`; `exit` is the failure branch beside the step.

```json
{ "steps": [ { "label": "Re-read the invoice status", "kind": "key", "exit": "Paid or Void: skip and log", "refs": ["#architecture"] } ] }
```

`tree`: nested `nodes` with `label`, `mark` (as in `graph`), optional `detail`, `refs` and `children`.

`decisions`: exactly one option per item has `"suggested": true` — the doc's recommendation.

```json
{ "items": [
  { "id": "Q2", "question": "Retry a bounced email once, one hour later?", "confidence": 80, "refs": ["R2"],
    "options": [
      { "value": "keep", "label": "Keep", "note": "one extra job path", "suggested": true },
      { "value": "remove", "label": "Remove", "note": "a bounce is logged as failed" }
    ] }
] }
```

The reader's choices come back in the Respond block as `→ **Label** \`value\`` with "kept as suggested",
"changed", or "not touched; default kept". Treat "not touched" as no answer for anything that matters.

## Comparisons, data and interactive examples

These controls only change the illustration. They never select a decision or change Respond.
Use the following shapes inside `data`. Supply only documented cases and screen transitions.
Any illustrative assumptions must be clearly labeled. Do not include scripts, expressions, remote
resources or working forms.

**compare** aligns alternatives by aspect. Both sides are visible initially.

```json
{ "before": "Batch", "after": "Recheck", "rows": [
  { "label": "Payment after batch read", "before": "Email sent", "after": "Skip", "refs": ["D1"] }
] }
```

An optional `"extra": "<heading>"` adds a third value column, for example the action that follows from
the two sides. Each row then carries its own `"extra"` text, or a list of texts to show one per line.

**chart** draws horizontal bars from zero. Use finite nonnegative numbers with one unit.
Supply measured values, without normalizing or inventing missing data.

```json
{ "unit": " ms", "bars": [{"label": "Batch read", "value": 420}, {"label": "Status checks", "value": 1260}] }
```

**scenario** lets readers try a discrete input and highlights the result. For two independent
inputs, add a `group` label and a group value to each case. Provide every combination exactly once.
Explore displays the selected outcome, Read displays every row. For incomplete combinations use
the single picker below with an explicit label per documented case. Never extrapolate missing rules.

```json
{ "group": "Day", "input": "Status", "cases": [
  { "group": "Day 7", "label": "Unpaid", "result": "Send reminder", "refs": ["R1"] },
  { "group": "Day 7", "label": "Paid", "result": "Skip", "refs": ["R2"] },
  { "group": "Day 14", "label": "Unpaid", "result": "Send overdue notice", "refs": ["R1"] },
  { "group": "Day 14", "label": "Paid", "result": "Skip", "refs": ["R2"] }
] }
```

```json
{ "input": "Day 7 status", "cases": [
  { "label": "Unpaid", "result": "Send reminder", "refs": ["R1"] },
  { "label": "Paid", "result": "Skip", "refs": ["R2"] }
] }
```

**wireframe** previews UI navigation. The optional `initial` defaults to the first screen. Each action
names a target screen in the same exhibit. Reset returns to the start. Each screen can have refs.

```json
{ "screens": [
  { "id": "preview", "title": "Reminder preview", "body": "Day 7", "actions": [{"label": "Check status", "to": "paid"}] },
  { "id": "paid", "title": "Payment received", "body": "No reminder will be sent." }
] }
```

## Redraw

`plan`, `build` and `check` mark an exhibit `stale` when a source section or the code it shows changed
since its stamp. Re-read what changed, rewrite the file without `stamp`, and rebuild. Delete exhibits
whose anchor no longer exists (`orphan`) or move them to the new anchor; fix `invalid` ones (a bad path,
ref or type) from the message the build prints.
