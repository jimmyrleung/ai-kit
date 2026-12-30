import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { evaluate, formatResponse } from "../scripts/safety-guard.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GUARD_PATH = path.resolve(__dirname, "..", "scripts", "safety-guard.mjs");

function runCli(payload, extraArgs = []) {
  const stdout = execFileSync(process.execPath, [GUARD_PATH, ...extraArgs], {
    input: JSON.stringify(payload),
    encoding: "utf8",
  });
  return JSON.parse(stdout);
}

test("allows heredoc writing JS that quotes AGENTS.md risky keywords", () => {
  const cmd = [
    `S="/tmp/scratch" && sed -i 's#Old (\`BossChecks.cs:10\`) |#New (\`BossChecks.cs:10\`) |#' specs/sample/requirements.md && cat > "$S/tasks2.js" <<'EOF'`,
    `const fs = require('fs');`,
    `const rules = 'Ask before a command with \`rm\`, \`del\`, \`remove\`, \`reset\` or \`prune\`.';`,
    `const tasks = [{ del: ['OldFile.cs'], note: 'Remove the turn of the scene.' }];`,
    `fs.writeFileSync('specs/sample/tasks.md', rules + JSON.stringify(tasks));`,
    `EOF`,
    `node "$S/tasks2.js" && node scripts/check_plan.mjs --spec-dir ./specs/sample`,
  ].join("\n");
  assert.equal(evaluate("Bash", { command: cmd }), null);
});

test("allows heredocs writing Markdown, C#, and JS without filesystem deletes", () => {
  const cases = [
    [
      "cat > sessions/HANDOFF.md <<'E'",
      "# Session Handoff",
      "- Do not delete files or run rm without asking.",
      "- Leave git commit and git add to the user.",
      "E",
    ].join("\n"),
    [
      "cat > scripts/HandControl.cs <<'EOF'",
      "public class HandControl {",
      "  public void Run() { await Reset(); keys.Remove(key); File.Delete(tmp); }",
      "}",
      "EOF",
    ].join("\n"),
    [
      "node - <<'EOF'",
      "const wait = new Map();",
      "wait.delete(1);",
      "delete module.exports['old'];",
      "EOF",
    ].join("\n"),
    `F=specs/idea.md && T="/tmp/idea.md" && cat >> "$T" <<'EOF'\nUsing them would remove part of the fun.\nEOF`,
    `node -e 'const s = "The old room is removed. Remove extra steps."; console.log(s);'`,
    `python -c 'import json; edits = {"note": "prune unused copy"}; print(json.dumps(edits))'`,
    `@'\n# Handoff\nDo not remove or delete old notes.\n'@ | Set-Content -Path sessions/HANDOFF.md`,
    `@'\nimport json\nedits = {"msg": "prune text"}\n'@ | python -`,
    `$env:PYTHONUTF8=1; @'\nfrom pathlib import Path\nimport json\nedits = {"msg": "prune old copy"}\n'@ | & 'C:/temp/venv/Scripts/python.exe' -`,
    `$s = "say \`"hello\`""; Write-Output "don't rm"`,
  ];

  for (const cmd of cases) {
    assert.equal(evaluate("Bash", { command: cmd }), null, `Expected allow for:\n${cmd}`);
  }
});

test("allows safe read-only shell commands containing risky words in patterns or flags", () => {
  const cases = [
    "find . -path ./game/.godot -prune -o -path ./.git -prune -o -type f -print",
    "grep -nE '\\brm\\b|del\\b|remove|prune|recursive' scripts/safety-guard.mjs",
    "Select-String -Path $_.FullName -Pattern 'rm|Remove-Item|git commit|DELETE FROM'",
    'rg "rmSync" scripts/',
    'for k in rm ri rg rh; do echo "$k: ok"; done',
    'git log --grep="remove" --oneline -5',
    "cat docs/remove-old-notes.md",
    'powershell -Command "Select-String -Pattern \'rm|del\'"',
  ];

  for (const cmd of cases) {
    assert.equal(evaluate("exec_command", { cmd }), null, `Expected allow for:\n${cmd}`);
  }
});

