import fs from "node:fs";
import path from "node:path";

const SESSION_DIR_RE = /^(\d{4})(\d{2})(\d{2})\d{6}_(.+)$/;
const WEEK_DIR_RE = /^\d{8}-\d{8}_week$/;

function parseArgs(argv) {
  const opts = { mode: "plan", root: process.cwd(), weeks: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--plan") opts.mode = "plan";
    else if (a === "--apply") opts.mode = "apply";
    else if (a === "--json") opts.json = true;
    else if (a === "--weeks") opts.weeks = new Set(String(argv[++i]).split(",").map((s) => s.trim()).filter(Boolean));
    else if (!a.startsWith("--")) opts.root = path.resolve(a);
  }
  return opts;
}

function formatYmd(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

function weekRangeFor(year, month, day) {
  const d = new Date(year, month - 1, day);
  const sunday = new Date(d);
  sunday.setDate(d.getDate() - d.getDay());
  const saturday = new Date(sunday);
  saturday.setDate(sunday.getDate() + 6);
  return {
    id: `${formatYmd(sunday)}-${formatYmd(saturday)}_week`,
    start: formatYmd(sunday),
    end: formatYmd(saturday),
  };
}

function currentWeekId() {
  const now = new Date();
  return weekRangeFor(now.getFullYear(), now.getMonth() + 1, now.getDate()).id;
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(full, out);
    else if (e.isFile()) out.push(full);
  }
  return out;
}

function scanInboundLinks(repoRoot, sessionNames) {
  const hits = [];
  const targets = ["wiki", "specs", "INGEST.md", "README.md"];
  const mdFiles = [];
  for (const t of targets) {
    const full = path.join(repoRoot, t);
    if (!fs.existsSync(full)) continue;
    const st = fs.statSync(full);
    if (st.isFile()) mdFiles.push(full);
    else mdFiles.push(...walkFiles(full).filter((f) => f.endsWith(".md")));
  }
  for (const f of mdFiles) {
    const txt = fs.readFileSync(f, "utf8");
    for (const sName of sessionNames) {
      if (txt.includes(`sessions/${sName}`) || txt.includes(`sessions\\${sName}`)) {
        hits.push({ from: path.relative(repoRoot, f).replace(/\\/g, "/"), target: `sessions/${sName}` });
      }
    }
  }
  return hits;
}

