import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SHELL_SCRIPT_EXTENSIONS = new Set([".ps1", ".sh", ".bash", ".cmd", ".bat"]);
const CODE_SCRIPT_EXTENSIONS = new Set([".mjs", ".cjs", ".js", ".py"]);
const EXTRA_CODE_EXTENSIONS = new Set([".pl", ".rb", ".sql"]);
const DATA_FILE_EXTENSIONS = new Set([
  ".md",
  ".txt",
  ".json",
  ".yaml",
  ".yml",
  ".toml",
  ".html",
  ".htm",
  ".css",
  ".svg",
  ".xml",
  ".cs",
  ".ts",
  ".tsx",
  ".jsx",
  ".gd",
  ".tscn",
  ".tres",
  ".csproj",
  ".sln",
  ".csv",
  ".ini",
  ".cfg",
  ".conf",
  ".rs",
  ".go",
  ".java",
  ".c",
  ".cpp",
  ".h",
  ".hpp",
]);

const READ_TOOLS = new Set(["read", "read_file", "view_file"]);
const WRITE_TOOLS = new Set([
  "write",
  "edit",
  "multiedit",
  "write_file",
  "write_to_file",
  "edit_file",
  "apply_patch",
]);
const SHELL_TOOLS = new Set([
  "bash",
  "run_command",
  "shell",
  "shell_command",
  "exec_command",
  "run_shell_command",
  "powershell",
  "pwsh",
]);

const CMD_BOUNDARY = String.raw`(?:^|[;&|\r\n({\x60]\s*|\b(?:then|do|else|elif|sudo|command|time|nohup)\s+|\bxargs(?:\s+-\S+)*\s+|-exec(?:dir)?\s+)`;
const GIT_PREFIX = String.raw`${CMD_BOUNDARY}git(?:\.exe)?\b(?:\s+(?:-C\s+(?:"[^"]*"|'[^']*'|\S+)|--git-dir(?:=\S+|\s+\S+)|--work-tree(?:=\S+|\s+\S+)|-c\s+\S+))*`;

const GIT_MUTATION_PATTERNS = [
  new RegExp(`${GIT_PREFIX}\\s+(add|commit|switch)\\b`, "i"),
  new RegExp(`${GIT_PREFIX}\\s+checkout\\s+(?:-[bB]|--orphan)\\b`, "i"),
  new RegExp(`${GIT_PREFIX}\\s+branch\\s+(?:-[dDmMcC]|--delete|--move|--copy)\\b`, "i"),
  new RegExp(`${GIT_PREFIX}\\s+branch\\s+(?!-)[a-zA-Z0-9._/-]+`, "i"),
];

const DESTRUCTIVE_CODE_API_RE =
  /\b(Remove-Item|rmSync|rmdirSync|unlinkSync|(?:fs|fsPromises|promises)\.(?:rm|rmdir|unlink)|shutil\.rmtree|os\.(?:remove|unlink|rmdir|removedirs)|DELETE\s+FROM)\b|(\[(?:System\.)?IO\.(?:File|Directory)\]::Delete)\b|(\.unlink)\s*\(\s*(?:(?:missing_ok\s*=\s*)?(?:True|False))?\s*\)/i;

