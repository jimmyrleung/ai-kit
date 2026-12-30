# Session Handoff

- **Updated:** 2026-12-30
- **Harness:** Antigravity
- **Summary:** Fixed the false-positive rate in `scripts/safety-guard.mjs` (40/46 Claude triggers and 1 Codex block over Dec 27–30) by separating Bash/PowerShell heredocs, lexing quoted strings and `#` comments, anchoring shell delete commands to command boundaries, and limiting `.js`/`.py` checks to explicit filesystem/SQL delete APIs. Added `tests/test_safety_guard.mjs` (8/8 passing) and verified 40/40 false positives cleared with 6/6 real deletes still caught.
- **Next:**
  1. Review and commit `scripts/safety-guard.mjs`, `tests/test_safety_guard.mjs`, and `sessions/HANDOFF.md`, then pull on the Work PC so both PCs run the updated guard.
  2. Decide whether to wire `node --test tests/test_safety_guard.mjs` into `.github/workflows/portability.yml` (currently Python-only).
  3. Run `/improve` on the pending observations.
- **Blockers:** none
- **Didn't work:** Unanchored substring regex (`/\b(rm|del|delete|reset|remove|prune)\b/i`) across full shell strings caused 87% false positives on heredoc edits, `find -prune`, and search patterns; scanning unmasked shell strings for code delete APIs would also false-positive on `rg "rmSync"` and `Select-String "Remove-Item"`.
- **Key files / commits:** `scripts/safety-guard.mjs`, `tests/test_safety_guard.mjs`, `.github/workflows/portability.yml`.
