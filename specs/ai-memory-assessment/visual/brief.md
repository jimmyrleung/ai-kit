# Brief — Evolving the Feedback Framework with `ai-memory`

> Step: done · 2026-12-26 (updated 2026-12-27 — Path 2 Adopted & Implemented across `ai-kit` and `~/.agents`)
>
> Confirmed by owner: output path `specs/ai-memory-assessment/visual/`, build 2–3 distinct HTML pilots first, primary use Decide + Day-14 reference, opening language `en-US` (final document ships complete `en-US` + `pt-BR` and Auto/Light/Dark themes).

## Purpose

- Primary use: **Decide** (compare Keep Manual vs Replace vs Two-Plane Hybrid + phased anti-overengineering scope) and **Day-14 lookup reference** (4-host topology, Windows/Docker/Orca/symlink guardrails, commands, and gotchas).
- After reading, the reader can: decide whether and how to adopt `akitaonrails/ai-memory` alongside `ai-kit`, avoid the public-repo symlink leak and Windows unsigned-binary traps, and run a safe Phase 0 zero-LLM pilot across Claude Code, Codex, and Antigravity CLI.
- The reader's question: *"Should I evolve my `/close` + `/improve` feedback framework into something like `ai-memory`, and how does that fit my 23 `ai-kit` skills and four local agent homes?"*
- The answer in one sentence: **Do not replace `/improve` and do not rebuild `ai-memory` — run `ai-memory` as the automatic operational memory plane and keep a slimmed `/close` + `/improve` + `render-view` as the human-gated skill and `AGENTS.md` governance plane.**
- What is NOT in the code (non-code reality & gotchas):
  - `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, and `~/.agents/AGENTS.md` are symlinks straight into public `ai-kit/root/AGENTS.md` — running `ai-memory install-instructions` or `profile apply` writes directly into the public Git repo.
  - Native Windows `ai-memory.exe` is `Experimental` and unsigned through v3.8.3 (SignPath pending `#2772`) — Windows Smart App Control (`0xC0E90002`) or behavior-based AV can block or quarantine it; Docker Desktop (already installed) avoids the Windows service trap.
  - `~/.orca/agent-hooks/` is already wired across Claude Code (16 events), Codex (9 events), and Antigravity (4 events + title), so `ai-memory` hooks stack beside Orca and require Codex `/hooks` trust approval.
  - Antigravity CLI has no native `SessionEnd` hook — handoffs rely on `Stop` turn-checkpoints (10-min idle visibility), `finalize-session --agent antigravity-cli`, or `ai-memory run antigravity`.
  - `ai-memory` auto-improve defaults to `require_approval = false` when an LLM provider is configured, and its `AGENTS.md` rule-promotion design (`design-rules-promotion.md`) is not yet implemented.
  - Managed work-PC EDR/SecOps constraint: `ai-memory` is not approved corporate software (unsigned `ai-memory.exe`, unapproved Docker Hub image, or external VPS/tunnel would trigger alerts), so **Path 2 (Zero-New-Software Evolution of `ai-kit`)** provides a plain Markdown + Git alternative (including a reusable 5-phase one-off full `sessions/` harvest & cleanup before archiving `consolidate-sessions`).

## Reader

- Who they are, and which terms they already know: Principal/senior engineer and owner of `ai-kit`, running Claude Code, Codex CLI, and Antigravity CLI daily on native Windows. Knows MCP, hooks, SQLite FTS5, NTFS junctions/symlinks, Docker, and Git well; new to `ai-memory`'s specific internal mechanisms (`observation_stream`, OKF v0.3, `trust_class`, `profile/`, managed workstreams, RRF fusion).
- Visual artifacts, tools and languages they use every day: Layered architecture strata, topology/wiring schematics, wrong-vs-right config cutaways, animated sequence traces, decision matrices, PowerShell/CLI snippets, English + Brazilian Portuguese.
- What they get wrong or worry about: Overengineering a new daemon when simpler tools suffice; silent mutation of `root/AGENTS.md` or leaking private habits into public `ai-kit`; breaking existing Orca hooks or bloating agent context windows with 27 MCP tools + 7 extra skills.
- When, where and how long they read: First read ~10–15 minutes offline in a local browser on laptop (`1366×768`) or desktop (`1920×1080`) to make the go/no-go decision; Day-14 return <60 seconds via `Ctrl+F` or sticky nav to look up Phase 0–2 commands, Windows gotchas, or host wiring differences.