const ESM_FS_DELETE_IMPORT_RE =
  /\bimport\s*\{[^}]*\b(rm|rmdir|unlink)\b[^}]*\}\s*from\s*["'](?:node:)?fs(?:\/promises)?["']/i;

const SUBPROCESS_DELETE_RE =
  /\b(?:exec|execSync|execFile|execFileSync|spawn|spawnSync|system|popen|run|Popen|call|check_call|check_output)\s*\(\s*(?:\[\s*)?["'`](?:[^"'`]*[;&|\r\n]\s*)?(rm|rmdir|del|erase|rd|Remove-Item)(?:\.exe)?(?=["'`\s/])/i;

const DESTRUCTIVE_SHELL_PATTERNS = [
  new RegExp(`${CMD_BOUNDARY}(rm|rmdir|unlink|Remove-Item)(?:\\.exe)?(?=$|[\\s;|&)}\\r\\n])`, "i"),
  new RegExp(`${CMD_BOUNDARY}(del|erase|rd)(?:\\.exe)?(?=$|[\\s;|&)}\\r\\n/])`, "i"),
  new RegExp(`${CMD_BOUNDARY}(ri)(?=$|[\\s;|&)}\\r\\n])`, "i"),
  new RegExp(`${CMD_BOUNDARY}find\\b[^;&|\\r\\n]*\\s(-delete)(?=$|[\\s;|&)}\\r\\n])`, "i"),
  new RegExp(`${GIT_PREFIX}\\s+(reset)\\b`, "i"),
  new RegExp(`${GIT_PREFIX}\\s+push\\b[^;&|\\r\\n]*\\s(--delete|-d)(?=$|[\\s;|&)}\\r\\n])`, "i"),
  new RegExp(`${GIT_PREFIX}\\s+(?:remote|worktree)\\s+(prune)\\b`, "i"),
  new RegExp(`${GIT_PREFIX}\\s+(?:gc|fetch)\\b[^;&|\\r\\n]*\\s(--prune)(?:=|(?=$|[\\s;|&)}\\r\\n]))`, "i"),
  new RegExp(`${GIT_PREFIX}\\s+tag\\b[^;&|\\r\\n]*\\s(-d|--delete)(?=$|[\\s;|&)}\\r\\n])`, "i"),
  /(?:^|\s)(--prune)(?:=|(?=$|[\s;|&)}\r\n]))/i,
  new RegExp(`${CMD_BOUNDARY}(?:docker|podman|npm|pnpm|yarn|brew|conda|nix)\\b[^;&|\\r\\n]*\\s(prune)(?=$|[\\s;|&)}\\r\\n])`, "i"),
  /(\[(?:System\.)?IO\.(?:File|Directory)\]::Delete)\b/i,
  /\b(DELETE\s+FROM)\b/i,
];

const SHELL_WRAPPER_RE =
  /(?:^|[;&|\r\n({])\s*(?:sudo\s+)?(?:(?:ba|z|da|k|a)?sh|pwsh|powershell|cmd)(?:\.exe)?(?:\s+(?:-[a-zA-Z]+|\/[a-zA-Z]|-ExecutionPolicy\s+\S+))*\s+(?:-[a-zA-Z]*c|-Command|\/c)\s*$/i;

const CODE_RUNNER_RE =
  /(?:(?:^|[;&|\r\n({\s])(?:node|deno|bun|perl|ruby)(?:\.exe)?(?:\s+-\S+)*\s+(?:-e|-p|--eval|--print)|(?:^|[;&|\r\n({\s])(?:python3?|py)(?:\.exe)?(?:\s+-\S+)*\s+-c|(?:^|[;&|\r\n({\s])(?:sqlite3|psql|mysql|sqlcmd)(?:\.exe)?(?:\s+[^;&|\r\n]*)?)\s*$/i;

function isCredentialPath(rawPath) {
  if (!rawPath || typeof rawPath !== "string") return false;
  const normalized = rawPath.replace(/\\/g, "/");
  const base = path.posix.basename(normalized).toLowerCase();
  if (base === ".credentials.json" || base === "oauth_creds.json") return true;
  if (/^\.env(\..+)?$/i.test(base)) {
    if (/\.(example|sample|template|dist)$/i.test(base)) return false;
    return true;
  }
  if (/\.(key|pem|pfx|p12)$/i.test(base)) return true;
  if (base.includes("secret") && !base.endsWith(".md")) return true;
  return false;
}

function getShellCommand(args) {
  for (const key of ["CommandLine", "command", "cmd", "script"]) {
    if (typeof args[key] === "string" && args[key].trim()) return args[key];
  }
  return "";
}

function getFilePath(args) {
  for (const key of ["Path", "AbsolutePath", "TargetFile", "file_path", "path"]) {
    if (typeof args[key] === "string" && args[key].trim()) return args[key];
  }
  return "";
}

function getWrittenText(args) {
  const parts = [];
  for (const key of ["Content", "CodeContent", "content", "Replacement", "new_string", "patch"]) {
    if (typeof args[key] === "string") parts.push(args[key]);
  }
  if (Array.isArray(args.Edits)) {
    for (const e of args.Edits) {
      if (typeof e?.Replacement === "string") parts.push(e.Replacement);
    }
  }
  if (Array.isArray(args.edits)) {
    for (const e of args.edits) {
      if (typeof e?.new_string === "string") parts.push(e.new_string);
    }
  }
  return parts.join("\n");
}

function classifyByExtension(rawTarget) {
  if (!rawTarget) return null;
  const cleaned = rawTarget.replace(/^["']|["']$/g, "");
  const ext = path.extname(cleaned).toLowerCase();
  if (!ext) return null;
  if (SHELL_SCRIPT_EXTENSIONS.has(ext)) return "shell";
  if (CODE_SCRIPT_EXTENSIONS.has(ext) || EXTRA_CODE_EXTENSIONS.has(ext)) return "code";
  if (DATA_FILE_EXTENSIONS.has(ext)) return "data";
  return null;
}

function classifyHeredocSegment(segment) {
  const redirMatches = [
    ...segment.matchAll(/(?:>>?|(?:-Path|-LiteralPath|-FilePath))\s+("[^"]+"|'[^']+'|[^\s;|&<>]+)/gi),
  ];
  for (const m of redirMatches) {
    const byExt = classifyByExtension(m[1]);
    if (byExt) return byExt;
  }
  if (/\b(?:tee|Set-Content|Out-File|Add-Content)\b/i.test(segment)) {
    const tokens = segment.match(/"[^"]+"|'[^']+'|[^\s;|&<>]+/g) || [];
    for (const t of tokens) {
      if (t.startsWith("-")) continue;
      const byExt = classifyByExtension(t);
      if (byExt) return byExt;
    }
  }
  if (/\b(?:(?:ba|z|da|k|a)?sh|pwsh|powershell|cmd)(?:\.exe)?\b|\b(?:Invoke-Expression|iex)\b/i.test(segment)) {
    return "shell";
  }
  if (/\b(?:node|python|python3|py|perl|ruby|sqlite3|psql|mysql|sqlcmd)\b/i.test(segment)) {
    return "code";
  }
  return "code";
}

function getCommandSegmentAround(line, pos) {
  let inSingle = false;
  let inDouble = false;
  let segStart = 0;
  let segEnd = line.length;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inSingle) {
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === "\\" && i + 1 < line.length) {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      if (i >= pos) {
        segEnd = i;
        break;
      }
    }
    if (ch === ";" || ch === "|" || ch === "&") {
      if (i < pos) {
        segStart = i + 1;
      } else if (i > pos) {
        segEnd = i;
        break;
      }
    }
  }
  return line.slice(segStart, segEnd);
}

function findBashHeredocsOnLine(line) {
  const results = [];
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inSingle) {
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === "\\" && i + 1 < line.length) {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === "#" && (i === 0 || /\s/.test(line[i - 1]))) break;
    if (ch === "<" && line[i + 1] === "<" && line[i - 1] !== "<" && line[i + 2] !== "<") {
      const m = line
        .slice(i)
        .match(/^<<(-)?\s*(?:'([^'\r\n]+)'|"([^"\r\n]+)"|\\?([A-Za-z_][A-Za-z0-9_]*))/);
      if (m) {
        results.push({
          stripTabs: Boolean(m[1]),
          delim: m[2] || m[3] || m[4],
          pos: i,
        });
        i += m[0].length - 1;
      }
    }
  }
  return results;
}

function extractHeredocs(command) {
  const lines = command.split(/\r?\n/);
  const shellLines = [];
  const heredocs = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const bashHeredocs = findBashHeredocsOnLine(line);

    if (bashHeredocs.length > 0) {
      let cursor = i + 1;
      const collected = [];
      let allClosed = true;

      for (const h of bashHeredocs) {
        let closeIdx = -1;
        for (let j = cursor; j < lines.length; j++) {
          const candidate = h.stripTabs ? lines[j].replace(/^\t+/, "") : lines[j];
          if (candidate === h.delim) {
            closeIdx = j;
            break;
          }
        }
        if (closeIdx === -1) {
          allClosed = false;
          break;
        }
        const segment = getCommandSegmentAround(line, h.pos);
        collected.push({
          kind: classifyHeredocSegment(segment),
          body: lines.slice(cursor, closeIdx).join("\n"),
        });
        cursor = closeIdx + 1;
      }

      if (allClosed) {
        shellLines.push(line);
        heredocs.push(...collected);
        i = cursor - 1;
        continue;
      }
    }

    const psHereMatch = line.match(/(?:^|[\s=(,+;|{])@(['"])\s*$/);
    if (psHereMatch) {
      const quote = psHereMatch[1];
      const closePrefix = `${quote}@`;
      let closeIdx = -1;
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j].startsWith(closePrefix)) {
          closeIdx = j;
          break;
        }
      }
      if (closeIdx !== -1) {
        const tail = lines[closeIdx].slice(2);
        const openerStripped = line.slice(0, line.lastIndexOf(`@${quote}`)) + `${quote}${quote}`;
        shellLines.push(`${openerStripped}${tail}`);
        heredocs.push({
          kind: classifyHeredocSegment(`${openerStripped} ${tail}`),
          body: lines.slice(i + 1, closeIdx).join("\n"),
        });
        i = closeIdx;
        continue;
      }
    }

    shellLines.push(line);
  }

  return { shellCode: shellLines.join("\n"), heredocs };
}

function findMatchingParen(text, openIndex) {
  let depth = 1;
  let inSingle = false;
  let inDouble = false;

  for (let i = openIndex + 1; i < text.length; i++) {
    const ch = text[i];
    if (inSingle) {
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === "\\" && i + 1 < text.length) {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === "(") {
      depth++;
    } else if (ch === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function lexShell(text, inlineCodePayloads, depth = 0) {
  if (depth > 4) return text;
  let out = "";

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (ch === "#" && (i === 0 || /[\s;&|({\r\n]/.test(text[i - 1]))) {
      const nl = text.indexOf("\n", i);
      if (nl === -1) break;
      out += "\n";
      i = nl;
      continue;
    }

    if (ch === "'") {
      const close = text.indexOf("'", i + 1);
      if (close === -1) {
        out += text.slice(i);
        break;
      }
      const inner = text.slice(i + 1, close);
      if (SHELL_WRAPPER_RE.test(out)) {
        out += ` ; ${lexShell(inner, inlineCodePayloads, depth + 1)} ; `;
      } else {
        if (CODE_RUNNER_RE.test(out)) inlineCodePayloads.push(inner);
        out += "''";
      }
      i = close;
      continue;
    }

    if (ch === '"') {
      const unwrap = SHELL_WRAPPER_RE.test(out);
      const isCodeRunner = !unwrap && CODE_RUNNER_RE.test(out);
      let j = i + 1;
      let inner = "";
      let subs = "";
      let closed = false;

      while (j < text.length) {
        const c = text[j];
        if (c === "\\" && j + 1 < text.length) {
          const next = text[j + 1];
          if ((unwrap || isCodeRunner) && (next === '"' || next === "\\" || next === "$" || next === "`")) {
            inner += next;
          } else {
            inner += c + next;
          }
          j += 2;
          continue;
        }
        if (c === "`" && text[j + 1] === '"') {
          inner += '"';
          j += 2;
          continue;
        }
        if (!unwrap && c === "$" && text[j + 1] === "(") {
          const closeParen = findMatchingParen(text, j + 1);
          if (closeParen !== -1) {
            subs += ` ; ${lexShell(text.slice(j + 2, closeParen), inlineCodePayloads, depth + 1)} ; `;
            j = closeParen + 1;
            continue;
          }
        }
        if (!unwrap && c === "`") {
          const closeTick = text.indexOf("`", j + 1);
          if (closeTick !== -1) {
            subs += ` ; ${lexShell(text.slice(j + 1, closeTick), inlineCodePayloads, depth + 1)} ; `;
            j = closeTick + 1;
            continue;
          }
        }
        if (c === '"') {
          closed = true;
          break;
        }
        inner += c;
        j++;
      }

      if (!closed) {
        out += text.slice(i);
        break;
      }
      if (unwrap) {
        out += ` ; ${lexShell(inner, inlineCodePayloads, depth + 1)} ; `;
      } else {
        if (isCodeRunner) inlineCodePayloads.push(inner);
        out += `${subs}""`;
      }
      i = j;
      continue;
    }

    out += ch;
  }

  return out;
}