test("still catches real destructive shell commands", () => {
  const cases = [
    "cd /tmp/work; ls -la; rm -f nothing 2>/dev/null; du -sh .",
    `f="/tmp/trace.json"; [ "$(cat "$f")" = "new" ] && rm "$f" && echo deleted`,
    "rm -f split.tmp.js 2>/dev/null; cat > /tmp/e.js <<'EOF'\nconsole.log(1)\nEOF",
    'echo "$(rm -f secret.txt)"',
    "# don't delete old files\nrm -f temp.txt",
    "find . -name '*.tmp' -delete",
    "find . -name '*.tmp' -exec rm -f {} +",
    "ls *.tmp | xargs -r rm -f",
    "Remove-Item -LiteralPath 'C:\\temp\\work' -Recurse -Force",
    "foreach ($item in $targets) { Remove-Item -LiteralPath $item.FullName -Force }",
    "Get-ChildItem *.tmp | ri",
    "del /f /q build\\out.log",
    "rd /s /q dist",
    "[IO.Directory]::Delete('C:\\temp\\x', $true)",
    "[System.IO.File]::Delete('C:\\temp\\x.txt')",
    "git push origin --delete master",
    "git reset --hard HEAD~1",
    "git -C repo reset HEAD",
    "git remote prune origin",
    "git gc --prune=now",
    "uv run --no-project python sync-skills.py --dry-run --prune",
    "docker system prune -f",
    'bash -c "rm -rf /tmp/scratch"',
    'powershell -NoProfile -Command "Remove-Item foo.txt"',
    'cmd /d /c "del foo.txt"',
    `node -e "require('fs').rmSync('temp')"`,
    `python -c "import os; os.remove('temp.txt')"`,
    `uv run --no-project python -c "import shutil; shutil.rmtree('temp')"`,
    `sqlite3 app.db "DELETE FROM sessions"`,
  ];

  for (const cmd of cases) {
    const res = evaluate("Bash", { command: cmd });
    assert.equal(res?.decision, "ask", `Expected ask for:\n${cmd}`);
  }
});

test("catches destructive APIs inside script heredocs", () => {
  const cases = [
    "cat > /tmp/clean.mjs <<'EOF'\nimport fs from 'node:fs';\nfs.rmSync('dist', { recursive: true });\nEOF",
    "cat > /tmp/clean.mjs <<'EOF'\nimport { rm } from 'node:fs/promises';\nawait rm('dist');\nEOF",
    "cat > /tmp/clean.py <<'EOF'\nfrom pathlib import Path\nPath('a.tmp').unlink()\nEOF",
    "cat > /tmp/clean.sh <<'EOF'\nrm -rf /tmp/work\nEOF",
    "bash <<'EOF'\nrm -f /tmp/work\nEOF",
    "@'\nRemove-Item -LiteralPath C:\\temp\\foo -Force\n'@ | Out-File cleanup.ps1",
    "$env:PYTHONUTF8=1; @'\nfrom pathlib import Path\nPath('old.txt').unlink()\n'@ | & 'C:/temp/venv/Scripts/python.exe' -",
  ];

  for (const cmd of cases) {
    const res = evaluate("Bash", { command: cmd });
    assert.equal(res?.decision, "ask", `Expected ask for:\n${cmd}`);
  }
});