## Running example

- Case: **A real two-part engineering day across harnesses:** (1) You finish an architecture decision in **Claude Code**, quit mid-task, and open **Codex CLI** (or **Antigravity CLI**) in the same repository needing the exact open context; (2) Across three sessions, a repo-local skill forces the agent to rewrite the same validation script from scratch three times.
- Results (verified against live data on 2026-12-26):
  - **Today (Manual):** Claude's 27 memory files, Codex's 2,603 threads (1.08 GB, 0 extracted memories), and Antigravity's 98 brain dirs stay siloed; `/close` depends on manual invocation and produced 1,305 mixed observations in 3 months (only 52 supported Round 1's 8 patches; 116 piled up in 6 days).
  - **`ai-memory` Alone:** Handoffs + `memory_query` (0.953 LongMemEval-S hit@5 zero-LLM, 7–10 ms p50) solve the Claude→Codex switch automatically, but `ai-memory` never patches `SKILL.md` files or governs `root/AGENTS.md`.
  - **Two-Plane Hybrid:** `ai-memory` handles automatic capture, handoff, and project wiki (`core` 12 MCP tools via Docker Desktop); slimmed `/close` + `/improve` + `render-view` handles only workflow/skill friction and owner-approved `ai-kit` patches.

## Content

- Must be in:
  1. Executive verdict & Two-Plane architecture mental model
  2. Audit of `ai-kit` (23 skills, `sync-skills.py`, `/close` + `/improve` + `render-view`, observed bottlenecks)
  3. Deep evaluation of `akitaonrails/ai-memory` v3.8.3 (architecture, zero-LLM path, auto-improve, cross-project profile, aging, security/anti-poisoning, honest limits)
  4. Audit of all 4 local agent homes (`~/.claude`, `~/.codex`, `~/.gemini`, `~/.agents`) including silos, Orca hooks, skill duplication, MCP split, and the `root/AGENTS.md` symlink hazard
  5. Anti-overengineering table (Adopt / Keep / Skip) & 3-way option comparison on the running case
  6. Phased rollout plan (Phase 0 zero-LLM Docker pilot → Phase 1 guardrailed smarts → Phase 2 slim `/close`, bridge `/improve`, local hygiene) + Windows/Antigravity/Orca gotchas lookup
  7. Searchable, category-filterable Glossary + inline term tooltips
- Key errors / gotchas to surface openly:
  - Symlink leak into public `ai-kit/root/AGENTS.md` (`install-instructions` / `profile apply` through `~/.claude/CLAUDE.md` or `~/.codex/AGENTS.md`)
  - Windows Smart App Control `0xC0E90002` / AV quarantine on unsigned `ai-memory.exe` (`HKCU\...\Run` logon entry)
  - Scheduled Task `Start-Process` silent-kill trap (`LastTaskResult = 0`, server killed when job object tears down)
  - Antigravity CLI missing native `SessionEnd` (10-min `Stop` checkpoint or `finalize-session --agent antigravity-cli`)
  - `auto_improve.require_approval` defaulting to `false` and `patchable_page_prefixes` omitting `decisions/` and `gotchas/`
  - Dual-hook stacking latency (`~/.orca/agent-hooks/` + `ai-memory hook`) and Codex `/hooks` trust hashes
