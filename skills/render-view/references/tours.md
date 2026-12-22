# Implementation tours — a change set as a page

A tour doc explains finished work step by step, in dependency order, with the real diffs beside each
step. The originating implementation or review session owns the document and its discussion.
Use `render-view` to illustrate and build the page.

Build it with the doc path: `render_view.py build <spec>/tour_<YYYY-MM-DD>.md`. The script reads the
repositories from the doc itself, so no `--repo` is needed.

## The doc

```markdown
# Tour — invoice reminders (2026-10-22)

## Change set

| Prefix | Repo | Base | Head |
|---|---|---|---|
| `app:` | `~/code/billing` | main | working tree |
| `tests:` | `~/code/billing-tests` | main | feature/reminders |

## Roadmap

| Step | Layer | Why this order |
|---|---|---|
| S1 | Store reads | The job depends on them. |
| S2 | Job loop | Uses S1's `statusOf`. |

## S1 — Store reads

**Why:** KD1 needs a single-row status read.
**Notice:** the small-amount filter is in SQL (`app:src/store/InvoiceStore.ts:3`).
**Not done:** no index on `status`; the table is small (inferred).
**Verified / inferred:** read the code; the store tests ran green.
```

- **Change set:** one row per repository. `Base` is a branch or commit; the diff starts at its merge base
  with the head, so later commits on the base do not show. `Head` is `working tree` (the default:
  committed, unstaged and untracked changes) or a ref. `Prefix` lets the doc cite `app:path/File.ts:12`.
- **Steps:** `## S<n> — <layer>` headings, in dependency order. Each states why, what to notice, what
  was deliberately not done and why, and which claims are verified versus inferred. Cite every claim as
  `` `prefix:path:line` ``; cited paths link to the editor and count as covered.
- Spec IDs (`D4`, `T11`, `R-1`) link when the tour sits in the spec folder that defines them.

## Order of work

1. Write the title and the change-set table.
2. `render_view.py plan <tour>` lists every changed file by repository and folder, with +/−
   (`--all` lists each file). Read the load-bearing files before writing a step about them.
3. Write the roadmap and the steps. Tests either get their own step or ride with the layer they cover.
   Close with a `## Not toured` section that names what the steps skip and why (generated files, fixtures,
   renames).
4. Draw 1–3 exhibits per step, anchored to the step heading (see below), then build.
5. Check the generated coverage panel under Change set: "Not in any step" must match `## Not toured`.

## What you draw per step

- `diff` with only `path`: the change-set range for that file (an untracked file shows as all new).
  Narrow it with `lines` (new-side line numbers) to the load-bearing hunk; keep each under ~80 lines.
- `code` with `pins` for the lines the step's "Notice" points at.
- Use a numbered `sequence` when order matters or a `graph` for changed dependencies. A graph node's
  `exhibit` can open the corresponding diff by ID. Give each step its own concise explanation and
  use `refs` for the exact requirements or decisions. Keep the actual code evidence available.

## What the page adds

- The coverage panel, from git: every changed file per repository and folder, with its status, +/−, and
  the steps that cite it (text or exhibits), plus a "Not in any step" filter.
- Per step: previous and next links, Reviewed (kept in the reader's browser), and Comment.
- For large changes, [compose Explore](journeys.md) around behaviors and risks. Link each chapter
  to its step for comments and the Reviewed control. Keep coverage gaps visible. Without a journey,
  Explore offers a clickable roadmap across steps. Review lists remaining steps and comments.
  Only the Reviewed control changes progress.
- `render_view.py check <tour>` reports code changed since the build (any repository), as well as stale
  exhibits.

## What comes back

```markdown
## Tour — invoice reminders (2026-10-22) — progress
Reviewed: S1, S2 (2 of 5).
Not reviewed yet: S3, S4, S5.

## Comments
- **tour_2026-10-22.md § S2 — Job loop** (`tour_2026-10-22.md#s2--job-loop`)
  > Why log skipped invoices at all?
```

Return the block to the originating session. Treat Reviewed as reading progress only. Answer
questions against the cited code. Confirm the scope of any ambiguous change request before
editing. A comment alone grants no approval to implement a change. Rebuild after source changes.