test("write and edit tools ignore benign keywords and catch real delete APIs", () => {
  assert.equal(
    evaluate("Write", {
      file_path: "scripts/helper.py",
      content:
        "del cache[key]\nHELP = 'pass --prune to preview'\nscene.collection.objects.unlink(camera)\n",
    }),
    null
  );
  assert.equal(
    evaluate("Edit", {
      file_path: "scripts/helper.mjs",
      new_string: "wait.delete(id);\nconst msg = 'Ask before rm or del';\n",
    }),
    null
  );
  assert.equal(
    evaluate("Write", {
      file_path: "scripts/check.sh",
      content: "# do not rm anything\necho 'remove complete'\n",
    }),
    null
  );

  assert.equal(
    evaluate("Write", {
      file_path: "scripts/close.mjs",
      content: "fs.rmSync(target, { recursive: true, force: true });\n",
    })?.decision,
    "ask"
  );
  assert.equal(
    evaluate("Write", {
      file_path: "scripts/clean.mjs",
      content: "execSync('rm -rf /tmp/a');\n",
    })?.decision,
    "ask"
  );
  assert.equal(
    evaluate("Write", {
      file_path: "scripts/clean.py",
      content: "import os\nos.remove('old.txt')\n",
    })?.decision,
    "ask"
  );
  assert.equal(
    evaluate("Write", {
      file_path: "scripts/clean_pathlib.py",
      content: "from pathlib import Path\nPath('old.txt').unlink(missing_ok=True)\n",
    })?.decision,
    "ask"
  );
  assert.equal(
    evaluate("Write", {
      file_path: "scripts/clean.ps1",
      content: "Remove-Item -LiteralPath $dir -Recurse -Force\n",
    })?.decision,
    "ask"
  );
});

test("blocks Git mutations and credential reads without false positives", () => {
  const gitBlocked = [
    "git add .",
    'git -C "C:/my repo" commit -m "msg"',
    "git switch -c feat/test",
    "git checkout -b feat/test",
    "git branch -D old-branch",
    'bash -c "git commit -m test"',
  ];
  for (const cmd of gitBlocked) {
    assert.equal(evaluate("Bash", { command: cmd })?.decision, "deny", `Expected deny for: ${cmd}`);
  }

  assert.equal(evaluate("Bash", { command: "git status --short" }), null);
  assert.equal(evaluate("Bash", { command: "git branch --list" }), null);
  assert.equal(evaluate("Read", { file_path: "C:/repo/.env" })?.decision, "deny");
  assert.equal(evaluate("Read", { file_path: "C:/repo/.credentials.json" })?.decision, "deny");
  assert.equal(evaluate("Read", { file_path: "C:/repo/.env.example" }), null);
  assert.equal(evaluate("Read", { file_path: "C:/repo/docs/secrets.md" }), null);
});

test("formats responses per host and works via CLI stdin/stdout", () => {
  const askRes = evaluate("Bash", { command: "rm -f tmp.txt" });
  assert.equal(formatResponse("claude", askRes).hookSpecificOutput.permissionDecision, "ask");
  assert.equal(formatResponse("codex", askRes).hookSpecificOutput.permissionDecision, "deny");
  assert.equal(formatResponse("antigravity", askRes).decision, "force_ask");

  const cliClaudeAsk = runCli({ tool_name: "Bash", tool_input: { command: "rm -f tmp.txt" } });
  assert.equal(cliClaudeAsk.hookSpecificOutput.permissionDecision, "ask");

  const cliCodexAllow = runCli(
    {
      tool_name: "exec_command",
      tool_input: { cmd: `python -c 'print("prune")'` },
    },
    ["--host", "codex"]
  );
  assert.deepEqual(cliCodexAllow, {});

  const cliCodexDeny = runCli(
    {
      tool_name: "exec_command",
      tool_input: { cmd: "Remove-Item -LiteralPath C:\\temp\\x -Force" },
    },
    ["--host", "codex"]
  );
  assert.equal(cliCodexDeny.hookSpecificOutput.permissionDecision, "deny");

  const cliAgyAsk = runCli({
    toolCall: { name: "run_command", args: { CommandLine: "rm -f tmp.txt" } },
  });
  assert.equal(cliAgyAsk.decision, "force_ask");
});