function findDestructiveCodeApiMatch(text) {
  const apiMatch = text.match(DESTRUCTIVE_CODE_API_RE);
  if (apiMatch) return apiMatch[1] || apiMatch[2] || apiMatch[3];
  const importMatch = text.match(ESM_FS_DELETE_IMPORT_RE);
  if (importMatch) return `fs.${importMatch[1]}`;
  const subMatch = text.match(SUBPROCESS_DELETE_RE);
  if (subMatch) return subMatch[1];
  return null;
}

function findDestructiveShellLineMatch(maskedShell) {
  for (const re of DESTRUCTIVE_SHELL_PATTERNS) {
    const m = maskedShell.match(re);
    if (m) return m[1] || m[0].trim();
  }
  return null;
}

function findDestructiveInShellText(text, includeGitCheck) {
  const { shellCode, heredocs } = extractHeredocs(text);
  const inlineCodePayloads = [];
  const maskedShell = lexShell(shellCode, inlineCodePayloads);

  if (includeGitCheck) {
    for (const re of GIT_MUTATION_PATTERNS) {
      if (re.test(maskedShell)) {
        return {
          decision: "deny",
          reason:
            "Blocked Git mutation (add/commit/branch/switch). Leave changes unstaged for manual Git review.",
        };
      }
    }
  }

  const shellMatch = findDestructiveShellLineMatch(maskedShell);
  if (shellMatch) {
    return {
      decision: "ask",
      keyword: shellMatch,
    };
  }

  for (const payload of inlineCodePayloads) {
    const apiMatch = findDestructiveCodeApiMatch(payload);
    if (apiMatch) {
      return {
        decision: "ask",
        keyword: apiMatch,
      };
    }
  }

  for (const h of heredocs) {
    if (h.kind === "data") continue;
    if (h.kind === "shell") {
      const nested = findDestructiveInShellText(h.body, false);
      if (nested) return nested;
    } else if (h.kind === "code") {
      const apiMatch = findDestructiveCodeApiMatch(h.body);
      if (apiMatch) {
        return {
          decision: "ask",
          keyword: apiMatch,
        };
      }
    }
  }

  return null;
}