- Terms for inline tooltips + searchable Glossary:
  - `RRF (Reciprocal Rank Fusion)` · Retrieval · Combines rankings from FTS5, entity matches, link neighbors, observation search, and optional vectors into one score without manual weight tuning.
  - `OKF v0.3 (Open Knowledge Format)` · Storage · Plain Markdown plus YAML frontmatter with one concept per file and no runtime lock-in; used as `ai-memory`'s native wiki format.
  - `Observation Stream` · Retrieval · Default-on FTS5 index over raw session observations that lifts a session page when its turns match; raises zero-LLM LongMemEval-S hit@5 from 0.666 to 0.953.
  - `Claim-Once Handoff` · Continuity · Typed session baton owned by one operator and consumed once at the next `SessionStart` so parallel agents do not collide.
  - `Managed Workstream` · Continuity · `ai-memory run <harness>` session wrapper carrying a portable server ledger plus an ephemeral local projection of the previous harness's native transcript.
  - `trust_class` · Security · Immutable origin label (`operator_authored`, `tool_result`, `model_generated`) that demotes tool output in ranking (0.85x) and blocks uncorroborated tool results from becoming `_rules/`.
  - `Core MCP Profile` · Integration · Trimmed 12-tool MCP surface (`--tool-profile core`, down from 27) that saves agent context tokens while keeping search, read/write, and handoffs.
  - `Cross-Project Profile` · Memory · Small stack-filtered digest (`<=3 KB`) of recurring habits harvested across >=2 projects and >=2 sessions, always ranked below repo `AGENTS.md`.
  - `NTFS Junction` · Windows · Windows directory link used by `sync-skills.py` so Claude Code and Codex share one canonical `ai-kit/skills/` tree (while Antigravity reads `skills.json`).
  - `Two-Plane Split` · Architecture · Separating automatic operational memory (`ai-memory`) from human-gated skill and instruction governance (`/improve` + `render-view`).
  - `ai-memory-wikisync` · Continuity · Standalone Cargo companion that performs two-way conflict-aware Markdown sync for allowlisted wiki families (`_rules`, `decisions`) between a local `ai-memory` server and a Git repository.
- Private information that must never appear: local Windows username (`C:\Users\...`), private repository/vault/client names, repo-local private skill names, credentials, tokens, emails, or personal GitHub remotes.

## Look and delivery

