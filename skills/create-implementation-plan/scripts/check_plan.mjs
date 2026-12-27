import fs from "node:fs";
import path from "node:path";

const ID_RE = /\b(RF\d+|FR-\d+|AC-\d+|UT-\d+|IT-\d+|E2E-\d+|TR-\d+|TC-\d+)\b/g;
const RANGE_RE = /`(RF|FR-|AC-|UT-|IT-|E2E-|TR-|TC-)(\d+)`\s+(?:to|–|-|through)\s+`\1(\d+)`/g;

function parseArgs(argv) {
  const flags = { json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--spec-dir") flags.specDir = path.resolve(argv[++i]);
    else if (a === "--repo") flags.repo = path.resolve(argv[++i]);
    else if (a === "--json") flags.json = true;
    else if (!a.startsWith("--") && !flags.specDir) flags.specDir = path.resolve(a);
  }
  return flags;
}

function expandRanges(text) {
  return text.replace(RANGE_RE, (_, prefix, startStr, endStr) => {
    const width = startStr.length;
    const start = Number(startStr);
    const end = Number(endStr);
    if (end < start || end - start > 500) return _;
    const out = [];
    for (let i = start; i <= end; i++) {
      const num = prefix === "RF" ? String(i) : String(i).padStart(width, "0");
      out.push(`\`${prefix}${num}\``);
    }
    return out.join(" ");
  });
}

function extractIds(text) {
  const expanded = expandRanges(text);
  const ids = new Set();
  for (const m of expanded.matchAll(ID_RE)) ids.add(m[1]);
  return ids;
}

function expandBraces(pattern) {
  const m = pattern.match(/^(.*?)\{([^{}]*)\}(.*)$/);
  if (!m) return [pattern];
  return m[2].split(",").flatMap((v) => expandBraces(m[1] + v.trim() + m[3]));
}

function parseDepsFromTasksMd(tasksMdText, taskNums) {
  const deps = Object.fromEntries(taskNums.map((n) => [n, new Set()]));
  const numSet = new Set(taskNums);
  const lines = tasksMdText.split(/\r?\n/);
  let depCol = -1;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) {
      depCol = -1;
      continue;
    }
    const cells = trimmed.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length < 3) continue;
    if (cells.every((c) => /^:?-+:?$/.test(c.replace(/\s/g, "")))) continue;
    const hdrDep = cells.findIndex((c) => /depend/i.test(c));
    if (hdrDep !== -1 && /task/i.test(cells[0])) {
      depCol = hdrDep;
      continue;
    }
    if (depCol === -1 || depCol >= cells.length) continue;
    const idMatch = cells[0].match(/(?:task[_-]?|T|#)(\d{1,2})\b/i);
    if (!idMatch) continue;
    const n = idMatch[1].padStart(2, "0");
    if (!numSet.has(n)) continue;
    let depCell = cells[depCol];
    if (!depCell || /^(?:-|—|none|n\/a)$/i.test(depCell)) continue;
    depCell = depCell.replace(/(?:task[_-]?|T|#)(\d{1,2})\s+(?:to|–|-)\s+(?:task[_-]?|T|#)?(\d{1,2})/gi, (_, a, b) => {
      const out = [];
      for (let i = Number(a); i <= Number(b); i++) out.push(`T${i}`);
      return out.join(", ");
    });
    for (const dm of depCell.matchAll(/(?:task[_-]?|T|#)?(\d{1,2})\b/gi)) {
      const d = dm[1].padStart(2, "0");
      if (numSet.has(d) && d !== n) deps[n].add(d);
    }
  }
  return deps;
}

function parseDepsFromTaskFile(taskText, n, taskNums) {
  const numSet = new Set(taskNums);
  const found = new Set();
  for (const line of taskText.split(/\r?\n/)) {
    if (!/dependenc/i.test(line)) continue;
    if (/\bnone\b/i.test(line)) continue;
    for (const m of line.matchAll(/(?:task[_-]?|T)(\d{1,2})\b/gi)) {
      const d = m[1].padStart(2, "0");
      if (numSet.has(d) && d !== n) found.add(d);
    }
  }
  return found;
}

function detectCycles(deps) {
  const cycles = [];
  const state = new Map();
  const stack = [];
  const visit = (node) => {
    state.set(node, 1);
    stack.push(node);
    for (const next of deps[node] || []) {
      const st = state.get(next) || 0;
      if (st === 1) {
        const idx = stack.indexOf(next);
        cycles.push([...stack.slice(idx), next].join(" -> "));
      } else if (st === 0) {
        visit(next);
      }
    }
    stack.pop();
    state.set(node, 2);
  };
  for (const n of Object.keys(deps).sort()) {
    if (!state.get(n)) visit(n);
  }
  return cycles;
}

function getAncestors(deps, n, seen = new Set()) {
  for (const d of deps[n] || []) {
    if (!seen.has(d)) {
      seen.add(d);
      getAncestors(deps, d, seen);
    }
  }
  return seen;
}

function findRepoRoot(specDir) {
  let cur = specDir;
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(cur, ".git"))) return cur;
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return path.resolve(specDir, "../..");
}

function resolveCandidateExists(repoRoot, rawPath) {
  const clean = rawPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (fs.existsSync(path.resolve(repoRoot, clean))) return true;
  if (path.isAbsolute(rawPath) && fs.existsSync(rawPath)) return true;
  return false;
}

