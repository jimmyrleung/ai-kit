import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

function localIsoTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const offMin = -now.getTimezoneOffset();
  const sign = offMin >= 0 ? "+" : "-";
  const abs = Math.abs(offMin);
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

function localDate() {
  return localIsoTimestamp().slice(0, 10);
}

function parseFlags(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
        flags[key] = argv[++i];
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(a);
    }
  }
  return { flags, positional };
}

function runDiff(argv) {
  const { flags, positional } = parseFlags(argv);
  const root = path.resolve(positional[0] || process.cwd());
  const scope = flags.path || "raw";
  const since = flags.since;
  const rows = [];

  if (since) {
    const out = execFileSync("git", ["-C", root, "diff", "--name-status", `${since}..HEAD`, "--", scope], { encoding: "utf8" });
    for (const line of out.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const parts = line.split("\t");
      const status = parts[0];
      const filePath = parts[parts.length - 1].replace(/\\/g, "/");
      rows.push({ status, path: filePath });
    }
  } else {
    const out = execFileSync("git", ["-C", root, "status", "--porcelain", "-uall", "--", scope], { encoding: "utf8" });
    for (const line of out.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const code = line.slice(0, 2).trim() || "M";
      let filePath = line.slice(3).trim();
      if (filePath.includes(" -> ")) filePath = filePath.split(" -> ").pop();
      filePath = filePath.replace(/^"|"$/g, "").replace(/\\/g, "/");
      rows.push({ status: code === "??" ? "A" : code, path: filePath });
    }
  }

  const byDomain = new Map();
  for (const r of rows) {
    const segs = r.path.split("/");
    const domain = segs.length > 2 ? `${segs[0]}/${segs[1]}` : segs[0];
    if (!byDomain.has(domain)) byDomain.set(domain, { A: 0, M: 0, D: 0, R: 0, files: [] });
    const bucket = byDomain.get(domain);
    const kind = r.status.startsWith("R") ? "R" : r.status[0];
    if (bucket[kind] !== undefined) bucket[kind]++;
    else bucket.M++;
    bucket.files.push(r);
  }

  if (flags.json) {
    console.log(JSON.stringify({ root, scope, since: since || "working-tree", total: rows.length, domains: Object.fromEntries(byDomain) }, null, 2));
    return;
  }

  console.log(`ingest-prep diff: ${rows.length} changed file(s) under ${scope} (${since ? `${since}..HEAD` : "working tree"})`);
  if (!rows.length) return;
  console.log("\n| Folder | Added | Modified | Deleted | Renamed | Total |");
  console.log("| --- | ---: | ---: | ---: | ---: | ---: |");
  for (const [domain, b] of [...byDomain.entries()].sort()) {
    console.log(`| \`${domain}\` | ${b.A} | ${b.M} | ${b.D} | ${b.R} | ${b.files.length} |`);
  }
  console.log("\n| Status | Source | Disposition |");
  console.log("| --- | --- | --- |");
  for (const r of rows) {
    console.log(`| ${r.status} | \`${r.path}\` | |`);
  }
}

function runBumpDates(argv) {
  const { flags, positional } = parseFlags(argv);
  const date = flags.date || localDate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    console.error(`Invalid --date '${date}' (expected YYYY-MM-DD)`);
    process.exit(2);
  }
  const dryRun = Boolean(flags["dry-run"]);
  if (!positional.length) {
    console.error("Provide one or more file paths to update.");
    process.exit(2);
  }

  const patterns = [
    /(Last updated in source:\s*)\d{4}-\d{2}-\d{2}/gi,
    /(\|\s*Last Updated\s*\|\s*)\d{4}-\d{2}-\d{2}(\s*\|)/gi,
    /(^last_updated:\s*)\d{4}-\d{2}-\d{2}/gim,
  ];

  let updatedFiles = 0;
  for (const target of positional) {
    const abs = path.resolve(target);
    const before = fs.readFileSync(abs, "utf8");
    let after = before;
    for (const re of patterns) {
      after = after.replace(re, (...args) => {
        const prefix = args[1];
        const suffix = typeof args[2] === "string" ? args[2] : "";
        return `${prefix}${date}${suffix}`;
      });
    }
    if (after !== before) {
      updatedFiles++;
      if (!dryRun) fs.writeFileSync(abs, after, "utf8");
      console.log(`${dryRun ? "[dry-run] " : ""}updated: ${target}`);
    } else {
      console.log(`unchanged: ${target}`);
    }
  }
  console.log(`bump-dates: ${updatedFiles}/${positional.length} file(s) ${dryRun ? "would update" : "updated"} to ${date}`);
}