function buildPlan(repoRoot) {
  const sessionsDir = path.join(repoRoot, "sessions");
  if (!fs.existsSync(sessionsDir)) {
    console.error(`No sessions/ directory found under ${repoRoot}`);
    process.exit(2);
  }
  const curWeek = currentWeekId();
  const buckets = new Map();
  const keptCurrent = [];
  const existingWeeks = [];
  const skillDraftNames = new Map();

  for (const entry of fs.readdirSync(sessionsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (WEEK_DIR_RE.test(entry.name)) {
      existingWeeks.push(entry.name);
      continue;
    }
    const m = entry.name.match(SESSION_DIR_RE);
    if (!m) continue;
    const week = weekRangeFor(Number(m[1]), Number(m[2]), Number(m[3]));
    if (week.id === curWeek) {
      keptCurrent.push(entry.name);
      continue;
    }
    if (!buckets.has(week.id)) buckets.set(week.id, []);
    const sPath = path.join(sessionsDir, entry.name);
    const files = walkFiles(sPath).map((f) => path.relative(sPath, f).replace(/\\/g, "/"));
    for (const rel of files) {
      if (rel.startsWith("skills/") && rel.endsWith(".md")) {
        const draftSlug = path.basename(rel, ".md");
        if (!skillDraftNames.has(draftSlug)) skillDraftNames.set(draftSlug, []);
        skillDraftNames.get(draftSlug).push(`${entry.name}/${rel}`);
      }
    }
    buckets.get(week.id).push({ name: entry.name, slug: m[4], path: sPath, files });
  }

  for (const list of buckets.values()) {
    list.sort((a, b) => (a.name < b.name ? 1 : -1));
  }

  const allTargetedNames = [...buckets.values()].flat().map((s) => s.name);
  const inboundLinks = scanInboundLinks(repoRoot, allTargetedNames);
  const duplicateDrafts = [...skillDraftNames.entries()]
    .filter(([, locs]) => locs.length > 1)
    .map(([name, locations]) => ({ name, count: locations.length, locations }));

  return { curWeek, keptCurrent, existingWeeks, buckets, duplicateDrafts, inboundLinks };
}

function copyFileSafe(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function applyConsolidation(repoRoot, plan, selectedWeeks) {
  const sessionsDir = path.join(repoRoot, "sessions");
  const report = [];

  for (const [weekId, sessions] of [...plan.buckets.entries()].sort()) {
    if (selectedWeeks && !selectedWeeks.has(weekId)) continue;
    const weekDir = path.join(sessionsDir, weekId);
    fs.mkdirSync(weekDir, { recursive: true });

    const logChunks = [];
    const summaryStubs = [];
    let decisionsCopied = 0;
    let skillsStaged = 0;
    let memoriesStaged = 0;
    let artifactsCopied = 0;

    for (const s of sessions) {
      const logFile = path.join(s.path, "LOGS.md");
      if (fs.existsSync(logFile)) {
        logChunks.push(`<!-- source: ${s.name} -->\n` + fs.readFileSync(logFile, "utf8").trim());
      } else {
        const altLogs = s.files.filter((f) => /^log/i.test(path.basename(f)) && f.endsWith(".md"));
        for (const al of altLogs) {
          logChunks.push(fs.readFileSync(path.join(s.path, al), "utf8").trim());
        }
      }

      const sumFile = path.join(s.path, "SUMMARY.md");
      if (fs.existsSync(sumFile)) {
        summaryStubs.push(`## ${s.name}\n\n` + fs.readFileSync(sumFile, "utf8").trim());
      }

      for (const rel of s.files) {
        const lower = rel.toLowerCase();
        const src = path.join(s.path, rel);
        if (lower === "logs.md" || lower === "summary.md") continue;

        if (lower.startsWith("decisions/")) {
          const dest = path.join(weekDir, "decisions", path.basename(rel));
          const finalDest = fs.existsSync(dest)
            ? path.join(weekDir, "decisions", `${s.name.slice(0, 8)}_${path.basename(rel)}`)
            : dest;
          copyFileSafe(src, finalDest);
          decisionsCopied++;
        } else if (lower.startsWith("skills/")) {
          const base = path.basename(rel, ".md");
          const skillSlug = base.toLowerCase() === "skill" ? path.basename(path.dirname(rel)) : base;
          const baseDir = path.join(weekDir, "skills", skillSlug);
          const destFile = fs.existsSync(path.join(baseDir, "SKILL.md"))
            ? path.join(weekDir, "skills", `${skillSlug}_${s.name.slice(0, 8)}`, "SKILL.md")
            : path.join(baseDir, "SKILL.md");
          copyFileSafe(src, destFile);
          skillsStaged++;
        } else if (lower.endsWith("long_term_memory.md") || lower.startsWith("long_term_memory/")) {
          const baseName = path.basename(rel);
          const destName = baseName.toLowerCase() === "long_term_memory.md" ? `${s.slug}_memory.md` : baseName;
          copyFileSafe(src, path.join(weekDir, "long_term_memory", destName));
          memoriesStaged++;
        } else {
          copyFileSafe(src, path.join(weekDir, "artifacts", s.slug, rel));
          artifactsCopied++;
        }
      }
    }

    if (logChunks.length) {
      const cleanedChunks = logChunks.map((c) => c.replace(/^<!-- source: [^\n]+ -->\n/, ""));
      fs.writeFileSync(path.join(weekDir, "LOGS.md"), cleanedChunks.join("\n\n---\n\n") + "\n", "utf8");
    }
    if (summaryStubs.length && !fs.existsSync(path.join(weekDir, "SUMMARY.md"))) {
      fs.writeFileSync(
        path.join(weekDir, "SUMMARY.md"),
        `# Weekly Summary (${weekId})\n\n` + summaryStubs.join("\n\n---\n\n") + "\n",
        "utf8"
      );
    }

    report.push({
      weekId,
      sessions: sessions.length,
      decisionsCopied,
      skillsStaged,
      memoriesStaged,
      artifactsCopied,
      originalsPreserved: true,
    });
  }

  return report;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const plan = buildPlan(opts.root);

  if (opts.mode === "plan") {
    const weeks = [...plan.buckets.entries()]
      .sort()
      .map(([weekId, list]) => ({
        weekId,
        sessions: list.length,
        files: list.reduce((acc, s) => acc + s.files.length, 0),
        sessionNames: list.map((s) => s.name),
      }));

    if (opts.json) {
      console.log(JSON.stringify({ currentWeek: plan.curWeek, keptCurrent: plan.keptCurrent, existingWeeks: plan.existingWeeks, weeks, duplicateDrafts: plan.duplicateDrafts, inboundLinks: plan.inboundLinks }, null, 2));
      return;
    }

    console.log(`consolidate-sessions plan (current week: ${plan.curWeek})`);
    console.log(`  kept (current week): ${plan.keptCurrent.length} | existing weekly dirs: ${plan.existingWeeks.length} | candidate weeks: ${weeks.length}`);
    for (const w of weeks) {
      console.log(`  - ${w.weekId}: ${w.sessions} session(s), ${w.files} file(s)`);
    }
    if (plan.duplicateDrafts.length) {
      console.log(`\nDuplicate skill draft names (${plan.duplicateDrafts.length}):`);
      for (const d of plan.duplicateDrafts) console.log(`  - ${d.name} (${d.count}x): ${d.locations.join(", ")}`);
    }
    if (plan.inboundLinks.length) {
      console.log(`\nInbound links to candidate sessions (${plan.inboundLinks.length}):`);
      for (const l of plan.inboundLinks) console.log(`  - ${l.from} -> ${l.target}`);
    }
    return;
  }

  const report = applyConsolidation(opts.root, plan, opts.weeks);
  if (opts.json) {
    console.log(JSON.stringify({ applied: report }, null, 2));
  } else {
    console.log(`consolidate-sessions apply: wrote ${report.length} weekly folder(s) (original session dirs preserved for explicit removal after review)`);
    for (const r of report) {
      console.log(`  - ${r.weekId}: ${r.sessions} sessions | decisions=${r.decisionsCopied} skills=${r.skillsStaged} memories=${r.memoriesStaged} artifacts=${r.artifactsCopied}`);
    }
  }
}

main();
