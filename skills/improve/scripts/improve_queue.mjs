import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const DEFAULT_OBS_DIR = path.join(os.homedir(), ".agents", "observations");
const DEFAULT_IMP_DIR = path.join(os.homedir(), ".agents", "improvements");

function parseFlags(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      if (k === "json" || k === "pending-only" || k === "touch-state") flags[k] = true;
      else if (i + 1 < argv.length) flags[k] = argv[++i];
    } else {
      positional.push(a);
    }
  }
  return { flags, positional };
}

function parseCsvLine(line) {
  const fields = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

function escapeCsv(val) {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function loadIndexedObservations(impDir) {
  const indexed = new Set();
  if (!fs.existsSync(impDir)) return indexed;
  for (const name of fs.readdirSync(impDir)) {
    if (!name.endsWith("_observations.csv")) continue;
    const lines = fs.readFileSync(path.join(impDir, name), "utf8").split(/\r?\n/).filter((l) => l.trim());
    if (!lines.length) continue;
    const header = parseCsvLine(lines[0]);
    const obsIdx = header.findIndex((h) => h.trim().toLowerCase() === "observation");
    if (obsIdx === -1) continue;
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      if (cols[obsIdx]) indexed.add(cols[obsIdx].trim());
    }
  }
  return indexed;
}

function listObservations(obsDir) {
  if (!fs.existsSync(obsDir)) return [];
  return fs.readdirSync(obsDir).filter((n) => n.endsWith(".md")).sort();
}

function extractSlugTokens(filename) {
  const base = filename
    .replace(/\.md$/i, "")
    .replace(/^\d{14}_/, "")
    .replace(/^\d{4}-\d{2}-\d{2}[-_]/, "");
  return base.toLowerCase();
}

function runPending(flags) {
  const obsDir = path.resolve(flags["obs-dir"] || DEFAULT_OBS_DIR);
  const impDir = path.resolve(flags["imp-dir"] || DEFAULT_IMP_DIR);
  const all = listObservations(obsDir);
  const indexed = loadIndexedObservations(impDir);
  const pending = all.filter((f) => !indexed.has(f));

  if (flags.json) {
    console.log(JSON.stringify({ total: all.length, indexed: indexed.size, pendingCount: pending.length, pending }, null, 2));
    return;
  }
  console.log(`improve-queue pending: ${pending.length} unprocessed / ${all.length} total (${indexed.size} indexed)`);
  for (const f of pending.slice(0, 40)) console.log(`  - ${f}`);
  if (pending.length > 40) console.log(`  ... and ${pending.length - 40} more`);
}

function runValidate(flags) {
  const obsDir = path.resolve(flags["obs-dir"] || DEFAULT_OBS_DIR);
  const all = listObservations(obsDir);
  let withYaml = 0;
  let withoutYaml = 0;
  let tsSchema = 0;
  let dateSchema = 0;
  let otherSchema = 0;
  const brokenFm = [];

  for (const name of all) {
    if (/^\d{14}_/.test(name)) tsSchema++;
    else if (/^\d{4}-\d{2}-\d{2}/.test(name)) dateSchema++;
    else otherSchema++;

    const raw = fs.readFileSync(path.join(obsDir, name), "utf8").replace(/\r\n/g, "\n");
    if (raw.startsWith("---\n")) {
      withYaml++;
      if (raw.indexOf("\n---\n", 4) === -1 && !raw.endsWith("\n---")) {
        brokenFm.push(name);
      }
    } else {
      withoutYaml++;
    }
  }

  const summary = {
    total: all.length,
    schemas: { timestampPrefix: tsSchema, isoDatePrefix: dateSchema, other: otherSchema },
    frontmatter: { yaml: withYaml, nonYaml: withoutYaml, unclosed: brokenFm.length },
    brokenFm,
  };
  if (flags.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`improve-queue validate: ${all.length} observations | YAML=${withYaml} non-YAML=${withoutYaml} unclosed=${brokenFm.length}`);
    console.log(`  filenames: YYYYMMDDHHMMSS_=${tsSchema}, YYYY-MM-DD=${dateSchema}, other=${otherSchema}`);
    for (const b of brokenFm) console.log(`  ERROR unclosed frontmatter: ${b}`);
  }
  if (brokenFm.length) process.exit(1);
}

