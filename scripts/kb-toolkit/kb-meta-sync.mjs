import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const SECRET_PATTERNS = [
  { name: "private-key", re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: "azure-key", re: /\b(?:AccountKey|SharedAccessKey)=[A-Za-z0-9+/=]{20,}/ },
  { name: "github-pat", re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/ },
  { name: "bearer-token", re: /\bBearer\s+[A-Za-z0-9._-]{25,}\b/ },
  { name: "pg-cred-uri", re: /postgres(?:ql)?:\/\/[^:\s`"'<>]+:(?!<|REDACTED|\$\{)[^@\s`"'<>]{4,}@/i },
];

function cmpOrdinal(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function stripCode(s) {
  return (s || "").trim().replace(/^`|`$/g, "").trim();
}

function computeManifestDigest(rows, trailingLf = false) {
  const sorted = [...rows].sort(
    (a, b) => cmpOrdinal(a.sourceId, b.sourceId) || cmpOrdinal(a.path, b.path) || cmpOrdinal(a.role, b.role)
  );
  const payload =
    sorted.map((r) => `${r.sourceId}\t${r.path}\t${r.role}\t${r.sha256.toLowerCase()}`).join("\n") +
    (trailingLf ? "\n" : "");
  return "sha256:" + crypto.createHash("sha256").update(payload, "utf8").digest("hex");
}

function walkDocs(target, out = []) {
  const stat = fs.statSync(target);
  if (stat.isFile()) return [target];
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    const full = path.join(target, entry.name);
    if (entry.isDirectory()) walkDocs(full, out);
    else if (entry.isFile() && entry.name.endsWith(".md") && !entry.name.startsWith("_")) out.push(full);
  }
  return out;
}

function parseFlags(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      if (k === "dry-run" || k === "json") flags[k] = true;
      else if (i + 1 < argv.length) flags[k] = argv[++i];
    } else {
      positional.push(a);
    }
  }
  return { flags, positional };
}

function parseDocTables(raw) {
  const lines = raw.split(/\r?\n/);
  const getSectionRange = (heading) => {
    const start = lines.findIndex((l) => l.trim() === `## ${heading}`);
    if (start === -1) return null;
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (/^##\s+/.test(lines[i])) {
        end = i;
        break;
      }
    }
    return { start, end };
  };

  const evRange = getSectionRange("Source Evidence");
  const sfRange = getSectionRange("Source Files");
  const evidence = [];
  const sourceFiles = [];

  if (evRange) {
    for (let i = evRange.start + 1; i < evRange.end; i++) {
      const t = lines[i].trim();
      if (!t.startsWith("|")) continue;
      const cells = t.split("|").slice(1, -1).map((c) => c.trim());
      if (cells.length < 6 || cells[0] === "Source ID" || cells.every((c) => /^:?-+:?$/.test(c.replace(/\s/g, "")))) continue;
      evidence.push({
        lineIdx: i,
        cells,
        sourceId: stripCode(cells[0]),
        revision: stripCode(cells[2]),
        manifest: stripCode(cells[5]),
      });
    }
  }

  if (sfRange) {
    for (let i = sfRange.start + 1; i < sfRange.end; i++) {
      const t = lines[i].trim();
      if (!t.startsWith("|")) continue;
      const cells = t.split("|").slice(1, -1).map((c) => c.trim());
      if (cells.length < 4 || cells[0] === "Source ID" || cells.every((c) => /^:?-+:?$/.test(c.replace(/\s/g, "")))) continue;
      sourceFiles.push({
        lineIdx: i,
        cells,
        sourceId: stripCode(cells[0]),
        role: cells[1],
        path: stripCode(cells[2]).replace(/\\/g, "/"),
        sha256: stripCode(cells[3]).replace(/^sha256:/i, "").toLowerCase(),
      });
    }
  }

  return { lines, evRange, sfRange, evidence, sourceFiles };
}

function gitBlobHash(repo, rev, relPath, cache) {
  const key = `${rev}:${relPath}`;
  if (cache.has(key)) return cache.get(key);
  try {
    const buf = execFileSync("git", ["-C", repo, "cat-file", "blob", key], { maxBuffer: 64 * 1024 * 1024 });
    const hex = crypto.createHash("sha256").update(buf).digest("hex");
    cache.set(key, hex);
    return hex;
  } catch {
    cache.set(key, null);
    return null;
  }
}