- Language that opens first: `en-US` (final document includes both `en-US` and `pt-BR`).
- Words kept in English inside `pt-BR`: `ai-kit`, `ai-memory`, `SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `MCP`, `FTS5`, `RRF`, `SQLite`, `Docker Desktop`, `WSL2`, `hook`, `symlink`, `junction`, `commit`, `patch`, `handoff`, `workstream`, `statusLine`, `Smart App Control`.
- Theme default: Auto (`system`), with Light and Dark switches always included.
- Visual direction: Study *Anatomia do Harness* and *Clean Architecture* (confirmed admired references from prior `ai-kit` sessions) alongside editorial decision dossiers and interactive workbench labs. Zero external fonts/CDNs.
- Delivery target: Local offline HTML file inside `specs/ai-memory-assessment/visual/index.html` (zero network requests).
- Target viewports: Laptop `1366×768`, desktop `1920×1080`, narrow/tablet `768px`, print (light mode).

## Facts

| Claim or number | Source and date checked | Real or illustrative |
| --- | --- | --- |
| 23 live `ai-kit` skills, 46 junctions, 3 root symlinks + 1 copy (`root/AGENTS.md` = 7,292 B) | `sync-skills.py --check`, `INVENTORY.md`, SHA-256 check · 2026-12-26 | Real |
| 17 unconsolidated session folders in `ai-kit/sessions/`, 0 weekly folders (14 w/ `long_term_memory.md`, 15 w/ `decisions/`, 7 w/ `skills/`) | `C:\ai-kit\sessions\` filesystem audit · 2026-12-26 | Real |
| 1,305 observations in `~/.agents/observations/` (Sep–Dec 2026: 87/524/330/364); 1,189 indexed; 116 unindexed; 52 supported 8 Round-1 patches | `~/.agents/observations/`, `20261220_observations.csv`, `REVIEW.md` · 2026-12-26 | Real |
| `ai-memory` v3.8.3 (commit `0ae52a5`): 11 crates + `evals`, 637 `.rs` files, ~808,703 lines (~179,906 prod + ~628,797 test), Rust 1.95+, `unsafe_code = "forbid"` | Upstream clone `Cargo.toml` + `crates/` count · 2026-12-26 | Real |
| LongMemEval-S v3.5.0 hit@5 = 0.953 zero-LLM (0.940 local vectors); coding-v1 p50 = 7–10 ms; 27 MCP tools / 12 `core` | `ai-memory` `docs/comparison.md`, `evals/README.md`, `crates/ai-memory-mcp/` · 2026-12-26 | Real |
| Native Windows `Experimental`, unsigned through v3.8.3 (`#2772`); WSL2, Claude Code, Codex, Antigravity CLI `Supported` | `ai-memory` `docs/support-matrix.md`, `docs/windows.md` · 2026-12-26 | Real |
| `~/.claude`: 16 Orca hooks, 47 skills (23 junctions + 24 AWS copies), 24 project dirs, 27 memory `.md` files (54 KB, 6 `MEMORY.md`), 143 cloud backups | Read-only `~/.claude` audit · 2026-12-26 | Real |
| `~/.codex`: standalone `0.180.0`, 9 Orca hooks, 2,603 threads, 2,445 spawn edges, 1.08 GB `thread_history_1.sqlite`, `memories_1.sqlite` = 0 outputs / 0 jobs | Read-only `~/.codex` + SQLite count audit · 2026-12-26 | Real |
| `~/.gemini`: 4 Orca hooks (`config/hooks.json`), 3 separate MCP configs, 98 brain dirs, 100 `conversation_summaries` (2.7 MB SQLite FTS) | Read-only `~/.gemini` + SQLite count audit · 2026-12-26 | Real |
| `~/.agents/memory/` & `learning/`: 0 records (README-only); `ownership/`: 3 ADRs (incl. parked `adr-0001-repo-memory-layer.md`) | Read-only `~/.agents` audit · 2026-12-26 | Real |
| Multi-PC sync: single server per `<data_dir>` rule; remote HTTPS/Cloudflare Tunnel (`docker/compose.tls.cloudflared.yml`); `ai-memory server add` fail-closed routing; `ai-memory-wikisync` allowlisted 2-way Markdown sync; `backup-agents`/`restore-agents` | `ai-memory` v3.8.3 `docs/deploy.md`, `docs/https-via-proxy.md`, `docs/marker-file.md`, `docs/design-backup-agent-assets.md`, `companions/ai-memory-wikisync/README.md` · 2026-12-27 | Real |
| Path 2 constraints: `node` is on default Windows `PATH` while `python`/`py` hits the Microsoft Store stub; `consolidate-sessions` targets weekly rollups with KB link preservation and D6 draft-version retention | Local PATH probe + `skills/consolidate-sessions/SKILL.md` · 2026-12-27 | Real |
| 2026-12-27 Path 2 completion baseline: **Option A (Path 2)** adopted & all 4 steps verified — `21` live `ai-kit` skills (`42` host junctions; `consolidate-sessions` & `tasks-breakdown` archived to `archive/v3/`), `root/AGENTS.md` = `7,223 B` (`168` lines, `sessions/HANDOFF.md` pickup rule), always-loaded = `16,349 B` (`improve_queue.mjs audit`), `18` `ai-kit/sessions/` folders (`83` files) harvested into `4` `docs/decisions/` + `2` `docs/gotchas/` + `sessions/HANDOFF.md`, `~/.agents/improvements/REJECTED.md` & `~/.agents/memory/profile.md` (`22` lines) created, `3` visual pilots deleted, `122` pending observations (`1,311` total) queued for next `/improve` round | `check_portability.py`, `sync-skills.py --check`, `improve_queue.mjs audit` & `pending` · 2026-12-27 | Real |

## References

| Page | What it does well for its reader | What we borrow |
| --- | --- | --- |
| Anatomia do Harness | Calm 16–17px reading scale, interactive map + 2-level inspector, synced transcript, inline tooltips + glossary | Coupled inspector depth toggle, calm scale, tooltip + searchable glossary pattern |
| Clean Architecture | Distinct color-coded strata, step-through flow paired with code/explanation, wrong-vs-right toggle | Layered architectural silhouettes, wrong-vs-right config cutaway |
| Red Blob Games (A*) | Side-by-side comparison on the exact same scenario so only real differences stand out | 3-way option comparator on the exact Claude→Codex + linter-rewrite running case |
| Josh Comeau / Sam Rose labs | Compact interactive toggles showing live cause-and-effect on limits/trade-offs | Anti-overengineering scope lab recalculating cost, context budget, and risk live |

## Content map (full final document)