function runCluster(flags) {
  const obsDir = path.resolve(flags["obs-dir"] || DEFAULT_OBS_DIR);
  const impDir = path.resolve(flags["imp-dir"] || DEFAULT_IMP_DIR);
  const minCount = Number(flags["min-count"] || 2);
  const all = listObservations(obsDir);
  const indexed = flags["pending-only"] ? loadIndexedObservations(impDir) : new Set();
  const files = flags["pending-only"] ? all.filter((f) => !indexed.has(f)) : all;

  const clusters = new Map();
  for (const name of files) {
    const slug = extractSlugTokens(name);
    const parts = slug.split(/[-_]+/).filter(Boolean);
    const key = parts.slice(0, 2).join("-") || "misc";
    if (!clusters.has(key)) clusters.set(key, []);
    clusters.get(key).push(name);
  }

  const ranked = [...clusters.entries()]
    .filter(([, list]) => list.length >= minCount)
    .sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));

  if (flags.json) {
    console.log(JSON.stringify({ scanned: files.length, clusters: ranked.map(([topic, list]) => ({ topic, count: list.length, files: list })) }, null, 2));
    return;
  }
  console.log(`improve-queue cluster: ${ranked.length} recurring topic(s) across ${files.length} observations (min=${minCount})`);
  for (const [topic, list] of ranked.slice(0, 30)) {
    console.log(`  - ${topic} (${list.length}): ${list.slice(-3).join(", ")}`);
  }
}

function runRecord(flags) {
  const obsDir = path.resolve(flags["obs-dir"] || DEFAULT_OBS_DIR);
  const impDir = path.resolve(flags["imp-dir"] || DEFAULT_IMP_DIR);
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const csvPath = path.resolve(flags.csv || path.join(impDir, `${today}_observations.csv`));

  const rows = flags["row-json"]
    ? JSON.parse(fs.readFileSync(path.resolve(flags["row-json"]), "utf8"))
    : [
        {
          Observation: flags.obs,
          Candidate: flags.candidate || "",
          Disposition: flags.disposition || "Reviewed",
          ConfidencePct: flags.confidence || "",
          ScopeAndUncertainty: flags.scope || "",
        },
      ];
  const rowList = Array.isArray(rows) ? rows : [rows];
  if (!rowList.length || !rowList[0].Observation) {
    console.error("Provide --row-json <file.json> or --obs <filename> [--candidate ...] [--disposition ...] [--confidence ...] [--scope ...]");
    process.exit(2);
  }

  fs.mkdirSync(path.dirname(csvPath), { recursive: true });
  let header = ["Observation", "Candidate", "Disposition", "ConfidencePct", "ScopeAndUncertainty"];
  const existingObs = new Set();
  if (fs.existsSync(csvPath)) {
    const existingLines = fs.readFileSync(csvPath, "utf8").split(/\r?\n/).filter((l) => l.trim());
    if (existingLines.length) {
      header = parseCsvLine(existingLines[0]);
      const obsIdx = header.findIndex((h) => h.trim().toLowerCase() === "observation");
      for (let i = 1; i < existingLines.length; i++) {
        const c = parseCsvLine(existingLines[i]);
        if (obsIdx !== -1 && c[obsIdx]) existingObs.add(c[obsIdx].trim());
      }
    }
  } else {
    fs.writeFileSync(csvPath, header.join(",") + "\n", "utf8");
  }

  let added = 0;
  const toAppend = [];
  for (const r of rowList) {
    if (!r.Observation || existingObs.has(r.Observation.trim())) continue;
    existingObs.add(r.Observation.trim());
    toAppend.push(header.map((col) => escapeCsv(r[col] ?? "")).join(","));
    added++;
  }
  if (toAppend.length) {
    fs.appendFileSync(csvPath, toAppend.join("\n") + "\n", "utf8");
  }

  if (flags["touch-state"]) {
    const statePath = path.join(obsDir, "state.json");
    const tmpPath = `${statePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify({ lastExecutedAt: new Date().toISOString() }) + "\n", "utf8");
    fs.renameSync(tmpPath, statePath);
  }

  console.log(`improve-queue record: appended ${added} row(s) to ${csvPath}${flags["touch-state"] ? " and updated state.json" : ""}`);
}

const [cmd, ...rest] = process.argv.slice(2);
const { flags } = parseFlags(rest);
if (cmd === "pending") runPending(flags);
else if (cmd === "validate") runValidate(flags);
else if (cmd === "cluster") runCluster(flags);
else if (cmd === "record") runRecord(flags);
else {
  console.log("Usage: node improve_queue.mjs <pending|validate|cluster|record> [options]");
  process.exit(cmd ? 2 : 0);
}
