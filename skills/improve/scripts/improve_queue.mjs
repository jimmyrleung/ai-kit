import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const DEFAULT_OBS_DIR = path.join(os.homedir(), ".agents", "observations");
const DEFAULT_IMP_DIR = path.join(os.homedir(), ".agents", "improvements");
const DEFAULT_REPO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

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

function parseFrontmatter(raw) {
  const norm = raw.replace(/\r\n/g, "\n");
  if (!norm.startsWith("---\n")) return null;
  let endIdx = norm.indexOf("\n---\n", 4);
  let headerBytes = 0;
  if (endIdx !== -1) {
    headerBytes = Buffer.byteLength(norm.slice(0, endIdx + 5), "utf8");
  } else if (norm.endsWith("\n---")) {
    endIdx = norm.length - 4;
    headerBytes = Buffer.byteLength(norm, "utf8");
  } else {
    return null;
  }
  const fields = {};
  for (const line of norm.slice(4, endIdx).split("\n")) {
    const m = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line.trim());
    if (!m) continue;
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    fields[m[1].toLowerCase()] = val;
  }
  return { fields, headerBytes };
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
  let yamlGrouped = 0;
  for (const name of files) {
    const raw = fs.readFileSync(path.join(obsDir, name), "utf8");
    const fm = parseFrontmatter(raw);
    const target = fm?.fields?.target && fm.fields.target.toLowerCase() !== "none" ? fm.fields.target.trim().toLowerCase() : "";
    let key;
    if (target) {
      key = target;
      yamlGrouped++;
    } else {
      const slug = extractSlugTokens(name);
      const parts = slug.split(/[-_]+/).filter(Boolean);
      key = parts.slice(0, 2).join("-") || "misc";
    }
    if (!clusters.has(key)) clusters.set(key, { files: [], tags: {}, followUps: [] });
    const entry = clusters.get(key);
    entry.files.push(name);
    const tag = fm?.fields?.tag ? fm.fields.tag.trim().toLowerCase() : "";
    if (tag && tag !== "none") entry.tags[tag] = (entry.tags[tag] || 0) + 1;
    const followUp = fm?.fields?.follow_up_to ? fm.fields.follow_up_to.trim() : "";
    if (followUp && followUp.toLowerCase() !== "none") entry.followUps.push({ file: name, to: followUp });
  }

  const ranked = [...clusters.entries()]
    .filter(([, entry]) => entry.files.length >= minCount)
    .sort((a, b) => b[1].files.length - a[1].files.length || (a[0] < b[0] ? -1 : 1));

  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          scanned: files.length,
          yamlGrouped,
          clusters: ranked.map(([topic, entry]) => ({
            topic,
            count: entry.files.length,
            tags: entry.tags,
            followUps: entry.followUps,
            files: entry.files,
          })),
        },
        null,
        2
      )
    );
    return;
  }
  console.log(`improve-queue cluster: ${ranked.length} recurring topic(s) across ${files.length} observations (yamlTarget=${yamlGrouped}, min=${minCount})`);
  for (const [topic, entry] of ranked.slice(0, 30)) {
    const tagList = Object.entries(entry.tags)
      .sort((a, b) => b[1] - a[1])
      .map(([t, c]) => `${t}:${c}`)
      .join(", ");
    const tagSuffix = tagList ? ` [${tagList}]` : "";
    console.log(`  - ${topic} (${entry.files.length})${tagSuffix}: ${entry.files.slice(-3).join(", ")}`);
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

function runAudit(flags) {
  const repoDir = path.resolve(flags.repo || DEFAULT_REPO_DIR);
  const homeDir = path.resolve(flags.home || os.homedir());
  const maxLines = Number(flags["max-lines"] || 200);
  const maxBytes = Number(flags["max-bytes"] || 12288);

  const rootAgentsPath = path.join(repoDir, "root", "AGENTS.md");
  let rootAgents = { exists: false, lines: 0, bytes: 0 };
  if (fs.existsSync(rootAgentsPath)) {
    const raw = fs.readFileSync(rootAgentsPath, "utf8");
    rootAgents = {
      exists: true,
      lines: raw.replace(/\r\n/g, "\n").split("\n").length,
      bytes: Buffer.byteLength(raw, "utf8"),
    };
  }

  const skillsDir = path.join(repoDir, "skills");
  const liveSkills = [];
  let frontmatterBytes = 0;
  if (fs.existsSync(skillsDir)) {
    for (const name of fs.readdirSync(skillsDir).sort()) {
      const full = path.join(skillsDir, name);
      const stat = fs.lstatSync(full);
      if (stat.isSymbolicLink() || !stat.isDirectory()) continue;
      const skillMd = path.join(full, "SKILL.md");
      if (!fs.existsSync(skillMd)) continue;
      const raw = fs.readFileSync(skillMd, "utf8");
      const lines = raw.replace(/\r\n/g, "\n").split("\n").length;
      const bytes = Buffer.byteLength(raw, "utf8");
      const fm = parseFrontmatter(raw);
      const fmBytes = fm ? fm.headerBytes : 0;
      frontmatterBytes += fmBytes;
      liveSkills.push({ name, lines, bytes, frontmatterBytes: fmBytes });
    }
  }

  const oversized = liveSkills
    .filter((s) => s.lines > maxLines || s.bytes > maxBytes)
    .sort((a, b) => b.bytes - a.bytes || b.lines - a.lines);

  const hostRoots = [
    { label: "~/.claude/skills", dir: path.join(homeDir, ".claude", "skills") },
    { label: "~/.agents/skills", dir: path.join(homeDir, ".agents", "skills") },
  ];
  const unlinkedCopies = [];
  for (const hr of hostRoots) {
    if (!fs.existsSync(hr.dir)) continue;
    for (const name of fs.readdirSync(hr.dir).sort()) {
      const full = path.join(hr.dir, name);
      const stat = fs.lstatSync(full);
      if (!stat.isSymbolicLink() && stat.isDirectory()) {
        unlinkedCopies.push({ root: hr.label, name });
      }
    }
  }

  const summary = {
    repo: repoDir,
    thresholds: { maxLines, maxBytes },
    rootAgents,
    liveSkillCount: liveSkills.length,
    frontmatterBytes,
    alwaysLoadedBytes: rootAgents.bytes + frontmatterBytes,
    oversizedSkills: oversized,
    unlinkedHostSkillCopies: unlinkedCopies,
  };

  if (flags.json) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }
  console.log(
    `improve-queue audit: ${liveSkills.length} live skills | always-loaded=${summary.alwaysLoadedBytes} B (root/AGENTS.md=${rootAgents.bytes} B [${rootAgents.lines} lines] + frontmatter=${frontmatterBytes} B)`
  );
  if (oversized.length) {
    console.log(`  oversized SKILL.md (> ${maxLines} lines or > ${maxBytes} B): ${oversized.length}`);
    for (const s of oversized) console.log(`    - ${s.name}: ${s.lines} lines, ${s.bytes} B`);
  } else {
    console.log(`  oversized SKILL.md (> ${maxLines} lines or > ${maxBytes} B): 0`);
  }
  if (unlinkedCopies.length) {
    console.log(`  unlinked non-symlink skill dirs in host homes: ${unlinkedCopies.length}`);
    for (const u of unlinkedCopies) console.log(`    - ${u.root}/${u.name}`);
  } else {
    console.log("  unlinked non-symlink skill dirs in host homes: 0");
  }
}

const [cmd, ...rest] = process.argv.slice(2);
const { flags } = parseFlags(rest);
if (cmd === "pending") runPending(flags);
else if (cmd === "validate") runValidate(flags);
else if (cmd === "cluster") runCluster(flags);
else if (cmd === "record") runRecord(flags);
else if (cmd === "audit") runAudit(flags);
else {
  console.log("Usage: node improve_queue.mjs <pending|validate|cluster|record|audit> [options]");
  process.exit(cmd ? 2 : 0);
}