| # | Phase / reader question | One-sentence idea | Visual / structure | Motion (only if earned) | Reader control | Optional depth |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Verdict & Two-Plane Model | Pair `ai-memory` (operational memory) with slimmed `ai-kit` (skill/rule governance). | 2.5D Strata Blueprint + coupled inspector + 4-metric evidence bar | None (static architecture) | Click stratum; Plain/Technical toggle | Confidence breakdown (92%) |
| 2 | Four Agent Homes Today | Three active CLIs accumulate gigabytes of isolated history while Orca hooks already span all three and global `AGENTS.md` symlinks point into public `ai-kit`. | Interactive 4-Host Wiring Topology + diagnostics matrix | None (static topology) | Filter layers (Memory Silos / Skill Drift / Symlink Hazard / Orca Hooks) | Full per-host file inventory |
| 3 | `ai-kit` vs `ai-memory` Deep Dive | `ai-kit` excels at human-gated prompt governance; `ai-memory` excels at zero-LLM capture, search, and handoffs — neither replaces the other. | 3-Way Running-Case Comparator + capability & limits table | Animated signal flow across Claude→Codex→`/improve` with persistent step rail | Switch option (Manual / `ai-memory` Only / Hybrid); Play/Pause/Step/Speed | `ai-memory` crate breakdown & benchmarks |
| 4 | Anti-Overengineering Scope & Guardrails | Start zero-LLM in Docker with 12 core MCP tools, block global symlink writes, and gate LLM auto-improve behind human approval. | Interactive Scope Lab + Wrong-vs-Right Symlink Cutaway | None (live reactive gauges) | Toggle optional features on/off; inspect risk/cost deltas | Full Adopt / Keep / Skip matrix |
| 5 | Phased Rollout, Multi-PC Sync, Path 2 & Windows Gotchas | Move safely from a reversible 1-week Phase 0 Docker pilot to Phase 2 slim `/close` + `/improve` bridge (with "Code / Hook Before Prose", "Replace, Don't Append", and pure-`fs` `improve_queue.mjs audit`), pick the right Personal/Work PC sync topology, or adopt Path 2 on managed work PCs. | Open Phase 0–2 timeline cards with copyable commands + Multi-PC 3-option table + 4-Step Path 2 cards (incl. 5-field YAML, 3 `/improve` anti-rot guardrails, 5-phase one-off harvest, and 2026-12-27 hygiene baseline) + Trade-Off banner + Symptom→Fix gotcha table (8 rows) | None (static handbook) | Copy command buttons; filter gotchas by host | Exact `.ai-memory.toml` & 5-field YAML snippets |
| 6 | Glossary | Plain-language reference for all 11 technical terms used across the assessment. | Searchable, category-filterable glossary grid synced with inline tooltips | None | Live search input + category pills | Links back to in-page context |

## Directions

| Pilot | Structural form | Signature diagrams & look | Best at | Trade-off | State |
| --- | --- | --- | --- | --- | --- |
| Pilot A (`pilot-a-atlas.html`) | Interactive Architecture Atlas | 2.5D Strata Blueprint + coupled Plain/Technical inspector, filterable 4-Host Wiring SVG, 3-Way Option Comparator · Warm Parchment / Deep Slate · Indigo + Teal + Amber | Grasping the full system topology fast and returning on Day 14 to inspect hosts and boundaries | Slightly more spatial exploration before reaching concrete rollout commands | Built |
| Pilot B (`pilot-b-dossier.html`) | Swiss Decision Monograph & Evidence Dossier | Verdict Ledger + Evidence Strip, Side-by-Side Wrong-vs-Right Symlink Cutaway, Animated Two-Plane Sequence Trace with clickable step rail · Crisp Paper / Graphite · Emerald + Crimson + Ochre | Fast, rigorous executive decision making with concrete config diffs and step-by-step causality | Less holistic spatial map of all four agent homes in one glance | Built |
| Pilot C (`pilot-c-fieldguide.html`) | Operational Field Guide & Rollout Lab | Interactive Anti-Overengineering Scope Lab (live cost/context/risk gauges), 4-Host Diagnostics Strip + Dual-Hook Schematic, Open Phase 0–2 Rollout Blueprint · Cool Mist / Carbon · Cobalt + Copper + Sage | Hands-on rollout planning, testing feature trade-offs, and Day-14 troubleshooting lookup | Leads with configuration controls rather than conceptual `ai-kit` vs `ai-memory` contrast | Built |

