# Assessment: Evolving the Feedback Framework with `ai-memory`

**Date:** 2026-12-26 *(updated 2026-12-27 — **Path 2 Adopted & Implemented** across `ai-kit` and `~/.agents`)*  
**Scope:** (1) `ai-kit` skills and feedback framework, (2) `akitaonrails/ai-memory` (v3.8.3), (3) local coding-agent setups (`~/.claude`, `~/.codex`, `~/.agents`, `~/.gemini`), (4) architectural recommendation, and (5) **live implemented state & how the workflow works now**.  
**Hygiene note:** Written for a public repository. All local paths use `~/` notation; private repository names, credentials, and personal identifiers are omitted.

> **Decision & Status (2026-12-27): Adopted Option A — Path 2 (Zero-New-Software) across both Personal and Work PCs.** All 4 Path 2 steps were implemented and verified on `2026-12-27` (`21` live `ai-kit` skills, `root/AGENTS.md` `7,223 B`, `16,349 B` always-loaded, `18` legacy `ai-kit/sessions/` folders harvested into `docs/decisions/` + `docs/gotchas/` + `sessions/HANDOFF.md`, `consolidate-sessions` archived, `REJECTED.md` + `profile.md` created). See **[Section 6 — Implemented State & How It Works Now](#6-implemented-state--how-it-works-now-2026-12-27)** for the live daily/periodic/cross-PC workflow. The original `ai-memory` assessment and Phase 0–2 blueprint below remain preserved as an optional future Plane 1 upgrade path.

---

## Executive Verdict

**Recommendation: Do not replace your feedback framework with `ai-memory`, and do not rebuild `ai-memory` inside `ai-kit`. Pair them as two distinct planes.**

| Plane | Owner | Job | Cadence |
| --- | --- | --- | --- |
| **Operational Memory & Handoff Plane** | `ai-memory` (zero-LLM first, opt-in LLM later) | Silent cross-agent capture, searchable project wiki (`sessions/`, `decisions/`, `gotchas/`, `concepts/`, `procedures/`, `_rules/`), claim-once handoffs, cross-harness workstreams, cross-project defaults | Automatic, continuous |
| **Meta-Workflow & Skill Governance Plane** | Slimmed `ai-kit` (`/close` + `/improve` + `render-view` + `write-skills`) | Curating global `root/AGENTS.md`, refining the 23 `ai-kit` skills and repo-local skills, running owner-approved decision rounds, and verifying portability | Periodic, deliberate |

### Why this split wins

1. **Your real bottleneck is two different problems tangled into one manual ritual.** Today, `/close` handles both *session continuity / project knowledge* and *workflow friction logging*. That coupling produced 1,305 observation files in 3 months (only 52 of which supported the 8 applied skill/rule edits in Round 1), left 17 unconsolidated session folders in `ai-kit`, and failed to bridge three isolated agent silos (24 Claude project memory dirs, 2,603 Codex threads with 1.08 GB of history and 0 extracted memories, and 98 Antigravity brain dirs).
2. **`ai-memory` solves the operational plane at an engineering bar you should not re-implement.** It ships ~180k lines of production Rust (+ ~629k lines of tests) with a Git-versioned Markdown wiki as truth, a rebuildable SQLite FTS5/entity/graph/vector index, 0.953 LongMemEval-S hit@5 without an LLM, privacy sanitization, provenance trust classes, and first-party support for Claude Code, Codex, and Antigravity CLI.
3. **`ai-memory` does not replace `/improve`.** Its own documentation explicitly excludes `SKILL.md` governance ("`ai-memory`'s durable unit is the project wiki page, not a `SKILL.md` package"), and its `AGENTS.md` rule-promotion design (`design-rules-promotion.md`) is not yet implemented. Your `improve` → `render-view` → owner-approval → patch-receipt loop is already stronger for governing instructions and skills.
4. **Two critical local risks must be managed up front on Windows:**
   - **Symlink leak into public `ai-kit`:** `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, and `~/.agents/AGENTS.md` are symlinks straight to `ai-kit/root/AGENTS.md`. Running `ai-memory install-instructions` or `ai-memory profile apply` against those symlinks would write tool-specific blocks or personal habits directly into your public repository.
   - **Native Windows status & hook stacking:** Native `ai-memory.exe` is `Experimental` and unsigned through v3.8.3 (Smart App Control / AV quarantine risk), and all three of your active harnesses already run `~/.orca/agent-hooks/` on tool lifecycle events. Start with **Docker Desktop** for the server (already installed) and measure hook latency before adding optional features.
   - **Managed work-PC / unapproved-software fallback:** If a corporate work PC blocks unapproved binaries, Docker Hub images, or external tunnels under EDR/SecOps policy, see **[Section 4.5 — Path 2: Zero-New-Software Alternative](#45-path-2-zero-new-software-alternative-for-managed-work-pcs)** for a plain Markdown + Git evolution of `ai-kit` (including a one-off full `sessions/` harvest & cleanup before retiring `consolidate-sessions`) with zero new software on either PC.

---

## Confidence Assessment

> **Confidence 92%** — Covers the architecture audit of `ai-kit`, source-verified capabilities and limits of `ai-memory` v3.8.3 (commit `0ae52a5`), read-only inspection of `~/.claude`, `~/.codex`, `~/.agents`, and `~/.gemini`, and the hybrid recommendation.

| Factor | Weight | Score | Evidence |
| --- | --- | --- | --- |
| Documentation availability & clarity | 30% | 29/30 | Read live `ai-kit` skills, `sync-skills.py`, `feedback.md`, `~/.agents` records, and primary `ai-memory` v3.8.3 docs/source directly. |
| Similar patterns found | 25% | 24/25 | Cross-checked against your parked `adr-0001-repo-memory-layer.md`, Round 1 `REVIEW.md`, and `ai-memory`'s Hermes/OKF comparisons. |
| Understanding of data flow & dependencies | 20% | 18/20 | Verified symlinks, junctions, `skills.json`, SQLite row counts, and Orca hook wiring across all 4 roots; live dual-hook latency not yet benchmarked. |
| Complexity of requested change | 15% | 12/15 | Phased deployment touches 3 Windows harnesses, Docker/native runtime boundaries, and public-repo symlink hygiene. |
| Potential impact on other systems | 10% | 9/10 | Identified Orca hook coexistence, Antigravity `statusLine`, and `root/AGENTS.md` symlink exposure; Smart App Control state on this host not probed. |

- **Confident about:** The two-plane separation, the exact inventory of your four agent homes, `ai-memory`'s real capabilities vs. unimplemented designs, and the public-repo symlink hazard.
- **Assumption:** You run Claude Code, Codex, and Antigravity primarily as native Windows processes (verified on `PATH`) and want to keep `ai-kit` strictly public and client-free while keeping `~/.agents` private.
- **Remaining uncertainty:** (1) Whether Windows Smart App Control or corporate/endpoint AV on this machine blocks unsigned `ai-memory.exe` (affects whether `ai-memory run` native client works smoothly alongside Docker Desktop), and (2) real per-tool-call latency when stacking `ai-memory` hooks next to `~/.orca/agent-hooks/` on Windows.
- **Consequence if wrong:** If unsigned `ai-memory.exe` is blocked on Windows, native hooks and `ai-memory run` will fail until either WSL2 is used or `ai-memory` ships SignPath-signed releases (tracked upstream in `#2772`).

---

## 1. Assessment of `ai-kit` Skills and Feedback Framework

### 1.1 Live Catalog Overview

`ai-kit` v3 contains **23 canonical skills** under `skills/<name>/SKILL.md`, distributed from one source tree via `sync-skills.py` (1,414 lines of transactional Python with ownership tracking at `~/.claude/ownership/ai-kit-skill-sync.json`, preflight checks, and rollback).

| Group | Count | Skills | Role |
| --- | --- | --- | --- |
| Discovery, requirements & design | 5 | `lay-of-the-land`, `define-reqs`, `bug-investigation`, `create-implementation-plan`, `tasks-breakdown` | Pre-code scoping, diagnosis, specs, and ordered task sets |
| UI design | 1 | `ui-process` | Gated UI context, branding, design system, and component library |
| Implementation, review & QA | 3 | `implement-task`, `review-implementation`, `qa-execution` | Risk-tiered delivery, bounded review, and GO/NO-GO release checks |
| Repository & workflow docs | 4 | `docs-tasks-creator`, `document-workflow`, `update-workflow-docs`, `document-terraform` | Source-traced backend and Terraform documentation |
| Learning | 3 | `triage-learning-content`, `breakout-session`, `build-interactive-lessons` | Study triage, Socratic checks, and Playwright-verified HTML lessons |
| Visual docs & presentations | 2 | `create-visual-doc`, `create-visual-presentation` | Bilingual, dual-theme offline HTML guides and live decks |
| Review views | 1 | `render-view` | Offline interactive review pages for specs, rounds, and code tours |
| Lifecycle & feedback loop | 4 | `close`, `consolidate-sessions`, `improve`, `write-skills` | Session capture, weekly rollups, batch review, and skill authoring |

**Verification (`sync-skills.py --check`):** Passed cleanly — 23 canonical skills resolve through 46 NTFS junctions (`~/.claude/skills/` and `~/.agents/skills/`), 3 root-file symlinks and 1 byte-identical copy match `root/AGENTS.md` (7,292 bytes), and `~/.gemini/config/skills.json` registers `skills/`.

### 1.2 How the Feedback Framework Works Today

```mermaid
flowchart LR
  S["Active Session\n(Claude / Codex / Antigravity)"] -->|Manual trigger| C["/close"]
  C -->|"./sessions/<ts>/"| L["SUMMARY.md\nLOGS.md\nlong_term_memory.md\ndecisions/ · skills/"]
  C -->|"~/.agents/observations/"| O["1,305 Markdown notes"]
  L -->|Manual weekly trigger| CS["/consolidate-sessions\n(0 weekly runs in ai-kit)"]
  O -->|Periodic batch| I["/improve"]
  I -->|"CSV + BACKLOG + REVIEW"| RV["/render-view\n(interactive decision round)"]
  RV -->|Owner approval| A["Authorized Patches\n(ai-kit + private vaults)"]
  A -->|New/refactored skill| WS["/write-skills"]
```

### 1.3 Strengths Worth Keeping

1. **Governance over prompts and skills is genuinely strong.** Round 1 (`2026-12-20` to `2026-12-21`) converted 52 supporting observations into 8 surgical, high-confidence (95–99%) edits across `root/AGENTS.md`, 6 `ai-kit` skills, and repo-local skills, tracked with decision records and patch files under `~/.agents/improvements/applied/`.
2. **Clear human gate prevents instruction rot.** `improve` separates proposal wording (`Approved`) from live file edits (`Applied`) and host verification (`Verified`). Nothing mutates `AGENTS.md` or `SKILL.md` silently.
3. **Interactive owner review via `render-view`.** Reviewing 8 proposals with evidence exhibits in a single offline HTML page scales human judgment much better than raw terminal diffs.
4. **Thoughtful portability architecture.** `sync-skills.py`, `root/AGENTS.md` single-sourcing, and the `feedback.md` separation of recorder, store, and schema are clean engineering foundations.

### 1.4 Real Friction & Failure Modes (Observed in Live Data)

1. **100% manual capture loses context on abrupt endings.** `/close` requires explicit invocation at session end. Crashes, rate/quota limits, or context compaction drop everything that wasn't written down yet. Resuming requires manually naming a prior `LOGS.md`.
2. **Severe volume-to-signal bottleneck in observations.**
   - `1,305` observation files accumulated between `2026-09-20` and `2026-12-26` (87 in Sep, 524 in Oct, 330 in Nov, 364 in Dec).
   - Only **one** `/improve` round ran (`2026-12-20`), indexing 1,189 files; only **52 notes (4.4%)** supported the 8 applied changes.
   - In the 6 days since Dec 20, **116 new observations** already piled up unindexed (~19/day).
3. **Two unrelated jobs are overloaded into `/close` and `observations/`.** Recent observation files mix *meta-workflow friction* (e.g., rewriting the same script linter three times across sessions, or a skill step pausing unnecessarily under `/goal`) with *domain facts* (e.g., platform analytics definitions) and *project state*.
4. **No search or cross-agent recall.** `sessions/*/SUMMARY.md`, `long_term_memory.md`, `decisions/`, and `~/.agents/observations/` are unindexed Markdown files. An agent starting a new task cannot cheaply query past gotchas, decisions, or dead ends across sessions or harnesses.
5. **Spec-vs-practice drift:**
   - `skills/document-workflow/references/shared/feedback.md` defines a structured envelope (`record_id`, `execution_id`, 12 portable tags, `Disposition` column).
   - Real observations are free-form prose with mixed filename formats (`YYYY-MM-DD-slug.md` vs `YYYYMMDDHHMMSS_slug.md`), and `20261220_observations.csv` omits the `Disposition` column completely (`Observation,Candidate,ConfidencePct,Documentation30,...`).
6. **Maintenance debt in auxiliary layers:**
   - `ai-kit/sessions/` holds **17 raw session folders** (Sep 27 – Dec 24) and **0 weekly consolidated folders**, showing `consolidate-sessions` adds manual chore friction.
   - 14 of 17 `ai-kit` sessions left `long_term_memory.md` drafts waiting for manual promotion into `AGENTS.md` or rules.
   - `~/.agents/memory/` and `~/.agents/learning/` contain only placeholder `README.md` files (0 actual records).
   - Even your own parked ADR (`~/.agents/ownership/close-repo-memory/adr-0001-repo-memory-layer.md`) recognized this tension earlier: rules, handoffs, and observations have different lifecycles and cannot share one manual gate without causing either bloat or drop-offs.

---

## 2. Deep Technical Analysis of `akitaonrails/ai-memory`

Analyzed directly from upstream source (`v3.8.3`, commit `0ae52a5`, dated `2026-12-26`).

### 2.1 Architecture & Engineering Quality

- **Implementation:** Single self-contained Rust binary (Rust 1.95+, Edition 2024, `unsafe_code = "forbid"`, MIT license) spanning 11 workspace crates + an `evals` workspace member (`~808,703` total `.rs` lines across 637 files: `~179,906` production lines and `~628,797` test lines — a 3.5:1 test-to-code ratio).
- **Storage Model (File-First Truth + Derived Index):**
  - `wiki/`: Git-versioned plain Markdown + YAML frontmatter (native OKF v0.3 bundle, Obsidian/grep-ready, vendored `libgit2` with Git CLI fallback on Windows). **Source of truth.**
  - `db/`: Bundled SQLite (`rusqlite`, WAL mode, single-writer actor preventing lock contention and N+1 writes) storing FTS5 full-text indexes, entity index, typed link graph, session/observation ledgers, audit logs, and optional local vectors. Fully rebuildable via `ai-memory reindex`.
  - `raw/`: Immutable sanitized transcript segments for managed workstreams.
  - `models/`: Cached local Candle models (`all-MiniLM-L6-v2` embeddings; optional `hs-rerank-1` cross-encoder reranker).
- **MCP Surface:** 27 tools by default (`memory_query`, `memory_recent`, `memory_briefing`, `memory_write_page`, `memory_patch_page`, `memory_handoff_*`, `memory_auto_improve`, `memory_lint`, etc.), trimmable to **12 tools** via `--tool-profile core` to preserve agent context budget.

### 2.2 Core Capabilities That Directly Address Your Pain Points

| Capability | How `ai-memory` Implements It | Zero-LLM? | Relevance to Your Setup |
| --- | --- | --- | --- |
| **Silent lifecycle capture** | Native `ai-memory hook` commands on `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`, `SessionEnd`, etc. Local spool + idempotency keys + detached drain so hooks never block agent hot paths. | Yes | Eliminates manual `/close` capture tax and survives abrupt exits/compactions. |
| **Hybrid retrieval** | RRF fusion of SQLite FTS5 + entity match + link-neighbor walk + `observations_fts` stream + bounded authority weight (+ optional local vectors & reranker). Published v3.5.0 LongMemEval-S **hit@5 = 0.953 zero-LLM** (0.940 local vectors), coding-v1 p50 **7–10 ms**. | Yes | Makes past sessions, gotchas, and decisions immediately searchable across tools. |
| **Claim-once handoffs & managed workstreams** | Typed handoff batons claimed once at next `SessionStart`. `ai-memory run <harness>` carries portable server ledger + ephemeral local transcript projection (`AI_MEMORY_PREVIOUS_SESSION_HISTORY`) across Claude Code, Codex, and Antigravity. | Yes | Directly solves Claude ↔ Codex ↔ Antigravity silo fragmentation. |
| **Cross-project profile (`profile/`)** | Harvests standing user preferences from user prompts + curated pages across `≥2` projects & `≥2` sessions (or explicit "in all my projects"), injects a deterministic cached digest (`≤3 KB`) at session start, strictly below conversation > repo `AGENTS.md` > project memory. | Yes (opt-in LLM improves classify/merge) | Replaces empty `~/.agents/memory/` with evidence-backed personal defaults; supports per-repo opt-out (`contribute = false`). |
| **Auto-improvement loop** | Background scheduler reviews completed sessions (when LLM is configured), extracts `gotchas/`, `decisions/`, `concepts/`, `procedures/`, `_rules/` proposals with verbatim user-correction quotes, runs optional deterministic eval gate (`builtin = "structure"`), stages under `_pending/auto-improve/`. | No (LLM required) | Automates project-level knowledge extraction; supports `require_approval = true` or `require_approval_prefixes = ["_rules/"]`. |
| **Reversible memory aging** | Access-weighted retention, per-tier decay curves, extractive compaction (keeps identifiers/paths/errors, drops prose), DBSCAN cold-cluster dedup, similarity-band contradiction lint, plus opt-in idle LLM "dream" merge (off by default, R2-eval-gated). Supersede-not-delete (`restore-page`). | Yes (dream pass opt-in) | Prevents wiki rot and bloat without losing history. |
| **Security & anti-poisoning** | Loopback-only default, bearer token file (never written to harness configs), client-side `[capture] ignore_paths` / allowlist, immutable `trust_class` (`operator_authored` vs `tool_result` vs `model_generated`) with 0.85 retrieval demotion and ban on uncorroborated `tool_result` `_rules/`. | Yes | Strong defense against prompt injection in tool outputs becoming standing rules. |

### 2.3 Honest Limits, Blind Spots, and Friction Points

1. **It does NOT govern skills or `AGENTS.md` (by design).**
   - `docs/auto-improvement-loop.md` explicitly states: *"Do not copy Hermes' agent-local skill system directly. `ai-memory`'s durable unit is the project wiki page, not a `SKILL.md` package."*
   - `docs/design-rules-promotion.md` (command-driven promotion of `_rules/` into a capped ~15-rule `AGENTS.md` block) is **still an unimplemented design proposal**.
   - Auto-improve defaults to `require_approval = false` when an LLM provider is configured — a surprise if you expect human gating unless you explicitly set `require_approval = true` (or `require_approval_prefixes = ["_rules/", "procedures/"]`).
2. **Native Windows is officially `Experimental`.**
   - `ai-memory.exe` releases through v3.8.3 are **unsigned** (SignPath Foundation signing pending in `#2772`). Windows **Smart App Control** can block unsigned binaries (`0xC0E90002`), and behavior-based AV/EDR (e.g., Bitdefender) has quarantined `ai-memory.exe` when `setup` registers the `HKCU\...\Run` logon key.
   - `WSL2` is `Supported`, and **Docker Desktop + native client (Scenario B)** works cleanly when running the server in Docker while native Windows agents connect over `127.0.0.1:49374`.
   - Note: Native `ai-memory.exe hook` commands enforce `[capture] ignore_paths` client-side; legacy `.ps1`/`.sh` script fallbacks do **not**.
3. **Antigravity CLI has no native `SessionEnd` event.**
   - `ai-memory` works around this well via `Stop` turn-checkpoints (visible to new sessions after 10 minutes idle), `[sessions] idle_end_after_hours`, explicit `ai-memory finalize-session --agent antigravity-cli`, or launching via `ai-memory run antigravity`. Still, it is slightly less seamless than Claude Code (12 events) or Codex 0.145+ (native `SessionEnd`).
4. **Operational surface area & context overhead.**
   - Introduces a persistent local HTTP/MCP daemon (`127.0.0.1:49374`), config file (`config.toml`), data volume, 27 MCP tools (12 in `core` profile), and 7 bundled routing skills.
   - Its own docs note a minor discovery mismatch on Antigravity: `ai-memory` states Antigravity ignores `~/.agents/skills`, whereas live inspection confirms Antigravity CLI loads real (non-junction) directories from `~/.agents/skills/` alongside `~/.gemini/config/skills.json`.
   - `auto-improve` reviewer context defaults to reading full bodies only under `patchable_page_prefixes = ["_rules/", "procedures/"]` (and recency-ordered titles for other folders), which can cause duplicate proposals unless you expand `patchable_page_prefixes` to include `decisions/` and `gotchas/`.

---

## 3. Audit of Local Coding-Agent Setups

Inspected read-only on `2026-12-26` (all credential stores, OAuth files, and secret values skipped/redacted).

### 3.1 Cross-Host Comparison Matrix

| Dimension | `~/.claude` (Claude Code) | `~/.codex` (OpenAI Codex) | `~/.gemini` (Antigravity / Gemini CLI) | `~/.agents` (Shared Private Hub) |
| --- | --- | --- | --- | --- |
| **Runtime** | Native Windows (`~/.local/bin/claude.exe`) | Native Windows standalone `0.180.0` | Native Windows (`~/.local/bin/agy.exe`) | Private Git repo |
| **Global Instructions** | `CLAUDE.md` → **symlink** to `ai-kit/root/AGENTS.md` | `AGENTS.md` → **symlink** to `ai-kit/root/AGENTS.md` | `config/AGENTS.md` → **exact copy** (7,292 B) | `AGENTS.md` → **symlink** to `ai-kit/root/AGENTS.md` |
| **`ai-kit` Skills (23)** | 23 NTFS junctions | Via `~/.agents/skills/` | Via `config/skills.json` | 23 NTFS junctions |
| **AWS Skills (24)** | 24 **real copies** (duplicated) | Via `~/.agents/skills/` | Loaded from `~/.agents/skills/` | 24 **real copies** |
| **3rd-Party Skills (4)** | **Missing** | Via `~/.agents/skills/` | Manual-only (`disable-model-invocation`) | 4 real dirs (3 in `.skill-lock.json` + `teach`) |
| **Host Plugins / Extra** | `hyperframes` plugin, cloud `synced/` skills, stale `.trash/` | 12 bundled OpenAI plugins, `.system` skills | `swarm` plugin enabled | `.cursor/` (`impeccable` skill + `preToolUse` hook) |
| **Active Hooks** | **16 events** → `~/.orca/agent-hooks/orca-agent-hook.exe` + `ccstatusline` | **9 events** → `~/.orca/agent-hooks/codex-hook.cmd` (SHA-256 trusted) + `notify` | **4 events** (`config/hooks.json`) → `~/.orca/agent-hooks/antigravity-*.cmd` + `title` cmd (`statusLine` empty) | `.cursor/hooks.json` (`impeccable`) |
| **MCP Servers** | `mcp__pencil` allowed | DaVinci Resolve, remote MCP (`pencil`, `openbot_mlabs`, `computer_use` disabled) | Split across 3 files: `settings.json` (Pencil), `config/mcp_config.json` (DaVinci), `antigravity/mcp_config.json` (Pencil) | None |
| **Memory & History Silo** | 24 project dirs, 27 memory `.md` files (54 KB, 6 `MEMORY.md`), 143 `.cloud-memory-backups`, 745 KB `history.jsonl` | **2,603 threads**, **2,445 spawn edges**, **1.08 GB** `thread_history_1.sqlite`, 76 MB `logs_2.sqlite`, 4 goals, 1 paused automation — **`memories_1.sqlite`: 0 outputs / 0 jobs** | **98 brain dirs**, **100** `conversation_summaries` (2.7 MB SQLite FTS), 63 KB `history.jsonl` | **1,305 observations** (1,189 indexed, 116 pending), 1 improve round (8 applied), `memory/` & `learning/` empty, 3 ADRs in `ownership/` |

### 3.2 Five Structural Findings Across Your Agent Homes

1. **Massive cross-agent memory fragmentation — especially Codex's 1.08 GB dark archive.** You run three top-tier harnesses heavily on the same repositories, yet their context never crosses boundaries: Claude keeps 27 isolated memory files, Antigravity keeps 98 brain directories, and Codex has accumulated 2,603 threads (1.08 GB) with **zero** extracted native memories (`stage1_outputs = 0`).
2. **Critical public-repo symlink hazard (`root/AGENTS.md`).** Three of your four global instruction files (`~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, `~/.agents/AGENTS.md`) are symlinks into public `ai-kit/root/AGENTS.md`. Any tool that edits global instructions in place (such as `ai-memory install-instructions` or `ai-memory profile apply`) will mutate tracked files in your public repository unless deliberately isolated.
3. **Orca hooks are already wired everywhere.** `~/.orca/agent-hooks/` runs across Claude Code (16 events), Codex (9 events), and Antigravity (4 events + title). `ai-memory install-hooks` preserves third-party hooks and chains Antigravity's `statusLine` (which is currently empty on your machine), so coexistence is supported — **but** stacking two hook binaries on every `PreToolUse`/`PostToolUse` on native Windows warrants latency verification, and Codex requires trusting every new hook entry via `/hooks`.
4. **Skill and MCP drift outside `ai-kit`.** While `ai-kit`'s 23 skills stay cleanly synchronized via `sync-skills.py`, the 24 AWS skills are duplicated as full copies in both `~/.agents/skills/` and `~/.claude/skills/`, the 4 third-party skills exist only in `~/.agents/skills/` (missing from Claude Code), and MCP configs (Pencil, DaVinci Resolve) are duplicated inconsistently across 4+ config files.
5. **Windows toolchain readiness.** Docker Desktop, Git, Node.js, Cargo, and `uv`-managed Python 3.12 are all installed locally; default `python`/`py` hits the Microsoft Store stub; `scoop` is not installed; and WSL currently holds only the `docker-desktop` distro (no general-purpose Ubuntu/Linux distro).

---

## 4. Strategic Recommendation & Target Architecture

### 4.1 The Two-Plane Hybrid Architecture

```mermaid
flowchart TB
  subgraph Harnesses["Active Harnesses (Native Windows)"]
    CC["Claude Code\n(Orca + ai-memory hooks)"]
    CX["Codex CLI 0.180\n(Orca + ai-memory hooks)"]
    AG["Antigravity CLI\n(Orca + ai-memory hooks)"]
  end

  subgraph Plane1["Plane 1 · Operational Memory & Handoff (ai-memory)"]
    SRV["ai-memory Server\n(Docker Desktop 127.0.0.1:49374\n--mcp-tool-profile core)"]
    WIKI["Git-Backed Markdown Wiki\nsessions/ · decisions/ · gotchas/\nconcepts/ · procedures/ · _rules/ · profile/"]
    IDX["Rebuildable SQLite Index\nFTS5 + Entities + Graph + Local Vectors"]
    SRV <--> WIKI
    SRV <--> IDX
  end

  subgraph Plane2["Plane 2 · Meta-Workflow & Skill Governance (ai-kit + ~/.agents)"]
    OBS["~/.agents/observations/\n(Slimmed: skill/workflow friction ONLY)"]
    IMP["/improve\n(Reads friction notes + queries ai-memory\n_rules/, gotchas/, procedures/)"]
    RV["/render-view\n(Interactive Owner Decision Round)"]
    KIT["Public ai-kit + Private Repo Skills\nroot/AGENTS.md · 23 skills · sync-skills.py"]
    OBS --> IMP
    SRV -.->|"MCP query (_rules/, gotchas/)"| IMP
    IMP --> RV
    RV -->|Owner-approved patches| KIT
  end

  CC <-->|"Hooks + 12 core MCP tools"| SRV
  CX <-->|"Hooks + 12 core MCP tools"| SRV
  AG <-->|"Hooks + 12 core MCP tools"| SRV
  CC -.->|"Rare /close (friction only)"| OBS
  CX -.->|"Rare /close (friction only)"| OBS
  AG -.->|"Rare /close (friction only)"| OBS
```

### 4.2 Anti-Overengineering Audit (What to Adopt, Keep, and Skip)

| Component / Idea | Decision | Rationale (Performance, Maintainability, Security) |
| --- | --- | --- |
| `ai-memory` zero-LLM capture + FTS5/observation search + handoffs | **Adopt (Phase 0)** | Solves the 3-harness silo problem immediately at $0 API cost, ~10 ms retrieval, and zero automatic wiki rewrites. |
| `--mcp-tool-profile core` (12 tools instead of 27) | **Adopt (Phase 0)** | Protects LLM context budget and tool-selection accuracy across all 3 harnesses. |
| Docker Desktop server (`127.0.0.1:49374` + bearer token) | **Adopt (Phase 0)** | Avoids unsigned native Windows service/AV quarantine friction using Docker Desktop you already run. |
| Keep `/improve` + `render-view` + `write-skills` | **Keep** | Only system that governs `SKILL.md` quality, cross-repo patches, and capped `root/AGENTS.md` hygiene with human sign-off. |
| Slim `/close` to meta-workflow friction + optional milestone handoff | **Refactor (Phase 2)** | Cuts observation noise by ~80%+; stops duplicating session logs/decisions that `ai-memory` captures automatically. |
| `ai-memory` cross-project `profile/` with `share = "workspace"` + per-repo `contribute = false` | **Adopt selectively (Phase 1)** | Replaces empty `~/.agents/memory/` safely while isolating client/NDA repos and public `ai-kit`. |
| `ai-memory` `[auto_improve]` with `require_approval = true` + `builtin = "structure"` eval | **Adopt selectively (Phase 1)** | Adds automatic durable-page drafting while preserving your human-approval invariant; expand `patchable_page_prefixes` to include `decisions/` and `gotchas/`. |
| `ai-memory` LLM "dream" pass, belief-strength ranking, external rerankers, web management UI | **Skip for now** | Unnecessary complexity and API cost until zero-LLM + basic consolidation prove a concrete recall gap. |
| `ai-memory install-instructions` / `profile apply` against global symlinks | **Skip / Block** | Would write through symlinks straight into public `ai-kit/root/AGENTS.md`. Use project-level markers or a minimal non-private note only if consciously committed. |
| `ai-memory`'s 7 bundled Agent Skills in global roots | **Skip initially** | You already carry 47–51 skills per host; start with concise MCP tool descriptions (`core` profile) and add skills only if agents fail to query memory proactively. |
| `consolidate-sessions` skill | **Retire or archive (Phase 2)** | Unnecessary once `./sessions/` stops accumulating per-session handoff folders; keep archived for any legacy repos. |
| Rebuilding a custom memory daemon inside `ai-kit` | **Skip** | Massive maintenance burden to replicate a 180k-LOC Rust engine with no differentiating benefit. |

### 4.3 Concrete Phased Rollout Plan

#### Phase 0 — Clean Local Hygiene & 1-Week Zero-LLM Pilot (Low Risk, 100% Reversible)
1. **Run `ai-memory` server in Docker Desktop (Scenario B)** on `127.0.0.1:49374` with a named volume (`ai-memory-data`), bearer token auth enabled, and **zero LLM / zero embedding keys** first.
2. **Protect `ai-kit` and private repos before wiring hooks:**
   - Do **not** run `ai-memory install-instructions` against `~/.claude/CLAUDE.md` or `~/.codex/AGENTS.md` (symlinks to public `ai-kit/root/AGENTS.md`).
   - Add `.ai-memory.toml` with `[profile] contribute = false` and `[capture] ignore_paths` in any sensitive/client repo (and `contribute = false` in `ai-kit` if you don't want public-kit experiments entering personal defaults).
3. **Wire MCP (`--tool-profile core`) and hooks for Claude Code, Codex, and Antigravity CLI.**
   - Test whether unsigned `ai-memory.exe` runs cleanly under Windows Smart App Control on this machine (required for native hooks with client-side `[capture] ignore_paths` and for `ai-memory run`). If blocked, fall back to a WSL2 Linux distro (Scenario A) or wait for SignPath-signed releases (`#2772`).
   - Approve new Codex hook hashes via `/hooks` and verify `~/.orca/agent-hooks/` still reports status normally in all 3 hosts without noticeable `PreToolUse`/`PostToolUse` lag.
   - Verify Antigravity's `statusLine` observer chains cleanly without disturbing Orca's `title` hook.
4. **Test the #1 value loop:** Work in Claude Code on a real non-sensitive repo → stop → switch to Codex (or Antigravity) → verify handoff + `memory_query` recall.

#### Phase 1 — Turn On Smarts with Guardrails (Weeks 2–3)
1. **Enable local embeddings (`all-MiniLM-L6-v2`)** (zero API cost, offline) only if zero-LLM FTS5 misses conceptual queries.
2. **Optionally enable an LLM provider for consolidation + `[auto_improve]`** with strict guardrails:
   - `[auto_improve] require_approval = true` (or `require_approval_prefixes = ["_rules/", "procedures/"]`).
   - `patchable_page_prefixes = ["_rules/", "procedures/", "decisions/", "gotchas/"]` (prevents duplicate proposals).
   - `[auto_improve.eval] enabled = true`, `builtin = "structure"`.
3. **Configure `[profile]`** with `share = "workspace"` if separating work/personal scopes, and review learned habits via `ai-memory profile review`.
4. **Trial `ai-memory run`** for mid-task cross-harness switches (`ai-memory run claude` → `ai-memory run codex` / `ai-memory run agy`).

#### Phase 2 — Evolve `ai-kit` Feedback Loop & Clean Agent Homes (Weeks 3–4)
1. **Slim `/close`:**
   - Remove mandatory per-session `./sessions/<ts>/LOGS.md`, `SUMMARY.md`, and `long_term_memory.md` generation when `ai-memory` is active in a repo.
   - Refocus `/close` on two deliberate outputs: (a) **meta-workflow friction notes** in `~/.agents/observations/` using a short strict YAML header (`date`, `skill`, `tag`, `target`, `follow_up_to`) aligned with `feedback.md`, and (b) explicit milestone handoff/ADR capture when human prose matters.
2. **Upgrade `/improve` with anti-rot guardrails and an optional `ai-memory` signal feed:**
   - Process the 116 unindexed observations from Dec 21–26 first (using `skills/improve/scripts/improve_queue.mjs` with the restored `Disposition` column).
   - Add three permanent anti-rot guardrails to Plane 2 so `/improve` catches prose bloat, context creep, and reinvented scripts automatically on every round (works identically in Hybrid and Path 2):
     1. **"Code / Hook Before Prose" triage gate:** Before proposing new prose in `root/AGENTS.md` or a `SKILL.md`: (a) if a safety/boundary rule failed `>= 2×`, propose a mechanical hook/linter check (e.g., `scripts/safety-guard.mjs`, `scripts/kb-toolkit/okf-lint.mjs`), not more prose; (b) if an agent rewrote a scratch script `>= 2×` (Rule of Two), promote a bundled CLI script into `scripts/` and remove the prose it replaces.
     2. **Lean `audit` subcommand in `skills/improve/scripts/improve_queue.mjs`:** Pure-`fs` check (`<100 ms`, 0 tokens) run at the start of `/improve` to report always-loaded bytes (`root/AGENTS.md` + global skill frontmatter + unlinked non-`ai-kit` skill copies) and `SKILL.md` files over a soft size ceiling (`> 200` lines or `> 12 KB`). *(Anti-overengineering trim: do not embed 60-day multi-host JSONL/SQLite log scrapers, regex semantic-duplication guesswork, or Python subprocess wrappers inside Node — run `scripts/check_portability.py` and `sync-skills.py --check` directly instead.)*
     3. **"Replace, Don't Append" budget:** Every `/improve` proposal adding lines to `root/AGENTS.md` or a `SKILL.md` must state why a hook/script cannot enforce it and name any stale or overlapping prose to trim or remove.
   - Teach `/improve` to optionally query `ai-memory` (`memory_recent` / `memory_query` on `_rules/`, `procedures/`, `gotchas/`, and `_pending/auto-improve/`) alongside `~/.agents/observations/` so repeated project workarounds surface as candidates for `ai-kit` skills or `root/AGENTS.md`.
   - Keep `render-view` decision rounds and `applied/` patch receipts unchanged.
3. **Clean up local agent-home hygiene (2026-12-27 baseline update):**
   - **Already completed on 2026-12-27:** Retired `tasks-breakdown` to `archive/v3/` (`22` live `ai-kit` skills), trimmed `root/AGENTS.md` to `7,120 B`, removed the 24 duplicated AWS skill copies, 4 third-party skills, orphaned `~/.agents/.cursor/`, stale `~/.claude/skills/.trash/`, and disabled global `hyperframes@hyperframes`.
   - **Remaining hygiene:** Remove any leftover unowned `tasks-breakdown` junctions, align remaining split MCP configs across `~/.gemini`, populate or retire `~/.agents/memory/` & `~/.agents/learning/`, and run the one-off harvest on the 17 unconsolidated `ai-kit/sessions/` folders.

### 4.4 Multi-PC Sync & Work/Personal Isolation

A common question when using both a personal PC and a work PC is how `ai-memory` compares to syncing a private `~/.agents` Git repository and cloning `ai-kit` (`sync-skills.py`) onto any new machine.

**Hard architectural rule (`docs/deploy.md`):** Never point two running `ai-memory` servers at the same synced `<data_dir>` (Git, OneDrive, Dropbox, or NFS). Each server owns a live SQLite writer and `libgit2` handle; sharing one live folder across two servers corrupts SQLite and races Git commits.

| Sync Pattern | How Both PCs Stay in Sync | Sessions & Handoffs Across PCs? | Work-PC / Employer Compliance | Operational Effort |
| --- | --- | --- | --- | --- |
| **A. One Remote Server** *(native `ai-memory` design)* | Run 1 `ai-memory` container on a VPS or homelab behind **Cloudflare Tunnel** (`docker/compose.tls.cloudflared.yml`, zero open ports) or Caddy + HTTPS + bearer token; point both PCs at it via `AI_MEMORY_SERVER_URL`. | **Yes, live.** Quit on one PC and query the same sessions, wiki pages, and handoffs on the other. *(In `ai-memory run`, the server ledger and handoff travel; raw local native transcript projections stay on the original PC.)* | **Check policy first.** Work prompts and code snippets transit your personal server and may hit corporate proxy/DLP rules. | Low–Medium |
| **B. Two Local Servers + `ai-memory-wikisync` via Private Git** | Each PC runs its own local Docker server (`127.0.0.1:49374`). The standalone `ai-memory-wikisync` companion runs two-way Markdown sync (`sync --apply` + Git `post-merge` hook) for allowlisted folders (`--include _rules --include decisions`) into a private Git repo (set `*.md -text` in `.gitattributes` on Windows to avoid CRLF drift). | **Partial only.** Syncs curated Markdown pages per `--workspace --project --dest`, not raw session observations or live claim-once handoffs; refuses to overwrite server-consolidated pages with extra metadata (`summary`, `sources`, `kind`, `abstract`). | **High** for non-NDA repos; requires building `companions/ai-memory-wikisync` with `cargo`. | Medium |
| **C. Isolated Work Server + Personal Server + Keep `~/.agents` Private Git** | Work PC runs a strictly local server (`127.0.0.1:49374`) so work data never leaves the machine; personal PC runs its own local or personal-VPS server. On any single PC touching multiple orgs, `ai-memory server add` + `.ai-memory.toml` (`server = "<name>"`) routes each repo fail-closed to its registered server. | **No** for work sessions on personal PC (intentional isolation); **Yes** for workflow/skill friction synced through `~/.agents` private Git. | **Safest.** Zero corporate network exposure; work data stays on the work PC. | Lowest |

**What happens on any new PC:**
- **`ai-kit` + `sync-skills.py` stays your exact bootstrap script.** Clone `ai-kit` and run `sync-skills.py` to wire all 23 skills and `root/AGENTS.md`. `ai-memory` also ships `ai-memory backup-agents` / `restore-agents` (tarball snapshot of MCP configs, plugins, skills, and settings) for non-kit host configs, complementing `sync-skills.py` rather than replacing it.
- **Keep your private `~/.agents` Git repository for Plane 2.** Slimmed `/close` friction notes, `BACKLOG.md`, `REVIEW.md`, and `applied/*.patch` stay Git-synced across both PCs regardless of which Plane 1 sync option you pick.
- **Decision rule:** Pick **Option A** (with `[profile] share = "workspace"`) only if employer policy permits storing work coding sessions on a personal VPS behind HTTPS/Cloudflare Tunnel. Otherwise pick **Option C** so work context never leaves the work PC while Plane 2 workflow improvements still sync cleanly through Git.

### 4.5 Path 2: Zero-New-Software Alternative (For Managed Work PCs)

If `ai-memory` is **not approved software** on a managed work PC, installing it there carries real EDR / SecOps risk:

- **Unsigned native binary (`ai-memory.exe`):** Releases through v3.8.3 are unsigned (SignPath `#2772` pending), and hooks spawn it on every tool call — a common EDR / App Control trigger even before the `HKCU\...\Run` logon entry.
- **Unapproved container image or outbound domain:** Pulling `akitaonrails/ai-memory` from Docker Hub or routing work prompts to a personal VPS / Cloudflare Tunnel (`Option A`) can trip corporate proxy, DLP, or approved-software controls.

While deciding whether to seek formal approval, two zero-risk options avoid touching the work PC with unapproved software:

| Option | What Runs Where | SecOps / EDR Risk | Practical Value |
| --- | --- | --- | --- |
| **Personal-PC-Only Trial** | Run Phase 0 (`ai-memory` in Docker Desktop, zero-LLM) on the personal PC only; keep the work PC 100% plain Markdown + Git (`ai-kit` + private `~/.agents`). | **Zero** on the work PC. | Validates whether automatic cross-agent handoffs and search justify a formal software-approval request at work. |
| **Path 2 (Zero-New-Software Evolution of `ai-kit`)** | Skip `ai-memory` on both PCs for now; borrow its highest-value ideas directly into your existing Git + Markdown skills. | **Zero** on both PCs (0 new binaries, daemons, or containers). | Fixes ~60–70% of current friction with identical Personal ↔ Work PC parity and zero new operational overhead. |

#### Borrow vs. Skip (Anti-Overengineering Audit for Path 2)

| Idea Borrowed from `ai-memory` | Path 2 Equivalent (Zero New Software) | Decision |
| --- | --- | --- |
| Mutable `_slots/current-focus.md` + handoff baton | One fixed, overwritten-in-place `sessions/HANDOFF.md` per repo + 1-line `root/AGENTS.md` pickup rule | **Adopt** — ends hunting for timestamped `LOGS.md` files |
| Topic-named wiki (`gotchas/`, `decisions/`) separate from `AGENTS.md` | Flat `docs/gotchas/<topic>.md` and `docs/decisions/<topic>.md` (retrieval-only, 0 standing token cost) while `AGENTS.md` stays strictly capped | **Adopt** — revives the cleanest part of parked `adr-0001` |
| Negative filters + structured review schema + rejection buffer + anti-rot gates | Hard friction-only gate in `/close`, 5-field YAML header + uniform filenames on observations, `REJECTED.md` memory, **"Code / Hook Before Prose"** + **"Replace, Don't Append"** gates in `/improve`, and extending existing `skills/improve/scripts/improve_queue.mjs` (YAML grouping + lean pure-`fs` `audit`) | **Adopt** — cuts observation noise by ~80%, stops re-proposing declined ideas, and prevents future prose/context creep automatically |
| Cross-project `profile/` | One hand-curated `~/.agents/memory/profile.md` (≤40 lines, retrieval-only, Git-synced to both PCs) | **Adopt** — replaces the empty `memory/README.md` |
| Background daemon, SQLite FTS5/vectors, custom capture hooks, LLM scheduler, or multi-host 60-day log scrapers | **None** — rely on ripgrep/glob over clean Markdown, pure-`fs` `audit` checks, and deliberate human-invoked `/close` + `/improve` | **Skip** — avoids EDR/approval exposure, fragile host-log coupling, and rebuilding `ai-memory` |

#### Concrete 4-Step Path 2 Rollout *(All 4 Steps Completed on 2026-12-27)*

| Step | Scope | Status & Outcome |
| --- | --- | --- |
| **Step 1** | Slim `/close` (`sessions/HANDOFF.md` + friction-only negative filters + 5-field YAML header) + 1-line `root/AGENTS.md` pickup rule | **Done (2026-12-27)** — `skills/close/SKILL.md` rewritten, `root/AGENTS.md` updated (`7,223 B`) & synced to `~/.gemini/config/AGENTS.md`, `INVENTORY.md` + `README.md` updated |
| **Step 2** | Extend existing `skills/improve/scripts/improve_queue.mjs` (YAML grouping + pure-`fs` `audit` subcommand) + add **"Code / Hook Before Prose"** & **"Replace, Don't Append"** gates + `REJECTED.md` | **Done (2026-12-27)** — `improve_queue.mjs` (`audit` + YAML `cluster`), portable `skills/improve/SKILL.md`, and `~/.agents/improvements/REJECTED.md` live (`122` pending notes queued for dedicated `/improve` round) |
| **Step 3** | **One-off full `sessions/` harvest & cleanup** dry-run on `ai-kit` (`18` folders, `83` files), then archive `consolidate-sessions` | **Done (2026-12-27)** — Distilled into `4` `docs/decisions/` + `2` `docs/gotchas/` + `sessions/HANDOFF.md`, `18` legacy folders removed, `consolidate-sessions` archived to `archive/v3/` (`21` live skills), `2` orphan junctions pruned |
| **Step 4** | Populate `~/.agents/memory/profile.md` (<=40 lines) + finish remaining host & pilot hygiene | **Done (2026-12-27)** — `~/.agents/memory/profile.md` (`22` lines) created, 3 visual pilots deleted, `~/.gemini` MCP configs & `~/.agents/learning/` intentionally kept untouched |

**Step 1 details (`/close` + `root/AGENTS.md`):**
- **Fixed `sessions/HANDOFF.md`:** `/close` overwrites one predictable file per repo containing only continuation state (`Updated`, `Harness`, `Summary`, `Next`, `Blockers`, `Didn't work`, `Key files/commits`). Prior handoffs stay recoverable in Git history (or an optional 1-line append to `sessions/HISTORY.md` only for major milestones).
- **1-line pickup rule in `root/AGENTS.md`:** *"When asked to continue or pick up where we left off, read `sessions/HANDOFF.md` first if present."* Quitting Claude Code and opening Codex or Antigravity requires zero file hunting.
- **Direct routing for durable knowledge:** Route approved project facts straight into topic-named `docs/gotchas/<topic>.md` and `docs/decisions/<topic>.md` at `/close` instead of staging 14+ rotting `long_term_memory.md` drafts inside timestamped session folders.
- **Hard friction-only gate + 5-field YAML header in `~/.agents/observations/`:** Write an observation **only** when a skill step drifted or caused rework, an `AGENTS.md` rule was missing/ambiguous, a check missed a real defect, or the agent repeated the same workaround twice. Never log domain facts, one-off task narratives, transient network/env errors, or bare corrections with no generalizable principle. Standardize filenames to `YYYYMMDDHHMMSS_<target>_<slug>.md` with a 5-field header reusing the 12 portable tags from `feedback.md`:

```yaml
---
date: 2026-12-27
target: ai-kit/close
tag: doc_drift
follow_up_to: none
confidence: 92
---
```

**Step 2 details (`/improve` upgrade — extends existing `improve_queue.mjs`):**
- **Extend `skills/improve/scripts/improve_queue.mjs` (instead of creating a second script):** Already written in zero-dependency Node `.mjs` (`node` is on default Windows `PATH`, whereas `python`/`py` hits the Microsoft Store stub) with `pending`, `validate`, `cluster`, and `record` (including `Disposition`). Add two small extensions:
  1. Parse the 5-field YAML header (`target`, `tag`, `follow_up_to`) inside `cluster` (falling back to filename slug tokens for legacy non-YAML notes) so recurring targets (`>= 2` notes) surface first.
  2. Add a lean pure-`fs` `audit` subcommand (`<100 ms`, 0 tokens) reporting total always-loaded bytes (`root/AGENTS.md` + global skill frontmatter + unlinked non-`ai-kit` skill copies) and any `SKILL.md` over a soft size ceiling (`> 200` lines or `> 12 KB`). Skip embedding 60-day multi-host JSONL/SQLite log scrapers, regex semantic-duplication guessing, or Python subprocess wrappers — keep `scripts/check_portability.py` and `sync-skills.py --check` as direct commands.
- **Embed 2 anti-rot gates directly in `skills/improve/SKILL.md` (and make its `improve_queue.mjs` invocation repo-relative instead of hardcoded `C:/ai-kit/...`):**
  1. **"Code / Hook Before Prose":** Safety/boundary failure `>= 2×` → propose a hook/linter check (`scripts/safety-guard.mjs`, `scripts/kb-toolkit/okf-lint.mjs`), not more prose; scratch script rewritten `>= 2×` (Rule of Two) → promote to `scripts/` and remove replaced prose.
  2. **"Replace, Don't Append":** Every prose addition to `root/AGENTS.md` or a `SKILL.md` must state why a hook/script cannot enforce it and name any stale or overlapping prose to trim or remove.
- **Rejection buffer (`~/.agents/improvements/REJECTED.md`):** Records declined proposals with reason and date so future `/improve` rounds stop re-proposing already-rejected ideas (borrowing `ai-memory`'s rejection-memory pattern).

**Step 3 details (One-Off Full `sessions/` Harvest & Cleanup — 5 Safe Phases):**
Unlike `consolidate-sessions` (which only rolls up the last week into weekly folders), this is a **one-off full scan per repository** executed before archiving `consolidate-sessions` to `archive/v3/`. Because it runs once per repo, **do not turn it into a permanent 24th skill** (anti-overengineering) — run it as a reusable 5-phase migration checklist, starting with `ai-kit`'s 17 unconsolidated folders as the dry-run:

1. **Inventory & External-Link Scan (read-only):** Scan every raw `yyyyMMddhhmmss_*` folder and any older weekly folder in `<repo>/sessions/`. Search the rest of the repo (`AGENTS.md`, `README.md`, `docs/`, `specs/`, and any wiki/KB pages) for links pointing into `sessions/...` so KB workflows (`INGEST` / `QUERY` / `LINT`) never break.
2. **Distill & Deduplicate Into 4 Buckets:**
   - *Active decisions (`decisions/*.md`):* Drop superseded/obsolete records; promote still-relevant ones to `docs/decisions/<topic>.md` (or the repo's existing ADR/KB folder).
   - *Durable facts & dead ends (`long_term_memory.md` + `SUMMARY.md`):* Drop items already reflected in code, `README.md`, or `AGENTS.md`; route context-specific pitfalls to `docs/gotchas/<topic>.md` and propose only broad, always-needed invariants for `AGENTS.md`.
   - *Skill drafts (`skills/*.md`):* Group repeated drafts across sessions (preserving individual draft versions until you explicitly approve merges), drop drafts already implemented or obsolete, and surface only genuine reusable candidates for `.agents/skills/` or `ai-kit/skills/`.
   - *Current open state (`LOGS.md`):* Extract only the single newest still-open next step/blocker (if any) into `sessions/HANDOFF.md`.
3. **Owner Harvest Plan Review (before writing or deleting):** Present one scannable summary per repo listing total folders/files scanned, exact files to create or update, external `sessions/` links to rewrite, drafts to drop, and the exact list of legacy `sessions/` folders queued for deletion.
4. **Apply Extractions & Rewrite External Links:** Write approved `docs/decisions/`, `docs/gotchas/`, `sessions/HANDOFF.md`, and link rewrites; verify zero broken links remain across the repository.
5. **Explicit Cleanup Confirmation (safe deletion):** Only after inspecting the distilled files, explicitly confirm deletion of the legacy `sessions/` subfolders (leaving only `sessions/HANDOFF.md`, or removing `sessions/` entirely if the repo has no active continuation state). `git log -- sessions/` recovers only session files that were committed. Many repositories ignore `sessions/`, so ignored, untracked and non-Git files are flagged and backed up outside the repository before deletion.

#### Honest Trade-Offs: Path 2 vs. `ai-memory`

Path 2 delivers **zero SecOps/EDR risk, zero daemons, and 100% Personal ↔ Work PC parity**, while eliminating the biggest noise and folder-sprawl friction in your feedback loop. The **two capabilities you consciously give up** by skipping `ai-memory` are:

1. **Automatic crash / quota-cutoff survival:** If a session terminates abruptly before you invoke `/close`, `sessions/HANDOFF.md` will not hold that session's unsaved state.
2. **Full-text search across raw past turns:** Searching historical prompts and tool outputs still relies on native host history or whatever was explicitly distilled into `docs/gotchas/` and `docs/decisions/`.

---

## 5. What Changes vs. What Stays the Same

| Question | Before (Today) | After (Two-Plane Hybrid · `ai-memory`) | After (Path 2 · Zero-New-Software) |
| --- | --- | --- | --- |
| "Where did Claude leave off before I opened Codex?" | Manual `LOGS.md` pointer or re-explaining from scratch | Automatic `ai-memory` handoff + `ai-memory run` workstream | Fixed `sessions/HANDOFF.md` auto-read via 1-line `root/AGENTS.md` rule *(requires `/close`)* |
| "Did we hit this bug or decision 3 weeks ago?" | Grep flat `sessions/` or isolated host history | `memory_query` (FTS5 + entities + links, ~10 ms, cross-agent) | Grep clean topic-named `docs/gotchas/` + `docs/decisions/` *(distilled knowledge only)* |
| "How do I stop repeating my usual tool/test habits in new repos?" | Empty `~/.agents/memory/` + manual re-explaining | `ai-memory` cross-project `profile/` digest at session start | Curated `~/.agents/memory/profile.md` (≤40 lines, Git-synced to both PCs) |
| "Why did a repo-local skill make me rewrite the same linter 3 times?" | Buried among 1,305 mixed observations | Small workflow-friction queue + `ai-memory` `procedures/` query + **"Code / Hook Before Prose"** gate → `/improve` → `render-view` → bundled script + skill patch | Friction-only 5-field YAML queue + `improve_queue.mjs` (`audit` + YAML grouping) + **"Code / Hook Before Prose"** gate + `REJECTED.md` → `/improve` → `render-view` → bundled script + skill patch |
| "Who can edit `root/AGENTS.md` and my `ai-kit` skills (21 live)?" | Only you, after explicit approval | **Still only you, after explicit approval** (symlinks protected; "Replace, Don't Append" budget) | **Still only you, after explicit approval** (zero new binaries/daemons; "Replace, Don't Append" budget) |

---

## 6. Implemented State & How It Works Now (2026-12-27)

On `2026-12-27`, **Option A (Path 2 — Zero-New-Software)** was adopted and implemented across `ai-kit` and `~/.agents` so both Personal and Work PCs run the exact same plain Markdown + Git feedback loop with zero new binaries, daemons, or containers.

### 6.1 What Was Implemented & Verified

| Area | Implemented Change | Verified Result (`2026-12-27`) |
| --- | --- | --- |
| **Global Pickup Rule** | Added 1 line to `root/AGENTS.md` instructing agents to read `sessions/HANDOFF.md` first when asked to continue; refreshed `~/.gemini/config/AGENTS.md` copy via `sync-skills.py --force`. | `root/AGENTS.md` = `7,223 B` (`168` lines); `3` symlinks + `1` copy match cleanly. |
| **Slim `/close`** | Rewrote `skills/close/SKILL.md` to overwrite one fixed `sessions/HANDOFF.md`, route approved durable facts directly to `docs/gotchas/<topic>.md` and `docs/decisions/<topic>.md` (or existing ADR folder), and enforce a hard friction-only gate + 5-field YAML header (`date`, `target`, `tag`, `follow_up_to`, `confidence`) + `YYYYMMDDHHMMSS_<target>_<slug>.md` naming on `~/.agents/observations/`. Skipped optional `HISTORY.md` and `skill-drafts/` folders. | `scripts/check_portability.py` PASS; `INVENTORY.md` & `README.md` updated. |
| **Upgraded `/improve`** | Extended `skills/improve/scripts/improve_queue.mjs` with YAML-aware `cluster` (groups by `target` + tag counts, falls back to filename tokens for legacy notes) and a pure-`fs` `audit` subcommand (`< 100 ms`). Updated `skills/improve/SKILL.md` with repo-relative script paths, **"Code / Hook Before Prose"** + **"Replace, Don't Append"** anti-rot gates, and rejection logging. Created `~/.agents/improvements/REJECTED.md`. | `audit` live output: `21` live skills, `16,349 B` always-loaded (`7,223 B` `root/AGENTS.md` + `9,126 B` frontmatter), `5` skills flagged over soft size ceilings (`> 200` lines / `12 KB`), `122` pending notes queued (`1,311` total, `1,189` indexed). |
| **`ai-kit` Harvest & Retirement** | Ran the 5-phase one-off harvest on `ai-kit/sessions/` (`18` legacy folders, `83` files): distilled into `4` decision docs (`docs/decisions/`) and `2` gotcha docs (`docs/gotchas/`), dropped `8` obsolete/niche skill drafts, wrote fresh `sessions/HANDOFF.md`, deleted the `18` legacy `sessions/2026*` folders (all in Git history), archived `skills/consolidate-sessions/` to `archive/v3/`, updated counts `22 → 21`, and pruned its `2` orphan junctions via `sync-skills.py --prune --force`. | `21` canonical skills (`42` host links), `0` broken links, `0` leftover `consolidate-sessions` or `tasks-breakdown` junctions. |
| **Profile & Hygiene** | Created retrieval-only `~/.agents/memory/profile.md` (`22` lines, Git-synced), deleted the `3` throwaway visual pilot HTML files under `specs/ai-memory-assessment/visual/pilots/`, and prepared the private cross-PC `sessions/` harvest plan & handoff inside `~/.agents/memory/` and `~/.agents/sessions/HANDOFF.md`. Intentionally left `~/.gemini` MCP configs (3 distinct surfaces) and `~/.agents/learning/README.md` untouched. | Clean `sync-skills.py --check` + `scripts/check_portability.py` pass across all targets. |

### 6.2 How the Feedback Loop Works Now

```mermaid
flowchart LR
  START["1. Start / Resume\n(Any CLI: Claude, Codex, Antigravity)"] -->|"Auto-reads if continuing"| HO["sessions/HANDOFF.md\n(1 fixed file per repo)"]
  START -->|"On-demand lookup"| DOCS["docs/gotchas/ & docs/decisions/\n+ ~/.agents/memory/profile.md"]
  START -->|"End of session"| CLOSE["2. Slim /close\n(Phase 1 owner approval)"]
  CLOSE -->|"Overwrite state"| HO
  CLOSE -->|"Approved durable facts"| DOCS
  CLOSE -->|"Workflow friction ONLY\n(5-field YAML)"| OBS["~/.agents/observations/"]
  OBS -->|"Periodic batch"| IMP["3. /improve\nimprove_queue.mjs audit + pending + cluster\n+ Code/Hook Before Prose + Replace Don't Append"]
  REJ["~/.agents/improvements/REJECTED.md"] -.->|"Blocks re-proposing"| IMP
  IMP -->|"Interactive decision round"| RV["/render-view"]
  RV -->|"Owner-approved patches"| KIT["ai-kit (21 skills, root/AGENTS.md)\n+ sync-skills.py across both PCs"]
  RV -->|"Declined items"| REJ
```

### 6.3 Day-to-Day Operating Playbook

1. **Starting or switching harnesses (Claude Code ↔ Codex ↔ Antigravity):**
   - Ask the agent to *"continue"* or *"pick up where we left off"* — `root/AGENTS.md` tells it to open `sessions/HANDOFF.md` first automatically.
   - Check `docs/gotchas/` or `docs/decisions/` (or `~/.agents/memory/profile.md` for standing cross-project defaults) only when relevant — zero standing token overhead.
2. **Wrapping up a session (`/close`):**
   - Reviews touched files and categorizes findings for your approval before writing.
   - Overwrites `sessions/HANDOFF.md` (no new timestamped folders).
   - Routes approved repo pitfalls/choices straight to `docs/gotchas/<topic>.md` and `docs/decisions/<topic>.md`.
   - Writes to `~/.agents/observations/` **only** when a skill drifted, a rule was unclear/broken, a check missed a real bug, or a workaround repeated twice (`0` observations is normal).
3. **Running periodic improvements (`/improve`):**
   - Run `node skills/improve/scripts/improve_queue.mjs audit`, `pending`, and `cluster --pending-only` from the `ai-kit` root.
   - Check `~/.agents/improvements/REJECTED.md` first; apply **"Code / Hook Before Prose"** and **"Replace, Don't Append"** to every candidate; review proposals via `render-view`; record `Applied` patches and `Rejected` reasons separately.
4. **Keeping Personal PC and Work PC in sync (and harvesting legacy repos):**
   - Pull `ai-kit` + `~/.agents` on the target PC and run `sync-skills.py --force` + `sync-skills.py --prune --force` (after `--dry-run` preview) + `sync-skills.py --check`.
   - Run the private cross-PC harvest checklist in `~/.agents/sessions/HANDOFF.md` one repo at a time (smallest repos first, LLM-wiki/KB vaults last with external-link verification) until every legacy `sessions/` folder is cleanly distilled. Completed on the Personal PC on `2026-12-27` and on the Work PC on `2026-12-28`.