export function evaluate(toolName, args) {
  const name = String(toolName || "").toLowerCase();

  if (READ_TOOLS.has(name)) {
    const filePath = getFilePath(args);
    if (isCredentialPath(filePath)) {
      return {
        decision: "deny",
        reason:
          "Blocked raw read of a credential file. Inspect key names only with sensitive values redacted.",
      };
    }
    return null;
  }

  if (SHELL_TOOLS.has(name)) {
    const command = getShellCommand(args);
    if (!command) return null;

    const match = findDestructiveInShellText(command, true);
    if (!match) return null;
    if (match.decision === "deny") return match;
    return {
      decision: "ask",
      reason: `Command contains risky keyword "${match.keyword}". Explicit user confirmation required.`,
    };
  }

  if (WRITE_TOOLS.has(name)) {
    const filePath = getFilePath(args);
    const ext = path.extname(filePath).toLowerCase();
    const text = getWrittenText(args);
    if (!text) return null;

    if (SHELL_SCRIPT_EXTENSIONS.has(ext)) {
      const match = findDestructiveInShellText(text, false);
      if (match) {
        return {
          decision: "ask",
          reason: `Script write to ${path.basename(filePath)} contains risky keyword "${match.keyword}". Explicit user confirmation required.`,
        };
      }
      return null;
    }

    if (CODE_SCRIPT_EXTENSIONS.has(ext)) {
      const apiMatch = findDestructiveCodeApiMatch(text);
      if (apiMatch) {
        return {
          decision: "ask",
          reason: `Script write to ${path.basename(filePath)} contains risky keyword "${apiMatch}". Explicit user confirmation required.`,
        };
      }
    }
  }

  return null;
}