function main() {
  const flags = parseArgs(process.argv.slice(2));
  if (!flags.specDir || !fs.existsSync(flags.specDir)) {
    console.error("Usage: node check_plan.mjs --spec-dir <specs/slug> [--repo <repoRoot>] [--json]");
    process.exit(2);
  }
  const repoRoot = flags.repo || findRepoRoot(flags.specDir);
  const taskFiles = fs
    .readdirSync(flags.specDir)
    .filter((n) => /^task_\d+\.md$/i.test(n))
    .sort();
  if (!taskFiles.length) {
    console.error(`No task_NN.md files found under ${flags.specDir}`);
    process.exit(2);
  }

  const taskNums = taskFiles.map((f) => f.match(/^task_(\d+)\.md$/i)[1]);
  const taskTexts = Object.fromEntries(
    taskFiles.map((f, i) => [taskNums[i], fs.readFileSync(path.join(flags.specDir, f), "utf8")])
  );
  const tasksMdPath = path.join(flags.specDir, "tasks.md");
  const tasksMdText = fs.existsSync(tasksMdPath) ? fs.readFileSync(tasksMdPath, "utf8") : "";

  const definedIds = new Set();
  for (const specName of ["requirements.md", "techspec.md"]) {
    const p = path.join(flags.specDir, specName);
    if (fs.existsSync(p)) {
      for (const id of extractIds(fs.readFileSync(p, "utf8"))) definedIds.add(id);
    }
  }
  const coveredIds = extractIds(Object.values(taskTexts).join("\n") + "\n" + tasksMdText);
  const missingIds = [...definedIds].filter((id) => !coveredIds.has(id)).sort();

  const deps = parseDepsFromTasksMd(tasksMdText, taskNums);
  for (const n of taskNums) {
    for (const d of parseDepsFromTaskFile(taskTexts[n], n, taskNums)) {
      deps[n].add(d);
    }
  }
  const cycles = detectCycles(deps);

  const createdBy = new Map();
  const pathIssues = [];
  const taskActions = new Map();

  for (const n of taskNums) {
    const text = taskTexts[n];
    const secMatch = text.match(/##\s+Files involved([\s\S]*?)(?:\n##\s+|$)/i);
    if (!secMatch) continue;
    const actions = [];
    for (const line of secMatch[1].split(/\r?\n/)) {
      const km = line.match(/^\s*-\s*\*\*(\w+)\s*:\*\*/i) || line.match(/^\s*-\s*\*\*(\w+):\s*/i);
      if (!km) continue;
      const kind = km[1].toLowerCase();
      const cleaned = line.replace(/\([^)]*\)/g, "");
      for (const m of cleaned.matchAll(/`([^`]+)`/g)) {
        const token = m[1].trim();
        if (!token.includes("/") && !token.includes("\\") && !/\.[a-z0-9]+$/i.test(token)) continue;
        if (token.includes("*")) continue;
        for (const p of expandBraces(token)) {
          const norm = p.replace(/\\/g, "/").replace(/^\.\//, "");
          actions.push({ kind, path: norm });
          if (kind === "create") {
            if (!createdBy.has(norm)) createdBy.set(norm, []);
            createdBy.get(norm).push(n);
          }
        }
      }
    }
    taskActions.set(n, actions);
  }

  for (const n of taskNums) {
    const ancestors = getAncestors(deps, n);
    for (const act of taskActions.get(n) || []) {
      const existsOnDisk = resolveCandidateExists(repoRoot, act.path);
      if (act.kind === "create") {
        if (existsOnDisk) {
          pathIssues.push({ task: `task_${n}.md`, kind: "create-existing", path: act.path, message: `Marked Create but already exists on disk` });
        }
      } else if (["modify", "update", "delete", "edit", "remove"].includes(act.kind)) {
        const creators = createdBy.get(act.path) || [];
        const createdUpstream = creators.some((c) => c === n || ancestors.has(c));
        if (!existsOnDisk && !createdUpstream) {
          const hint = creators.length ? ` (created in task_${creators.join(",")}, missing dependency?)` : "";
          pathIssues.push({ task: `task_${n}.md`, kind: "missing-target", path: act.path, message: `Marked ${act.kind} but not on disk or upstream${hint}` });
        }
      }
    }
  }

  const summary = {
    specDir: flags.specDir,
    repoRoot,
    tasksCount: taskFiles.length,
    definedIdsCount: definedIds.size,
    missingIdsCount: missingIds.length,
    cyclesCount: cycles.length,
    pathIssuesCount: pathIssues.length,
  };

  if (flags.json) {
    console.log(JSON.stringify({ summary, missingIds, cycles, pathIssues }, null, 2));
  } else {
    console.log(`check-plan: ${summary.tasksCount} tasks | ${summary.definedIdsCount} spec IDs | ${summary.missingIdsCount} missing IDs | ${summary.cyclesCount} cycles | ${summary.pathIssuesCount} path issues`);
    if (missingIds.length) console.log(`  missing IDs: ${missingIds.join(", ")}`);
    if (cycles.length) console.log(`  cycles:\n    - ${cycles.join("\n    - ")}`);
    for (const p of pathIssues) console.log(`  [${p.kind}] ${p.task}: ${p.path} — ${p.message}`);
  }

  if (missingIds.length || cycles.length || pathIssues.length) process.exit(1);
}

main();