function runVerify(argv) {
  const { flags, positional } = parseFlags(argv);
  const target = positional[0] || flags.docs;
  if (!target) {
    console.error("Usage: node kb-meta-sync.mjs verify <docsDirOrFile> [--repo <gitRepo> --target <rev> --source-id app] [--json]");
    process.exit(2);
  }

  const files = walkDocs(path.resolve(target)).sort();
  const repo = flags.repo ? path.resolve(flags.repo) : null;
  const rev = repo ? execFileSync("git", ["-C", repo, "rev-parse", flags.target || "origin/master"], { encoding: "utf8" }).trim() : null;
  const sourceIdFilter = flags["source-id"] || null;
  const cache = new Map();
  const failures = [];
  let checkedManifests = 0;
  let checkedBlobs = 0;

  for (const f of files) {
    const raw = fs.readFileSync(f, "utf8");
    const rel = path.relative(path.resolve(target), f).replace(/\\/g, "/") || path.basename(f);

    if (raw.includes("\r\n") && /(?:^|[^\r])\n/.test(raw)) {
      failures.push({ file: rel, rule: "mixed-eol", message: "Mixed CRLF and LF line endings" });
    }
    for (const sp of SECRET_PATTERNS) {
      if (sp.re.test(raw)) {
        failures.push({ file: rel, rule: "secret-pattern", message: `Matched secret pattern '${sp.name}'` });
      }
    }

    const { evidence, sourceFiles, lines, evRange } = parseDocTables(raw);
    if (!evidence.length || !sourceFiles.length) continue;
    const evBlock = evRange ? lines.slice(evRange.start, evRange.end).join("\n") : "";
    const declaresTrailingLf = /each ending in LF/i.test(evBlock);

    for (const ev of evidence) {
      const rows = sourceFiles.filter((r) => r.sourceId === ev.sourceId);
      if (!rows.length) continue;
      if (rows.some((r) => !/^[0-9a-f]{64}$/.test(r.sha256))) {
        failures.push({ file: rel, rule: "invalid-row-hash", message: `Source ID '${ev.sourceId}' has a non-64-hex SHA-256 row` });
        continue;
      }
      checkedManifests++;
      const expected = computeManifestDigest(rows, declaresTrailingLf);
      if (ev.manifest.toLowerCase() !== expected) {
        failures.push({ file: rel, rule: "manifest-mismatch", message: `Source ID '${ev.sourceId}' manifest expected ${expected}, found ${ev.manifest}` });
      }
    }

    if (repo && rev) {
      for (const r of sourceFiles) {
        if (sourceIdFilter && r.sourceId !== sourceIdFilter) continue;
        checkedBlobs++;
        const live = gitBlobHash(repo, rev, r.path, cache);
        if (!live) {
          failures.push({ file: rel, rule: "missing-blob", message: `Source path '${r.path}' not found at ${rev.slice(0, 12)}` });
        } else if (live !== r.sha256) {
          failures.push({ file: rel, rule: "blob-mismatch", message: `Hash drift on '${r.path}': doc=${r.sha256.slice(0, 12)} live=${live.slice(0, 12)}` });
        }
      }
    }
  }

  const summary = { files: files.length, checkedManifests, checkedBlobs, failures: failures.length };
  if (flags.json) {
    console.log(JSON.stringify({ summary, failures }, null, 2));
  } else {
    console.log(`kb-meta-sync verify: ${summary.files} files | ${summary.checkedManifests} manifests | ${summary.checkedBlobs} blobs | ${summary.failures} failures`);
    for (const item of failures.slice(0, 40)) {
      console.log(`  [${item.rule}] ${item.file}: ${item.message}`);
    }
    if (failures.length > 40) console.log(`  ... and ${failures.length - 40} more`);
  }
  if (failures.length) process.exit(1);
}

