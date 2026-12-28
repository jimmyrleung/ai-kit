import fs from "node:fs";
import path from "node:path";

const SCRIPT_EXTENSIONS = new Set([
  ".ps1",
  ".sh",
  ".bash",
  ".cmd",
  ".bat",
  ".mjs",
  ".cjs",
  ".js",
  ".py",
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

const DESTRUCTIVE_CMD_RE = /\b(rm|del|delete|reset|remove|prune)\b/i;
const DESTRUCTIVE_SCRIPT_RE =
  /\b(rm|del|Remove-Item|rmSync|rmdirSync|unlinkSync|shutil\.rmtree|os\.remove|os\.unlink|DELETE\s+FROM|prune)\b/i;

const GIT_PREFIX = String.raw`(?:^|[;&|\r\n(]\s*)git\b(?:\s+(?:-C\s+(?:"[^"]+"|'[^']+'|\S+)|--git-dir(?:=\S+|\s+\S+)|--work-tree(?:=\S+|\s+\S+)|-c\s+\S+))*`;
const GIT_MUTATION_PATTERNS = [
  new RegExp(`${GIT_PREFIX}\\s+(add|commit|switch)\\b`, "i"),
  new RegExp(`${GIT_PREFIX}\\s+checkout\\s+(?:-[bB]|--orphan)\\b`, "i"),
  new RegExp(
    `${GIT_PREFIX}\\s+branch\\s+(?:-[dDmMcC]|--delete|--move|--copy)\\b`,
    "i"
  ),
  new RegExp(
    `${GIT_PREFIX}\\s+branch\\s+(?!-)[a-zA-Z0-9._/-]+`,
    "i"
  ),
];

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

function evaluate(toolName, args) {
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

    for (const re of GIT_MUTATION_PATTERNS) {
      if (re.test(command)) {
        return {
          decision: "deny",
          reason:
            "Blocked Git mutation (add/commit/branch/switch). Leave changes unstaged for manual Git review.",
        };
      }
    }

    const destructiveMatch = command.match(DESTRUCTIVE_CMD_RE);
    if (destructiveMatch) {
      return {
        decision: "ask",
        reason: `Command contains risky keyword "${destructiveMatch[1]}". Explicit user confirmation required.`,
      };
    }
    return null;
  }

  if (WRITE_TOOLS.has(name)) {
    const filePath = getFilePath(args);
    const ext = path.extname(filePath).toLowerCase();
    if (!SCRIPT_EXTENSIONS.has(ext)) return null;

    const text = getWrittenText(args);
    const match = text.match(DESTRUCTIVE_SCRIPT_RE);
    if (match) {
      return {
        decision: "ask",
        reason: `Script write to ${path.basename(filePath)} contains risky keyword "${match[1]}". Explicit user confirmation required.`,
      };
    }
  }

  return null;
}

function formatResponse(host, result) {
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

const isAntigravity = Boolean(payload && typeof payload.toolCall === "object" && payload.toolCall !== null);
const host = hostArg || (isAntigravity ? "antigravity" : "claude");
const toolName = isAntigravity
  ? payload.toolCall.name
  : payload.tool_name || payload.toolName || payload.tool || "";
const args = isAntigravity
  ? payload.toolCall.args || {}
  : payload.tool_input || payload.toolInput || payload.input || {};

const result = evaluate(toolName, args);
process.stdout.write(JSON.stringify(formatResponse(host, result)));
