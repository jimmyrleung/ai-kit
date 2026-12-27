import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const READONLY_AZ_VERBS = new Set(["show", "list", "get", "get-access-token"]);

function parseFlags(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      if (k === "json") flags[k] = true;
      else if (i + 1 < argv.length) flags[k] = argv[++i];
    } else {
      positional.push(a);
    }
  }
  return { flags, positional };
}

function runWorktreePin(argv) {
  const { flags } = parseFlags(argv);
  if (!flags.repo || !flags.dir || !flags.sha) {
    console.error("Usage: node kb-tf-preflight.mjs worktree-pin --repo <repoPath> --dir <worktreePath> --sha <rev> [--sparse <dir1,dir2>]");
    process.exit(2);
  }
  const repo = path.resolve(flags.repo);
  const wtDir = path.resolve(flags.dir);
  const targetSha = execFileSync("git", ["-C", repo, "rev-parse", flags.sha], { encoding: "utf8" }).trim();

  const primaryBranch = execFileSync("git", ["-C", repo, "rev-parse", "--abbrev-ref", "HEAD"], { encoding: "utf8" }).trim();
  const primaryHead = execFileSync("git", ["-C", repo, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const primaryDirty = execFileSync("git", ["-C", repo, "status", "--porcelain"], { encoding: "utf8" })
    .split(/\r?\n/)
    .filter(Boolean);

  if (fs.existsSync(wtDir)) {
    console.error(`Target worktree path already exists: ${wtDir}`);
    process.exit(1);
  }

  execFileSync("git", ["-C", repo, "worktree", "add", "--no-checkout", "--detach", wtDir, targetSha], { stdio: "inherit" });
  if (flags.sparse) {
    const dirs = String(flags.sparse).split(",").map((s) => s.trim()).filter(Boolean);
    execFileSync("git", ["-C", wtDir, "sparse-checkout", "set", "--cone", ...dirs], { stdio: "inherit" });
  }
  execFileSync("git", ["-C", wtDir, "checkout", targetSha], { stdio: "inherit" });
  const pinnedHead = execFileSync("git", ["-C", wtDir, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  if (pinnedHead !== targetSha) {
    console.error(`Worktree pin mismatch: expected ${targetSha}, got ${pinnedHead}`);
    process.exit(1);
  }

  console.log(
    JSON.stringify(
      {
        repo,
        worktree: wtDir,
        pinnedHead,
        primaryFingerprint: { branch: primaryBranch, head: primaryHead, dirtyCount: primaryDirty.length },
      },
      null,
      2
    )
  );
}

function runAzPaged(argv) {
  const { flags } = parseFlags(argv);
  const azBin = process.platform === "win32" ? "az.cmd" : "az";

  if (flags.url) {
    const items = [];
    let nextUrl = flags.url;
    let pages = 0;
    while (nextUrl) {
      pages++;
      const out = execFileSync(azBin, ["rest", "--method", "GET", "--url", nextUrl, "-o", "json"], {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      });
      const parsed = JSON.parse(out);
      if (Array.isArray(parsed.value)) {
        items.push(...parsed.value);
        nextUrl = parsed["@odata.nextLink"] || null;
      } else {
        items.push(parsed);
        nextUrl = null;
      }
    }
    console.log(JSON.stringify({ pages, count: items.length, value: items }, null, 2));
    return;
  }

  if (flags["az-args"]) {
    const tokens = String(flags["az-args"]).trim().split(/\s+/).filter(Boolean);
    const hasReadVerb = tokens.some((t) => READONLY_AZ_VERBS.has(t.toLowerCase()));
    if (!hasReadVerb || tokens.some((t) => /^(set|create|update|delete|apply|destroy|purge)$/i.test(t))) {
      console.error("Blocked non-read-only az command. Only show/list/get calls are allowed.");
      process.exit(1);
    }
    if (!tokens.includes("-o") && !tokens.includes("--output")) {
      tokens.push("-o", "json");
    }
    const out = execFileSync(azBin, tokens, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    process.stdout.write(out);
    return;
  }

  console.error("Usage: node kb-tf-preflight.mjs az-paged --url <graphUrl> | --az-args \"resource list -g <rg> --subscription <sub>\"");
  process.exit(2);
}

function flatten(obj, prefix = "", out = new Map()) {
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    out.set(prefix, JSON.stringify(obj));
    return out;
  }
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    flatten(v, next, out);
  }
  return out;
}

function runLedgerDiff(argv) {
  const { flags, positional } = parseFlags(argv);
  if (positional.length < 2) {
    console.error("Usage: node kb-tf-preflight.mjs ledger-diff <ledgerA.json> <ledgerB.json> [...] [--json]");
    process.exit(2);
  }

  const maps = positional.map((p) => ({
    name: path.basename(p),
    data: flatten(JSON.parse(fs.readFileSync(path.resolve(p), "utf8"))),
  }));

  const allKeys = new Set();
  for (const m of maps) for (const k of m.data.keys()) allKeys.add(k);

  const conflicts = [];
  for (const k of [...allKeys].sort()) {
    const present = maps.filter((m) => m.data.has(k));
    if (present.length < 2) continue;
    const distinct = new Set(present.map((m) => m.data.get(k)));
    if (distinct.size > 1) {
      conflicts.push({
        key: k,
        values: Object.fromEntries(present.map((m) => [m.name, JSON.parse(m.data.get(k))])),
      });
    }
  }

  if (flags.json) {
    console.log(JSON.stringify({ ledgers: positional.length, conflictsCount: conflicts.length, conflicts }, null, 2));
  } else {
    console.log(`ledger-diff: ${positional.length} ledgers compared | ${conflicts.length} contradiction(s)`);
    for (const c of conflicts) {
      console.log(`  - ${c.key}: ${JSON.stringify(c.values)}`);
    }
  }
  if (conflicts.length) process.exit(1);
}

function walkMd(dir, out = []) {
  const stat = fs.statSync(dir);
  if (stat.isFile()) return [dir];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMd(full, out);
    else if (entry.isFile() && entry.name.endsWith(".md")) out.push(full);
  }
  return out;
}

function runCiteSweep(argv) {
  const { flags } = parseFlags(argv);
  if (!flags.docs || !flags.span) {
    console.error("Usage: node kb-tf-preflight.mjs cite-sweep --docs <docsDir> --span <N-M> [--file <name.tf>] [--json]");
    process.exit(2);
  }
  const escapedSpan = flags.span.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const prefixedRe = flags.file
    ? new RegExp(`${flags.file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:${escapedSpan}\\b`, "g")
    : new RegExp(`[A-Za-z0-9_./-]+\\.tf(?:vars)?:${escapedSpan}\\b`, "g");
  const bareRe = new RegExp(`(?<![A-Za-z0-9_./-]):${escapedSpan}\\b`, "g");

  const docsRoot = path.resolve(flags.docs);
  const hits = [];
  for (const f of walkMd(docsRoot).sort()) {
    const lines = fs.readFileSync(f, "utf8").split(/\r?\n/);
    const rel = path.relative(docsRoot, f).replace(/\\/g, "/");
    lines.forEach((line, idx) => {
      const hasPrefixed = prefixedRe.test(line);
      prefixedRe.lastIndex = 0;
      const hasBare = bareRe.test(line);
      bareRe.lastIndex = 0;
      if (hasPrefixed || hasBare) {
        hits.push({
          file: rel,
          line: idx + 1,
          kind: hasPrefixed && hasBare ? "both" : hasPrefixed ? "prefixed" : "bare",
          text: line.trim(),
        });
      }
    });
  }

  if (flags.json) {
    console.log(JSON.stringify({ span: flags.span, hitsCount: hits.length, hits }, null, 2));
  } else {
    console.log(`cite-sweep (${flags.span}): ${hits.length} hit(s)`);
    for (const h of hits) {
      console.log(`  [${h.kind}] ${h.file}:${h.line}: ${h.text.slice(0, 140)}`);
    }
  }
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "worktree-pin") runWorktreePin(rest);
else if (cmd === "az-paged") runAzPaged(rest);
else if (cmd === "ledger-diff") runLedgerDiff(rest);
else if (cmd === "cite-sweep") runCiteSweep(rest);
else {
  console.log("Usage: node kb-tf-preflight.mjs <worktree-pin|az-paged|ledger-diff|cite-sweep> [options]");
  process.exit(cmd ? 2 : 0);
}
