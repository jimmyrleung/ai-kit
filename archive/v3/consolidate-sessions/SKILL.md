---
name: consolidate-sessions
description: "Consolidate older /close sessions in a single weekly sessions folder. Use when the local repo's `sessions` folder grows too much."
---

# Consolidate sessions

## Goal

Consolidate sessions older than the current week (Sunday to Saturday) into a weekly sessions folder.

## Process

1. Run the bundled planner from the target repo root:
   ```powershell
   node C:/ai-kit/skills/consolidate-sessions/scripts/consolidate_sessions.mjs --plan
   ```
   It computes the current Sunday–Saturday week, groups older non-weekly session folders into `YYYYMMDD-YYYYMMDD_week` buckets, counts sessions and files, flags repeated skill draft names across weeks, and scans `wiki/`, `specs/`, and `INGEST.md` for inbound links to targeted session folders.

2. Present the plan (buckets, duplicate draft merge scope, and any inbound links) and wait for explicit user approval before writing.

3. Once approved, run the mechanical staging pass:
   ```powershell
   node C:/ai-kit/skills/consolidate-sessions/scripts/consolidate_sessions.mjs --apply --weeks <comma-separated-week-ids>
   ```
   This creates each weekly folder, builds reverse-chronological `LOGS.md`, copies `decisions/` verbatim, stages `skills/<slug>/SKILL.md` (preserving version collisions instead of overwriting), stages `long_term_memory/`, and copies extra artifacts under `artifacts/<slug>/` while keeping original session folders intact.

4. Synthesize each week's `SUMMARY.md`, split multi-item `long_term_memory.md` entries into individual `[slug]_memory.md` files where needed, merge only approved duplicate skill drafts, and update any broken inbound links in `wiki/`/`INGEST.md`.

5. Ask the user before deleting any original session folders, then display a summary of what was consolidated.

### Consolidation guidance

For each weekly folder:

1. Build a single `SUMMARY.md` to consolidate the week's session summaries.

2. Build a single `LOGS.md` that can be read as a timeline, but in this case from the most recent session to the oldest:

  ```markdown
  [most recent session]
  
  ---

  [session before the most recent]

  ---

  [...]

  ---

  [oldest session for the week]
  ```

3. For each `long_term_memory.md` file generated throughout the week, extract each memory into a separate `[slug]_memory.md` and add it to the `long_term_memory/` folder. `[slug]` is a meaningful name that helps identify the long term memory suggestion. The idea is that we can review each memory individually, one by one.

4. Add skill drafts into the `skills/[slug]/` folder, where `[slug]` is the meaningful name for the skill. Rename the `[skill_draft].md` to `SKILL.md` as it will have its own folder within `skills`.
   Match drafts by project and purpose. Check the session summaries for later evidence, proposed changes and conflicts. Read matching versions and merge only within the approved scope. Give distinct workflows separate slugs even if their names match. Update links in the weekly summary and logs. If a session outside the approved scope still links to an original, keep that target available.

5. Decisions generated throughout the week should be copied into `decisions/[decision].md` as is.

6. Any other files generated throughout the session should be copied into `artifacts/[slug]/` where `[slug]` is a meaningful name for the artifacts, and any references to it on `LOGS.md`, `SUMMARY.md`, etc. should be updated.