function runRefreshMeta(argv) {
  const { flags, positional } = parseFlags(argv);
  if (!flags.repo || !positional.length) {
    console.error("Usage: node kb-meta-sync.mjs refresh-meta --repo <gitRepo> [--target origin/master] [--source-id app] [--date YYYY-MM-DD] --change \"...\" --reason \"...\" [--dry-run] <doc1> [doc2 ...]");
    process.exit(2);
  }
  const repo = path.resolve(flags.repo);
  const targetSha = execFileSync("git", ["-C", repo, "rev-parse", flags.target || "origin/master"], { encoding: "utf8" }).trim();
  const sourceId = flags["source-id"] || "app";
  const today = flags.date || new Date().toISOString().slice(0, 10);
  const change = flags.change || `Metadata-only refresh at ${targetSha.slice(0, 7)}: recomputed Source Files SHA-256 hashes and Manifest SHA-256.`;
  const reason = flags.reason || `Target source ${targetSha.slice(0, 7)} (metadata-only).`;
  const dryRun = Boolean(flags["dry-run"]);
  const cache = new Map();

  for (const docArg of positional) {
    const abs = path.resolve(docArg);
    const raw = fs.readFileSync(abs, "utf8");
    const eol = raw.includes("\r\n") ? "\r\n" : "\n";
    const parsed = parseDocTables(raw);
    const lines = [...parsed.lines];

    for (let i = 0; i < lines.length; i++) {
      if (/^\|\s*Last Updated\s*\|/i.test(lines[i])) {
        lines[i] = lines[i].replace(/\d{4}-\d{2}-\d{2}/, today);
      } else if (/^\|\s*Generated From\s*\|/i.test(lines[i])) {
        lines[i] = lines[i].replace(/`?[0-9a-f]{7,40}`?/i, `\`${targetSha}\``);
      }
    }

    const updatedRows = [];
    for (const r of parsed.sourceFiles) {
      if (r.sourceId !== sourceId) {
        updatedRows.push(r);
        continue;
      }
      const liveHex = gitBlobHash(repo, targetSha, r.path, cache);
      if (!liveHex) {
        console.error(`ERROR ${docArg}: missing source path '${r.path}' at ${targetSha.slice(0, 12)}`);
        process.exit(1);
      }
      const nextCells = [...r.cells];
      nextCells[3] = liveHex;
      lines[r.lineIdx] = `| ${nextCells.join(" | ")} |`;
      updatedRows.push({ ...r, sha256: liveHex });
    }

    for (const ev of parsed.evidence) {
      if (ev.sourceId !== sourceId) continue;
      const rowsForId = updatedRows.filter((r) => r.sourceId === ev.sourceId);
      const nextDigest = computeManifestDigest(rowsForId);
      const nextCells = [...ev.cells];
      nextCells[2] = targetSha;
      nextCells[5] = nextDigest;
      lines[ev.lineIdx] = `| ${nextCells.join(" | ")} |`;
    }

    const clStart = lines.findIndex((l) => l.trim() === "## Change Log");
    if (clStart !== -1) {
      let lastRow = -1;
      for (let i = clStart + 1; i < lines.length; i++) {
        if (/^##\s+/.test(lines[i])) break;
        if (lines[i].trim().startsWith("|")) lastRow = i;
      }
      if (lastRow !== -1) {
        lines.splice(lastRow + 1, 0, `| ${today} | ${change} | ${reason} |`);
      }
    }

    if (dryRun) {
      console.log(`[dry-run] would update ${docArg} -> ${targetSha.slice(0, 12)}`);
    } else {
      fs.writeFileSync(abs, lines.join(eol), "utf8");
      console.log(`updated ${docArg} -> ${targetSha.slice(0, 12)}`);
    }
  }
}

function runLedgerPrepend(argv) {
  const { flags } = parseFlags(argv);
  if (!flags.ledger) {
    console.error("Usage: node kb-meta-sync.mjs ledger-prepend --ledger <path/_doc-runs.md> (--json-file <row.json> | --date ... --command ... --scope ... --sha-range ... --docs-touched ... --notes ...) [--dry-run]");
    process.exit(2);
  }
  const row = flags["json-file"]
    ? JSON.parse(fs.readFileSync(path.resolve(flags["json-file"]), "utf8"))
    : {
        date: flags.date || new Date().toISOString().slice(0, 10),
        command: flags.command || "",
        scope: flags.scope || "",
        shaRange: flags["sha-range"] || "",
        docsTouched: flags["docs-touched"] || "",
        notes: flags.notes || "",
      };

  const abs = path.resolve(flags.ledger);
  const raw = fs.readFileSync(abs, "utf8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const lines = raw.split(/\r?\n/);

  let insertIdx = -1;
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^\|\s*Date\s*\|/i.test(lines[i]) && /^\|[\s:-]+\|/.test(lines[i + 1])) {
      insertIdx = i + 2;
      break;
    }
  }
  if (insertIdx === -1) {
    console.error(`Could not find '| Date | ...' table header in ${abs}`);
    process.exit(2);
  }

  const newLine = `| ${row.date} | ${row.command} | ${row.scope} | ${row.shaRange} | ${row.docsTouched} | ${row.notes} |`;
  lines.splice(insertIdx, 0, newLine);

  if (flags["dry-run"]) {
    console.log(`[dry-run] would prepend at line ${insertIdx + 1}:\n${newLine}`);
  } else {
    fs.writeFileSync(abs, lines.join(eol), "utf8");
    console.log(`prepended run row to ${abs}`);
  }
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "verify") runVerify(rest);
else if (cmd === "refresh-meta") runRefreshMeta(rest);
else if (cmd === "ledger-prepend") runLedgerPrepend(rest);
else {
  console.log("Usage: node kb-meta-sync.mjs <verify|refresh-meta|ledger-prepend> [options]");
  process.exit(cmd ? 2 : 0);
}