function runScaffoldPage(argv) {
  const { flags, positional } = parseFlags(argv);
  const root = path.resolve(positional[0] || process.cwd());
  if (!flags.path || !flags.type || !flags.title) {
    console.error("Required: --path <wiki/.../slug.md> --type <Type> --title <Title>");
    process.exit(2);
  }
  const abs = path.resolve(root, flags.path);
  if (fs.existsSync(abs) && !flags.force) {
    console.error(`File already exists: ${abs} (pass --force to overwrite)`);
    process.exit(1);
  }
  const tags = flags.tags ? String(flags.tags).split(",").map((s) => s.trim()).filter(Boolean) : [];
  const by = flags.by || "human:user";
  const lines = [
    "---",
    `type: ${flags.type}`,
    `title: ${JSON.stringify(flags.title)}`,
  ];
  if (flags.description) lines.push(`description: ${JSON.stringify(flags.description)}`);
  if (tags.length) lines.push(`tags: [${tags.join(", ")}]`);
  lines.push("generated:", `  by: ${by}`, `  at: ${localIsoTimestamp()}`);
  if (flags["source-resource"]) {
    const sid = flags["source-id"] || "primary-source";
    lines.push("sources:", `  - id: ${sid}`, `    resource: ${flags["source-resource"]}`);
    if (flags["source-title"]) lines.push(`    title: ${JSON.stringify(flags["source-title"])}`);
  }
  lines.push("---", "", "# Overview", "", "");
  if (flags["source-resource"]) {
    const sid = flags["source-id"] || "primary-source";
    lines.push(`[^${sid}]: ${flags["source-title"] || flags["source-resource"]}`, "");
  }

  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, lines.join("\n"), "utf8");
  console.log(`scaffolded: ${abs}`);
}

function runLogEntry(argv) {
  const { flags, positional } = parseFlags(argv);
  const root = path.resolve(positional[0] || process.cwd());
  if (!flags.op || !flags.text) {
    console.error("Required: --op <Ingest|Query|Lint|Update> --text <entry text>");
    process.exit(2);
  }
  const date = flags.date || localDate();
  const logPath = path.join(root, "wiki", "log.md");
  if (!fs.existsSync(logPath)) {
    console.error(`Missing ${logPath}`);
    process.exit(2);
  }
  const raw = fs.readFileSync(logPath, "utf8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const lines = raw.split(/\r?\n/);
  const heading = `## ${date}`;
  const entryLine = `- **${flags.op}** — ${flags.text}`;

  const headingIdx = lines.findIndex((l) => l.trim() === heading);
  if (headingIdx !== -1) {
    let insertAt = headingIdx + 1;
    while (insertAt < lines.length && lines[insertAt].trim() === "") insertAt++;
    lines.splice(insertAt, 0, entryLine);
  } else {
    let firstH2 = lines.findIndex((l) => /^##\s+\d{4}-\d{2}-\d{2}/.test(l));
    if (firstH2 === -1) firstH2 = lines.length;
    lines.splice(firstH2, 0, heading, "", entryLine, "");
  }

  const next = lines.join(eol);
  if (flags["dry-run"]) {
    console.log(next.split(/\r?\n/).slice(0, 20).join("\n"));
  } else {
    fs.writeFileSync(logPath, next, "utf8");
    console.log(`logged under ${heading} in ${logPath}`);
  }
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "diff") runDiff(rest);
else if (cmd === "bump-dates") runBumpDates(rest);
else if (cmd === "scaffold-page") runScaffoldPage(rest);
else if (cmd === "log-entry") runLogEntry(rest);
else {
  console.log("Usage: node ingest-prep.mjs <diff|bump-dates|scaffold-page|log-entry> [options]");
  process.exit(cmd ? 2 : 0);
}