- Chosen: Pilot A shell (Warm Parchment / Deep Slate · Indigo + Teal + Amber · 2.5D Strata + Plain/Technical Inspector + 4-Host Wiring Topology + 3-Way Case Comparator) mixed with Pilot B's Wrong-vs-Right Symlink Cutaway + Animated Two-Plane Sequence Trace and Pilot C's Interactive Anti-Overengineering Scope Lab + Open Copyable Phase 0–2 Rollout Blueprint & Windows Gotchas · 2026-12-26 · "let's go with your recommendation"
- Not chosen, and why: Standalone Pilot B (narrower spatial view of all 4 homes) and standalone Pilot C (led with configuration toggles ahead of the core conceptual split); their strongest figures were folded directly into the chosen hybrid.

## Checks

| Check | Result |
| --- | --- |
| Pilot A Playwright (1366 & 1920, Light & Dark, reading-load, overflow, SVG bounds, console) | Pass · 16px body, 38px h1, 0 overflow, 0 errors, 0 ext reqs, 0 SVG clips |
| Pilot B Playwright (1366 & 1920, Light & Dark, reading-load, overflow, SVG bounds, console) | Pass · 16px body, 40px h1, 100w longest stretch, 0 overflow, 0 errors, 0 ext reqs, 0 SVG clips |
| Pilot C Playwright (1366 & 1920, Light & Dark, reading-load, overflow, SVG bounds, console) | Pass · 16px body, 36px h1, 0 overflow, 0 errors, 0 ext reqs, 0 SVG clips |
| Final `index.html` Playwright (`en-US` + `pt-BR`, Light & Dark, `1366x768`, `1920x1080`, `768x1024`, `reduced-motion`) | Pass · 16px body, 38px h1, 26px h2, 0 overflow, 0 nested `<details>`, 0 errors, 0 ext reqs, 0 SVG clips |
| `check-languages.js` + real click switch test | Pass · 368 bilingual pairs, 0 missing, 0 digit/code mismatches, 0px scroll jump on EN↔PT & Light↔Dark (including `#path2` anchor at 84px top offset), dynamic title/placeholder/step/popover synced |
| Fresh reader review (2 independent subagents: EN Light + PT-BR Dark recheck) | Pass after fixes · Caught & fixed: reduced-motion gauge transition, `<id>` escaping, tooltip link line break, EN/PT KPI number localization, 4-Host SVG legend, separated `.ai-memory.toml` vs PowerShell copy blocks, `.cmd-block code { white-space: pre; }` |

- Day-14 lookup test queries & right answers:
  1. Exact Windows Smart App Control error code & fix: `0xC0E90002` (unsigned `ai-memory.exe` through v3.8.3 / SignPath `#2772`) → run server in Docker Desktop, pass `--no-service`, or use WSL2 (`Supported`).
  2. Exact command to close an Antigravity CLI session immediately: `ai-memory finalize-session --agent antigravity-cli` (or launch via `ai-memory run antigravity`).
  3. Why global `ai-memory install-instructions` / `profile apply` must never be run: `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, and `~/.agents/AGENTS.md` symlink straight into public `ai-kit/root/AGENTS.md`, and `ai-memory` edits symlink targets in place.
  4. What `trust_class` does: immutable origin label (`operator_authored`, `tool_result`, `model_generated`) that demotes tool output (`0.85x`) and blocks uncorroborated tool results from becoming `_rules/`.
- Fresh reader situations & right answers:
  1. Mid-task Claude Code → Codex switch: Plane 1 (`ai-memory`) handles it via hooks + claim-once handoff (`ai-memory run codex`), no manual `/close` needed.
  2. Recurring skill defect (rewriting a linter 3 times): logged as workflow friction for Plane 2 (`/improve` + `render-view`) because `ai-memory` never edits `SKILL.md`.
  3. Enabling LLM `auto_improve` safely: set `require_approval = true`, expand `patchable_page_prefixes` to include `decisions/` and `gotchas/`, enable `builtin = "structure"` eval gate.
- Not checked: Live physical execution of `ai-memory` installation against the user's host (outside read-only assessment scope).