export function formatResponse(host, result) {
  if (!result) return {};
  if (host === "antigravity") {
    return {
      decision: result.decision === "ask" ? "force_ask" : result.decision,
      reason: result.reason,
    };
  }
  const decision = host === "codex" && result.decision === "ask" ? "deny" : result.decision;
  return {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: decision,
      permissionDecisionReason: result.reason,
    },
  };
}

function isMainModule() {
  if (!process.argv[1]) return false;
  const entry = path.resolve(process.argv[1]);
  const self = fileURLToPath(import.meta.url);
  if (process.platform === "win32") {
    return entry.toLowerCase() === self.toLowerCase();
  }
  return entry === self;
}

function main() {
  let hostArg = "";
  for (let i = 2; i < process.argv.length; i++) {
    if (process.argv[i] === "--host" && process.argv[i + 1]) {
      hostArg = process.argv[i + 1].toLowerCase();
    }
  }

  let raw = "";
  try {
    raw = fs.readFileSync(0, "utf8");
  } catch {
    process.stdout.write("{}");
    process.exit(0);
  }

  let payload;
  try {
    payload = raw.trim() ? JSON.parse(raw) : {};
  } catch {
    process.stdout.write("{}");
    process.exit(0);
  }

  const isAntigravity = Boolean(
    payload && typeof payload.toolCall === "object" && payload.toolCall !== null
  );
  const host = hostArg || (isAntigravity ? "antigravity" : "claude");
  const toolName = isAntigravity
    ? payload.toolCall.name
    : payload.tool_name || payload.toolName || payload.tool || "";
  const args = isAntigravity
    ? payload.toolCall.args || {}
    : payload.tool_input || payload.toolInput || payload.input || {};

  const result = evaluate(toolName, args);
  process.stdout.write(JSON.stringify(formatResponse(host, result)));
}

if (isMainModule()) {
  main();
}
