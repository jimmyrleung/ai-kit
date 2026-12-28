# Work-PC Handoff — Path 2 Sync & Legacy `sessions/` Harvest

- **Created:** 2026-12-27
- **Status:** Completed on the Work PC on 2026-12-28. Skill sync is green and all 9 repositories are harvested. The repo table and results are in the private `~/.agents/memory/`. Reuse the steps below for a new machine.
- **Purpose:** Permanent, standalone handoff for bringing the Work PC into full **Path 2 (Zero-New-Software)** parity with the Personal PC and distilling legacy `sessions/` folders across work repositories. Kept outside `sessions/HANDOFF.md` so normal `/close` runs never overwrite it.
- **Prerequisite on Personal PC:** Commit and push the unstaged `2026-12-27` changes in `ai-kit` and `~/.agents` before starting on the Work PC.

---

## Hard Guardrails (Managed Work PC)

- **Zero new binaries, containers, daemons, or tunnels:** Stay 100% on plain Markdown + Git (Path 2).
- **Protect public `ai-kit/root/AGENTS.md`:** `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, and `~/.agents/AGENTS.md` are symlinks to `ai-kit/root/AGENTS.md`. Never put client names, internal URLs, or private repo names into `ai-kit`.
- **Leave Git changes unstaged:** Never run `git add`, `git commit`, or branch switches automatically.
- **Explicit approval before destructive actions:** Always ask before running `--prune`, `Remove-Item`, `rm`, or deleting any `sessions/` folder.
- **Safety hook:** If a local hook blocks an approved delete or restore, do not work around it. Give the owner the exact command to run.
- **Windows runtime note:** Default `python`/`py` may hit the Microsoft Store stub; use `uv run --no-project python` for Python 3.12+ scripts and `node` for `.mjs` scripts. If `uv` is not installed, do not install it. Run `py -0p` to find an installed Python 3.12+ and use that `python.exe` in place of `uv run --no-project python` in the commands below.

---

## Step 1 — Pull & Sync `ai-kit` and `~/.agents` on the Work PC

1. Pull latest changes in both `ai-kit` and `~/.agents`:
   ```powershell
   git -C <path-to-ai-kit> pull
   git -C "$HOME\.agents" pull
   ```
2. Preview skill and instruction sync from the `ai-kit` root:
   ```powershell
   uv run --no-project python sync-skills.py --dry-run
   uv run --no-project python sync-skills.py --dry-run --prune
   ```
3. After reviewing the dry-run output with the owner:
   - Refresh the Antigravity copy of `root/AGENTS.md` (`sync-skills.py --force` if `AGENTS.md` differs).
   - Prune retired skill junctions (`consolidate-sessions`, `tasks-breakdown`) via `sync-skills.py --prune --force` only after owner confirms the `--dry-run --prune` list.
4. Verify everything is green:
   ```powershell
   uv run --no-project python scripts/check_portability.py
   uv run --no-project python sync-skills.py --check
   node skills/improve/scripts/improve_queue.mjs audit
   ```
   Expected baseline: `21` live skills (`42` host links), `root/AGENTS.md` synced (`3` symlinks + `1` copy), `0` orphan junctions.
5. Check `~/.claude/skills/` and `~/.agents/skills/` for any unlinked non-`ai-kit` skill copies flagged by `improve_queue.mjs audit` and confirm with the owner whether to remove or keep them.

---

## Step 2 — Discover Work-PC Repositories with Legacy `sessions/`

Run this read-only PowerShell 5.1 scanner (add any work source roots such as `C:\repos`, `C:\src`, or `C:\work` to `$roots`):

```powershell
$roots = @($HOME)
$skip = @('AppData','Application Data','Cookies','Local Settings','My Documents','NetHood','PrintHood','Recent','SendTo','Start Menu','Templates','node_modules','.git','.cache','.cargo','.rustup','.npm','.nuget','.vscode','.vscode-shared','.cursor','.claude','.codex','.gemini','.orca','.local','OneDrive','Downloads','Documents','Pictures','Videos','Music')
$results = @()
function Scan-Dir([string]$dir, [int]$depth) {
  if ($depth -gt 4) { return }
  foreach ($it in (Get-ChildItem -LiteralPath $dir -Directory -Force -ErrorAction SilentlyContinue)) {
    if ($it.LinkType -or ($skip -contains $it.Name)) { continue }
    if ($it.Name -eq 'sessions') {
      $subs = Get-ChildItem -LiteralPath $it.FullName -Force -ErrorAction SilentlyContinue
      $allFiles = @(Get-ChildItem -LiteralPath $it.FullName -Recurse -File -ErrorAction SilentlyContinue)
      $isGit = Test-Path (Join-Path $dir '.git')
      $extHits = if ($isGit) { @(git -C $dir grep -l 'sessions/' -- ':!sessions/*' ':!raw/*' 2>$null).Count } else { -1 }
      $script:results += [pscustomobject]@{
        Repo = $dir
        Git = $isGit
        Raw = @($subs | Where-Object { $_.PSIsContainer -and $_.Name -match '^\d{8}(\d{6})?_' }).Count
        Tracked = if ($isGit) { @(git -C $dir ls-files -- sessions).Count } else { -1 }
        Weekly = @($subs | Where-Object { $_.PSIsContainer -and ($_.Name -match '^\d{4}-W\d{2}|week|^\d{4}-\d{2}-\d{2}_to_') }).Count
        Handoff = Test-Path (Join-Path $it.FullName 'HANDOFF.md')
        Files = $allFiles.Count
        Dec = @($allFiles | Where-Object { $_.Directory.Name -eq 'decisions' }).Count
        LTM = @($allFiles | Where-Object { $_.Name -eq 'long_term_memory.md' }).Count
        Skills = @($allFiles | Where-Object { $_.Directory.Name -eq 'skills' }).Count
        ExtRefs = $extHits
      }
    } else { Scan-Dir $it.FullName ($depth + 1) }
  }
}
foreach ($r in $roots) { if (Test-Path $r) { Scan-Dir $r 0 } }
$results | Sort-Object Files | Format-Table -AutoSize | Out-String -Width 300
```

---

## Step 3 — Classify Discovered Repos Into Strict Tiers (Tier 3 MUST Run Last)

Save the discovered Work-PC repo table inside the private `~/.agents/memory/` directory (never inside public `ai-kit`) using these exact tiers and order:

1. **Tier 1 — Quick Wins (Execute First):** Small repos (`1–8` raw session folders) and any Non-Git directories. Flag every Non-Git directory, and every Git repo where `Tracked` is lower than `Files`, because `git log` cannot recover those files. Many repos ignore `sessions/`.
2. **Tier 2 — Standard App / Service Repos (Execute Second):** Larger Git-backed code repositories with low-to-moderate external `sessions/` references (`docs/` already present → merge into existing folder layout).
3. **Tier 3 — Knowledge Bases / LLM-Wiki Vaults (HARD GATE: EXECUTE LAST):** Any repo with a `wiki/` directory or heavy external citations to `sessions/`.
   - **Precondition:** Finish all Tier 1 and Tier 2 repos first (unless explicitly waived by the owner).
   - **KB Safety Protocol:** Never touch ingested `raw/` or generated `wiki/` subdirectories directly; run baseline KB `LINT` first; classify every `wiki/` reference as active provenance vs. stale pointer vs. prose; verify `0` newly broken links via KB `LINT` before requesting deletion approval.
4. **Explicit Skips:** Ignore ingested KB mirror subfolders (`raw/*/sessions`, `wiki/*/sessions`) and temporary E2E/scratch clones (harvest the canonical repo only).

---

## Step 4 — Execute the 5-Phase Harvest (One Repo at a Time)

Repeat this loop for each repository in Tier 1 → Tier 2 → Tier 3 order:

1. **Inventory & External-Link Scan (read-only):** Count raw and weekly folders under `<repo>/sessions/`. Run `git grep -n 'sessions/' -- ':!sessions/*' ':!raw/*'`.
2. **Read & Distill Into 4 Buckets:**
   - **Active decisions (`decisions/*.md`):** Drop superseded or point-in-time task notes; consolidate durable architectural choices into `docs/decisions/<topic>.md` (or the repo's existing ADR/KB folder).
   - **Durable gotchas (`long_term_memory.md` + `SUMMARY.md`):** Drop facts already reflected in code, `README.md`, or `AGENTS.md`; distill non-obvious pitfalls into `docs/gotchas/<topic>.md`.
   - **Skill drafts (`skills/*.md`):** Group overlapping drafts, drop obsolete/one-off drafts, and list only genuine reusable candidates (keep original versions until owner approves merges).
   - **Open state (`LOGS.md`):** Extract only the single newest still-open next step/blocker (if any) into fixed `sessions/HANDOFF.md`.
3. **Owner Harvest Plan Review (mandatory stop):** Present scanned counts, exact files to create/update, external links to rewrite, drafts to drop, and the exact delete list. Wait for owner approval.
4. **Apply Extractions & Fix External Links:** Write approved `docs/` files, `sessions/HANDOFF.md`, and link rewrites; verify `0` broken links (plus repo checks / KB `LINT`).
5. **Confirm & Delete Legacy Folders:** Only after explicit owner confirmation, delete the approved legacy `sessions/` subfolders. `git log -- sessions/` recovers only files that were committed. For ignored, untracked or Non-Git files, first make a copy outside the repo and compare it with the original. Leave all changes unstaged for manual review and commit.
