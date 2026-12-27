import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const DEFAULT_CONFIG_ONLY_RE = /(?:^|\/)(?:appsettings(?:\.[^/]+)?\.json|global\.json|directory\.build\.(?:props|targets)|packages\.lock\.json|package-lock\.json|[^/]+\.csproj)$/i;

function parseArgs(argv) {
  const flags = { sourceId: "app", target: "origin/master", json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--repo") flags.repo = path.resolve(argv[++i]);
    else if (a === "--docs") flags.docs = path.resolve(argv[++i]);
    else if (a === "--target") flags.target = argv[++i];
    else if (a === "--baseline") flags.baseline = argv[++i];
    else if (a === "--source-id") flags.sourceId = argv[++i];
    else if (a === "--config-pattern") flags.configPattern = argv[++i];
    else if (a === "--json") flags.json = true;
  }
  return flags;
}

function git(repo, args, asBuffer = false) {
  return execFileSync("git", ["-C", repo, ...args], {
    encoding: asBuffer ? undefined : "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
}

function walkDocs(dir, out = []) {
  const stat = fs.statSync(dir);
  if (stat.isFile()) return [dir];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkDocs(full, out);
    else if (entry.isFile() && entry.name.endsWith(".md") && !entry.name.startsWith("_")) out.push(full);
  }
  return out;
}

function extractSection(text, heading) {
  const re = new RegExp(`^##\\s+${heading}\\s*$`, "m");
  const m = text.match(re);
  if (!m) return "";
  const start = m.index + m[0].length;
  const rest = text.slice(start);
  const next = rest.search(/^##\s+/m);
  return next === -1 ? rest : rest.slice(0, next);
}

function parseTableRows(section) {
  const rows = [];
  for (const line of section.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) continue;
    const cells = trimmed.split("|").slice(1, -1).map((c) => c.trim());
    if (!cells.length) continue;
    if (cells.every((c) => /^:?-+:?$/.test(c.replace(/\s/g, "")))) continue;
    rows.push(cells);
  }
  return rows;
}

function stripCode(s) {
  return (s || "").trim().replace(/^`|`$/g, "").trim();
}

function parseDoc(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const summaryRows = parseTableRows(extractSection(raw, "Summary"));
  let generatedFrom = "";
  let schema = "v1";
  for (const r of summaryRows) {
    if (r.length < 2) continue;
    const k = r[0].toLowerCase();
    if (k === "generated from") {
      const m = r[1].match(/\b([0-9a-f]{7,40})\b/i);
      if (m) generatedFrom = m[1];
    } else if (k === "schema") {
      schema = r[1].trim();
    }
  }

  const evidenceRows = parseTableRows(extractSection(raw, "Source Evidence"));
  const evidence = [];
  for (const r of evidenceRows.slice(1)) {
    if (r.length < 6) continue;
    evidence.push({
      sourceId: stripCode(r[0]),
      repoId: stripCode(r[1]),
      revision: stripCode(r[2]),
      manifest: stripCode(r[5]),
    });
  }

  const sfRows = parseTableRows(extractSection(raw, "Source Files"));
  const sourceFiles = [];
  for (const r of sfRows) {
    if (r[0]?.toLowerCase() === "source id" || r[0]?.toLowerCase() === "file" || r[0]?.toLowerCase() === "path") continue;
    if (r.length >= 4) {
      sourceFiles.push({
        sourceId: stripCode(r[0]),
        role: r[1],
        path: stripCode(r[2]).replace(/\\/g, "/"),
        sha256: stripCode(r[3]).replace(/^sha256:/i, "").toLowerCase(),
      });
    } else if (r.length >= 2 && r[0].includes("/")) {
      sourceFiles.push({
        sourceId: "app",
        role: r[1] || "",
        path: stripCode(r[0]).replace(/\\/g, "/"),
        sha256: "",
      });
    }
  }

  return { filePath, schema, generatedFrom, evidence, sourceFiles };
}

function isAncestor(repo, rev, targetSha) {
  if (!rev) return false;
  try {
    execFileSync("git", ["-C", repo, "merge-base", "--is-ancestor", rev, targetSha], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function blobHash(repo, targetSha, filePath, cache) {
  const key = `${targetSha}:${filePath}`;
  if (cache.has(key)) return cache.get(key);
  try {
    const buf = git(repo, ["cat-file", "blob", key], true);
    const hex = crypto.createHash("sha256").update(buf).digest("hex");
    cache.set(key, hex);
    return hex;
  } catch {
    cache.set(key, null);
    return null;
  }
}

function main() {
  const flags = parseArgs(process.argv.slice(2));
  if (!flags.repo || !flags.docs) {
    console.error("Usage: node kb-drift.mjs --repo <gitRepoPath> --docs <docsDir> [--target origin/master] [--baseline <sha>] [--source-id app] [--json]");
    process.exit(2);
  }

  const configRe = flags.configPattern ? new RegExp(flags.configPattern, "i") : DEFAULT_CONFIG_ONLY_RE;
  const targetSha = git(flags.repo, ["rev-parse", flags.target]).trim();
  const docFiles = walkDocs(flags.docs).sort();
  const blobCache = new Map();
  const referencedPaths = new Set();
  const results = [];

  for (const f of docFiles) {
    const rel = path.relative(flags.docs, f).replace(/\\/g, "/");
    const parsed = parseDoc(f);
    const ev = parsed.evidence.find((e) => e.sourceId === flags.sourceId);
    const docRev = ev?.revision || parsed.generatedFrom;
    const rows = parsed.sourceFiles.filter((r) => !flags.sourceId || r.sourceId === flags.sourceId);
    for (const r of rows) referencedPaths.add(r.path);

    if (!docRev || !isAncestor(flags.repo, docRev, targetSha)) {
      results.push({ doc: rel, status: "Unverifiable", reason: docRev ? `non-ancestor or missing rev ${docRev}` : "missing Generated From / Source Evidence rev", changed: [], missing: [], action: "review" });
      continue;
    }
    if (!rows.length) {
      results.push({ doc: rel, status: "Unverifiable", reason: "no Source Files rows found", changed: [], missing: [], action: "review" });
      continue;
    }

    const changed = [];
    const missing = [];
    let hasHashes = false;

    for (const r of rows) {
      const liveHex = blobHash(flags.repo, targetSha, r.path, blobCache);
      if (liveHex === null) {
        missing.push(r.path);
        continue;
      }
      if (r.sha256 && /^[0-9a-f]{64}$/.test(r.sha256)) {
        hasHashes = true;
        if (liveHex !== r.sha256) changed.push(r.path);
      } else {
        const baseHex = blobHash(flags.repo, docRev, r.path, blobCache);
        if (baseHex !== liveHex) changed.push(r.path);
      }
    }

    if (!changed.length && !missing.length) {
      results.push({ doc: rel, status: "Current", reason: hasHashes ? "all blob hashes match" : "no diff vs baseline", changed: [], missing: [], action: "skip" });
    } else {
      const allConfigOnly = !missing.length && changed.every((p) => configRe.test(p));
      results.push({
        doc: rel,
        status: "Stale",
        reason: missing.length ? `${missing.length} missing, ${changed.length} changed` : `${changed.length} changed`,
        changed,
        missing,
        action: allConfigOnly ? "metadata-only" : "content",
      });
    }
  }

  let uncovered = [];
  if (flags.baseline && isAncestor(flags.repo, flags.baseline, targetSha)) {
    const out = git(flags.repo, ["diff", "--name-status", `${flags.baseline}..${targetSha}`]);
    for (const line of out.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const parts = line.split("\t");
      const status = parts[0];
      const filePath = parts[parts.length - 1].replace(/\\/g, "/");
      if (!referencedPaths.has(filePath)) uncovered.push({ status, path: filePath });
    }
  }

  const counts = {
    total: results.length,
    current: results.filter((r) => r.status === "Current").length,
    staleContent: results.filter((r) => r.status === "Stale" && r.action === "content").length,
    staleMeta: results.filter((r) => r.status === "Stale" && r.action === "metadata-only").length,
    unverifiable: results.filter((r) => r.status === "Unverifiable").length,
    uncoveredChanges: uncovered.length,
  };

  if (flags.json) {
    console.log(JSON.stringify({ repo: flags.repo, target: flags.target, targetSha, counts, results, uncovered }, null, 2));
    return;
  }

  console.log(`kb-drift: target=${flags.target} (${targetSha.slice(0, 12)}) | ${counts.total} docs: ${counts.current} Current, ${counts.staleContent} Stale(content), ${counts.staleMeta} Stale(metadata-only), ${counts.unverifiable} Unverifiable`);
  const actionable = results.filter((r) => r.status !== "Current");
  if (actionable.length) {
    console.log("\n| Doc | Status | Action | Changed / Missing |");
    console.log("| --- | --- | --- | --- |");
    for (const r of actionable) {
      const files = [...r.changed, ...r.missing.map((m) => `(missing) ${m}`)].slice(0, 5).join(", ");
      const more = r.changed.length + r.missing.length > 5 ? ` (+${r.changed.length + r.missing.length - 5} more)` : "";
      console.log(`| \`${r.doc}\` | ${r.status} | ${r.action} | ${files || r.reason}${more} |`);
    }
  }
  if (uncovered.length) {
    console.log(`\nUncovered repo changes since ${flags.baseline} (${uncovered.length}):`);
    for (const u of uncovered.slice(0, 30)) console.log(`  ${u.status}\t${u.path}`);
    if (uncovered.length > 30) console.log(`  ... and ${uncovered.length - 30} more`);
  }
}

main();
