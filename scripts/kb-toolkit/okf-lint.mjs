import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;
const ACTOR_RE = /^(?:human:[a-zA-Z0-9._-]+|process:[a-zA-Z0-9._-]+|[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+)$/;
const VALID_STATUS = new Set(["draft", "stable", "deprecated"]);

function parseArgs(argv) {
  const opts = { root: process.cwd(), files: [], strict: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--strict") opts.strict = true;
    else if (a === "--json") opts.json = true;
    else if (a === "--files") {
      while (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
        opts.files.push(argv[++i]);
      }
    } else if (!a.startsWith("--") && opts.root === process.cwd() && i === 0) {
      opts.root = path.resolve(a);
    }
  }
  return opts;
}

async function loadYamlParser(vaultRoot) {
  const candidate = path.join(vaultRoot, "tools", "html-wiki", "node_modules", "yaml", "dist", "index.js");
  if (fs.existsSync(candidate)) {
    const mod = await import(pathToFileURL(candidate).href);
    return (text) => mod.parse(text);
  }
  const pkgPath = path.join(vaultRoot, "tools", "html-wiki", "node_modules", "yaml", "package.json");
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    const entry = pkg.exports?.["."]?.import || pkg.module || pkg.main;
    if (entry) {
      const mod = await import(pathToFileURL(path.join(path.dirname(pkgPath), entry)).href);
      return (text) => mod.parse(text);
    }
  }
  return null;
}

function walkMd(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMd(full, out);
    else if (entry.isFile() && entry.name.endsWith(".md")) out.push(full);
  }
  return out;
}

function walkFiles(dir, base = dir, out = new Map()) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).replace(/\\/g, "/");
    if (entry.isDirectory()) walkFiles(full, base, out);
    else if (entry.isFile()) out.set(rel, full);
  }
  return out;
}

function slugify(heading) {
  return heading
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]+)\]\((?:[^()\r\n]|\([^()\r\n]*\))+\)/g, "$1")
    .replace(/\[\^[^\]]+\]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
    .replace(/ /g, "-");
}

function stripCode(text) {
  return text
    .replace(/^```[\s\S]*?^```/gm, "")
    .replace(/^~~~[\s\S]*?^~~~/gm, "")
    .replace(/`[^`\n]*`/g, "");
}

function extractHeadings(body) {
  const cleaned = body
    .replace(/^```[\s\S]*?^```/gm, "")
    .replace(/^~~~[\s\S]*?^~~~/gm, "");
  const counts = new Map();
  const slugs = new Set();
  for (const line of cleaned.split("\n")) {
    const m = line.match(/^#{1,6}\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    const base = slugify(m[1]);
    if (!base) continue;
    const n = counts.get(base) || 0;
    counts.set(base, n + 1);
    slugs.add(n === 0 ? base : `${base}-${n}`);
  }
  return slugs;
}

function extractFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { hasFm: false, fmText: "", body: normalized };
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  const endEof = normalized.endsWith("\n---") ? normalized.length - 4 : -1;
  const closeIdx = endIdx !== -1 ? endIdx : endEof;
  if (closeIdx === -1) {
    return { hasFm: true, unclosed: true, fmText: "", body: "" };
  }
  const fmText = normalized.slice(4, closeIdx);
  const body = endIdx !== -1 ? normalized.slice(closeIdx + 5) : "";
  return { hasFm: true, unclosed: false, fmText, body };
}

function isValidDateString(val, requireDateOnly = false) {
  if (val instanceof Date) return !Number.isNaN(val.getTime());
  if (typeof val !== "string") return false;
  const s = val.trim();
  if (requireDateOnly) {
    if (!ISO_DATE_RE.test(s)) return false;
  } else if (!ISO_DATETIME_RE.test(s)) {
    return false;
  }
  const d = new Date(s);
  return !Number.isNaN(d.getTime());
}

function toIsoDate(val) {
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === "string") return val.trim().slice(0, 10);
  return "";
}

function resolveTarget(wikiDir, fromFile, rawTarget) {
  let clean = rawTarget.trim();
  if (clean.startsWith("<") && clean.endsWith(">")) clean = clean.slice(1, -1);
  const hashIdx = clean.indexOf("#");
  const filePart = hashIdx === -1 ? clean : clean.slice(0, hashIdx);
  const anchor = hashIdx === -1 ? "" : clean.slice(hashIdx + 1);
  let decoded;
  try {
    decoded = decodeURIComponent(filePart);
  } catch {
    decoded = filePart;
  }
  let abs;
  if (decoded === "") abs = fromFile;
  else if (decoded.startsWith("/")) abs = path.join(wikiDir, decoded.slice(1));
  else abs = path.resolve(path.dirname(fromFile), decoded);
  return { abs, anchor, hasRawSpace: /\s/.test(filePart) };
}

function isExternalTarget(target) {
  const t = target.trim();
  if (/^[a-zA-Z]:[\\/]/.test(t)) return false;
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(t);
}

function checkFlowBody(rel, body, errors) {
  const lines = body.split("\n");
  const sections = [];
  let current = null;
  for (const line of lines) {
    const h = line.match(/^#\s+(.+?)\s*$/);
    if (h) {
      current = { title: h[1].trim(), rows: [] };
      sections.push(current);
      continue;
    }
    if (current && line.trim().startsWith("|")) {
      current.rows.push(line.trim());
    }
  }
  const pathSections = sections.filter((s) => /^Path:\s*/i.test(s.title));
  const tailSection = sections.find((s) => /^Shared tail$/i.test(s.title));
  if (pathSections.length === 0) {
    errors.push({ file: rel, rule: "flow-structure", message: "Flow page has no '# Path:' section" });
    return;
  }
  const tailIds = new Set();
  const joinRefs = [];

  const inspectTable = (section, isTail) => {
    if (section.rows.length < 3) {
      errors.push({ file: rel, rule: "flow-table", message: `Section '# ${section.title}' is missing a steps table` });
      return;
    }
    const headerCells = section.rows[0].split("|").slice(1, -1).map((c) => c.trim());
    const expected = ["#", "From → To", "Call", "Detail", "Notes"];
    if (headerCells.length !== 5 || headerCells.some((c, idx) => c !== expected[idx])) {
      errors.push({
        file: rel,
        rule: "flow-table-header",
        message: `Section '# ${section.title}' table columns must be | # | From → To | Call | Detail | Notes |`,
      });
      return;
    }
    const dataRows = section.rows.slice(2);
    dataRows.forEach((row, idx) => {
      const cells = row.split("|").slice(1, -1).map((c) => c.trim());
      if (cells.length < 5) {
        errors.push({ file: rel, rule: "flow-row", message: `Section '# ${section.title}' row ${idx + 1} has fewer than 5 columns` });
        return;
      }
      const [num, fromTo, , detail, notes] = cells;
      const expectedNum = isTail ? `T${idx + 1}` : String(idx + 1);
      if (num !== expectedNum) {
        errors.push({ file: rel, rule: "flow-step-number", message: `Section '# ${section.title}' expected step '${expectedNum}', got '${num}'` });
      }
      if (isTail) tailIds.add(num);
      if (!fromTo.includes("→")) {
        errors.push({ file: rel, rule: "flow-arrow", message: `Section '# ${section.title}' step ${num} 'From → To' is missing '→'` });
      }
      if (!/\[[^\]]+\]\([^)]+\)/.test(detail)) {
        errors.push({ file: rel, rule: "flow-detail-link", message: `Section '# ${section.title}' step ${num} 'Detail' must contain a Markdown link` });
      }
      const jm = notes.match(/\bjoins\s+(T\d+)\b/);
      if (jm) joinRefs.push({ section: section.title, step: num, target: jm[1] });
    });
  };

  for (const s of pathSections) inspectTable(s, false);
  if (tailSection) inspectTable(tailSection, true);

  for (const j of joinRefs) {
    if (!tailIds.has(j.target)) {
      errors.push({
        file: rel,
        rule: "flow-joins-target",
        message: `Section '# ${j.section}' step ${j.step} joins '${j.target}', which does not exist in '# Shared tail'`,
      });
    }
  }
}

function checkSkillsParity(vaultRoot, errors) {
  const agentsDir = path.join(vaultRoot, ".agents", "skills");
  const claudeDir = path.join(vaultRoot, ".claude", "skills");
  if (!fs.existsSync(agentsDir) || !fs.existsSync(claudeDir)) return;

  for (const entry of fs.readdirSync(claudeDir, { withFileTypes: true })) {
    const full = path.join(claudeDir, entry.name);
    if (entry.isFile() && fs.statSync(full).size < 120) {
      errors.push({
        file: `.claude/skills/${entry.name}`,
        rule: "broken-skill-stub",
        message: "Possible broken Windows symlink stub in .claude/skills/",
      });
    }
  }

  const aFiles = walkFiles(agentsDir);
  const cFiles = walkFiles(claudeDir);
  for (const [rel, aPath] of aFiles.entries()) {
    if (!cFiles.has(rel)) {
      errors.push({ file: `.claude/skills/${rel}`, rule: "skill-parity", message: "Missing in .claude/skills/ (present in .agents/skills/)" });
      continue;
    }
    const aBuf = fs.readFileSync(aPath);
    const cBuf = fs.readFileSync(cFiles.get(rel));
    if (!aBuf.equals(cBuf)) {
      errors.push({ file: `.claude/skills/${rel}`, rule: "skill-parity", message: "Differs from canonical .agents/skills/ file" });
    }
  }
  for (const rel of cFiles.keys()) {
    if (!aFiles.has(rel)) {
      errors.push({ file: `.claude/skills/${rel}`, rule: "skill-parity", message: "Extra file in .claude/skills/ not present in .agents/skills/" });
    }
  }
}

function checkLogOrdering(rel, body, errors) {
  let prev = null;
  for (const line of body.split("\n")) {
    const m = line.match(/^##\s+(\d{4}-\d{2}-\d{2})\b/);
    if (!m) continue;
    const d = m[1];
    if (!isValidDateString(d, true)) {
      errors.push({ file: rel, rule: "log-date", message: `Invalid date heading '${d}'` });
      continue;
    }
    if (prev && d > prev) {
      errors.push({ file: rel, rule: "log-order", message: `Date heading '${d}' appears after older date '${prev}' (must be newest first)` });
    }
    prev = d;
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const wikiDir = path.join(opts.root, "wiki");
  if (!fs.existsSync(wikiDir)) {
    console.error(`wiki/ directory not found under ${opts.root}`);
    process.exit(2);
  }

  const parseYaml = await loadYamlParser(opts.root);
  if (!parseYaml) {
    console.error(`yaml parser not found in ${path.join(opts.root, "tools", "html-wiki", "node_modules", "yaml")}`);
    process.exit(2);
  }

  const allWikiFiles = walkMd(wikiDir).sort();
  const targetSet = opts.files.length
    ? new Set(opts.files.map((f) => path.resolve(opts.root, f).toLowerCase()))
    : null;
  const fullVault = targetSet === null;

  const today = new Date().toISOString().slice(0, 10);
  const errors = [];
  const warnings = [];
  const headingCache = new Map();
  const linksInConcept = new Map();
  const indexLinks = new Map();

  for (const abs of allWikiFiles) {
    linksInConcept.set(abs.toLowerCase(), 0);
  }

  const getHeadings = (absPath) => {
    const key = absPath.toLowerCase();
    if (!headingCache.has(key)) {
      const txt = fs.readFileSync(absPath, "utf8");
      const { body } = extractFrontmatter(txt);
      headingCache.set(key, extractHeadings(body));
    }
    return headingCache.get(key);
  };

  for (const abs of allWikiFiles) {
    const rel = path.relative(opts.root, abs).replace(/\\/g, "/");
    const checkThis = fullVault || targetSet.has(abs.toLowerCase());
    const raw = fs.readFileSync(abs, "utf8");
    const base = path.basename(abs);
    const isRootIndex = rel === "wiki/index.md";
    const isIndex = base === "index.md";
    const isLog = rel === "wiki/log.md";
    const isReserved = isIndex || isLog;

    const hasCrlf = raw.includes("\r\n");
    const hasBareLf = /(?:^|[^\r])\n/.test(raw);
    if (checkThis && hasCrlf && hasBareLf) {
      warnings.push({ file: rel, rule: "mixed-eol", message: "Mixed CRLF and LF line endings" });
    }

    const { hasFm, unclosed, fmText, body } = extractFrontmatter(raw);
    let fm = null;

    if (checkThis) {
      if (unclosed) {
        errors.push({ file: rel, rule: "frontmatter-unclosed", message: "Unclosed YAML frontmatter" });
        continue;
      }
      if (!isReserved) {
        if (!hasFm) {
          errors.push({ file: rel, rule: "frontmatter-missing", message: "Concept document is missing YAML frontmatter" });
        } else {
          try {
            fm = parseYaml(fmText);
          } catch (err) {
            errors.push({ file: rel, rule: "yaml-parse", message: `YAML parse error: ${err.message.split("\n")[0]}` });
          }
          if (fm && typeof fm === "object") {
            if (typeof fm.type !== "string" || !fm.type.trim()) {
              errors.push({ file: rel, rule: "missing-type", message: "Frontmatter must include a nonempty string 'type'" });
            }
            if (fm.status !== undefined && !VALID_STATUS.has(fm.status)) {
              errors.push({ file: rel, rule: "invalid-status", message: `Invalid status '${fm.status}' (expected draft|stable|deprecated)` });
            }
            if (fm.stale_after !== undefined) {
              if (!isValidDateString(fm.stale_after, true)) {
                errors.push({ file: rel, rule: "invalid-stale-after", message: `stale_after must be YYYY-MM-DD (got '${fm.stale_after}')` });
              } else {
                const staleDate = toIsoDate(fm.stale_after);
                if (staleDate <= today) {
                  warnings.push({ file: rel, rule: "stale-expired", message: `stale_after '${staleDate}' has expired (today ${today})` });
                }
              }
            }
            if (fm.tags !== undefined) {
              if (!Array.isArray(fm.tags) || fm.tags.some((t) => typeof t !== "string" || !t.trim())) {
                errors.push({ file: rel, rule: "invalid-tags", message: "'tags' must be a YAML list of nonempty strings" });
              }
            }
            if (fm.generated !== undefined) {
              if (typeof fm.generated !== "object" || fm.generated === null) {
                errors.push({ file: rel, rule: "invalid-generated", message: "'generated' must be a mapping" });
              } else {
                if (fm.generated.at !== undefined && !isValidDateString(fm.generated.at, false)) {
                  errors.push({ file: rel, rule: "invalid-generated-at", message: `generated.at is not valid ISO 8601 ('${fm.generated.at}')` });
                }
                if (fm.generated.by !== undefined && (typeof fm.generated.by !== "string" || !ACTOR_RE.test(fm.generated.by))) {
                  errors.push({ file: rel, rule: "invalid-actor", message: `generated.by '${fm.generated.by}' does not match human:|process:|<producer>/<version>` });
                }
              }
            }
            if (fm.verified !== undefined) {
              const list = Array.isArray(fm.verified) ? fm.verified : [fm.verified];
              for (const item of list) {
                if (!item || typeof item !== "object") {
                  errors.push({ file: rel, rule: "invalid-verified", message: "verified entry must be a mapping" });
                  continue;
                }
                if (item.at !== undefined && !isValidDateString(item.at, false)) {
                  errors.push({ file: rel, rule: "invalid-verified-at", message: `verified.at is not valid ISO 8601 ('${item.at}')` });
                }
                if (item.by !== undefined && (typeof item.by !== "string" || !ACTOR_RE.test(item.by))) {
                  errors.push({ file: rel, rule: "invalid-actor", message: `verified.by '${item.by}' does not match human:|process:|<producer>/<version>` });
                }
              }
            }
            const sourceIds = new Set();
            if (fm.sources !== undefined) {
              if (!Array.isArray(fm.sources)) {
                errors.push({ file: rel, rule: "invalid-sources", message: "'sources' must be a list" });
              } else {
                for (const s of fm.sources) {
                  if (!s || typeof s !== "object") {
                    errors.push({ file: rel, rule: "invalid-source-entry", message: "sources entry must be a mapping" });
                    continue;
                  }
                  if (typeof s.resource !== "string" || !s.resource.trim()) {
                    errors.push({ file: rel, rule: "missing-source-resource", message: `sources entry '${s.id || "(no id)"}' is missing 'resource'` });
                  } else if (!isExternalTarget(s.resource)) {
                    const res = resolveTarget(wikiDir, abs, s.resource);
                    const fromVaultRoot = !s.resource.startsWith("/") && !s.resource.startsWith("./") && !s.resource.startsWith("../")
                      ? path.resolve(opts.root, decodeURIComponent(s.resource.split("#")[0]))
                      : null;
                    if (!fs.existsSync(res.abs) && (!fromVaultRoot || !fs.existsSync(fromVaultRoot))) {
                      errors.push({ file: rel, rule: "broken-source-resource", message: `Missing local sources[].resource '${s.resource}'` });
                    }
                  }
                  if (s.id !== undefined) {
                    const idStr = String(s.id);
                    if (sourceIds.has(idStr)) {
                      errors.push({ file: rel, rule: "duplicate-source-id", message: `Duplicate sources[].id '${idStr}'` });
                    }
                    sourceIds.add(idStr);
                  }
                }
              }
            }

            const cleanedBody = stripCode(body);
            const defs = new Set();
            const refs = new Set();
            for (const line of cleanedBody.split("\n")) {
              const defMatch = line.match(/^\[\^([^\]]+)\]:/);
              if (defMatch) {
                defs.add(defMatch[1]);
                continue;
              }
              for (const m of line.matchAll(/\[\^([^\]]+)\]/g)) {
                refs.add(m[1]);
              }
            }
            for (const r of refs) {
              if (!defs.has(r)) {
                errors.push({ file: rel, rule: "undefined-footnote", message: `Footnote [^${r}] has no definition` });
              }
            }
            for (const d of defs) {
              if (!refs.has(d)) {
                warnings.push({ file: rel, rule: "unused-footnote", message: `Footnote definition [^${d}] is never referenced` });
              }
              if (sourceIds.size > 0 && !sourceIds.has(d)) {
                warnings.push({ file: rel, rule: "footnote-not-in-sources", message: `Footnote [^${d}] has no matching sources[].id` });
              }
            }

            if (fm.type === "Flow") {
              checkFlowBody(rel, body, errors);
            }
          }
        }
      } else if (hasFm) {
        if (!isRootIndex) {
          errors.push({ file: rel, rule: "reserved-frontmatter", message: "Reserved index.md/log.md must not have frontmatter" });
        } else {
          try {
            fm = parseYaml(fmText);
            const extraKeys = Object.keys(fm || {}).filter((k) => k !== "okf_version");
            if (extraKeys.length > 0) {
              errors.push({ file: rel, rule: "root-index-frontmatter", message: `wiki/index.md frontmatter may only declare okf_version (found: ${extraKeys.join(", ")})` });
            }
          } catch (err) {
            errors.push({ file: rel, rule: "yaml-parse", message: `YAML parse error: ${err.message.split("\n")[0]}` });
          }
        }
      }

      if (isLog) {
        checkLogOrdering(rel, body, errors);
      }
    }

    const bodyForLinks = stripCode(body);
    const linkMatches = [...bodyForLinks.matchAll(/!?\[[^\]]*\]\(((?:[^()\r\n]|\([^()\r\n]*\))+)\)/g)];
    for (const m of linkMatches) {
      const rawTarget = m[1].trim();
      const targetPart = rawTarget.startsWith("<")
        ? rawTarget.slice(1, rawTarget.indexOf(">") > 0 ? rawTarget.indexOf(">") : rawTarget.length)
        : rawTarget.replace(/\s+"[^"]*"\s*$/, "").replace(/\s+'[^']*'\s*$/, "");
      if (!targetPart || isExternalTarget(targetPart)) continue;

      const { abs: targetAbs, anchor, hasRawSpace } = resolveTarget(wikiDir, abs, targetPart);
      if (checkThis && hasRawSpace && !rawTarget.startsWith("<")) {
        errors.push({ file: rel, rule: "unencoded-link-space", message: `Link target contains unencoded spaces: '${targetPart}'` });
      }
      if (!fs.existsSync(targetAbs)) {
        if (checkThis) {
          errors.push({ file: rel, rule: "broken-link", message: `Broken link target '${targetPart}'` });
        }
        continue;
      }
      const tKey = targetAbs.toLowerCase();
      if (!isReserved && linksInConcept.has(tKey) && tKey !== abs.toLowerCase()) {
        linksInConcept.set(tKey, linksInConcept.get(tKey) + 1);
      }
      if (isIndex) {
        const dirKey = path.dirname(abs).toLowerCase();
        if (!indexLinks.has(dirKey)) indexLinks.set(dirKey, new Set());
        indexLinks.get(dirKey).add(tKey);
      }
      if (checkThis && anchor && targetAbs.endsWith(".md")) {
        const heads = getHeadings(targetAbs);
        if (!heads.has(anchor.toLowerCase())) {
          errors.push({ file: rel, rule: "broken-anchor", message: `Missing anchor '#${anchor}' in '${targetPart}'` });
        }
      }
    }
  }

  if (fullVault) {
    for (const abs of allWikiFiles) {
      const base = path.basename(abs);
      if (base === "index.md" || base === "log.md") continue;
      const rel = path.relative(opts.root, abs).replace(/\\/g, "/");
      const key = abs.toLowerCase();
      if ((linksInConcept.get(key) || 0) === 0) {
        warnings.push({ file: rel, rule: "orphan-page", message: "No incoming links from other concept pages" });
      }
      const parentIndex = path.join(path.dirname(abs), "index.md");
      if (fs.existsSync(parentIndex)) {
        const indexed = indexLinks.get(path.dirname(abs).toLowerCase());
        if (!indexed || !indexed.has(key)) {
          warnings.push({ file: rel, rule: "missing-from-index", message: `Not linked from ${path.relative(opts.root, parentIndex).replace(/\\/g, "/")}` });
        }
      }
    }
    checkSkillsParity(opts.root, errors);
  }

  const summary = {
    vault: opts.root,
    checkedFiles: fullVault ? allWikiFiles.length : opts.files.length,
    errorCount: errors.length,
    warningCount: warnings.length,
  };

  if (opts.json) {
    console.log(JSON.stringify({ summary, errors, warnings }, null, 2));
  } else {
    const groupByRule = (items) => {
      const map = new Map();
      for (const it of items) {
        if (!map.has(it.rule)) map.set(it.rule, []);
        map.get(it.rule).push(it);
      }
      return map;
    };
    console.log(`okf-lint: ${summary.checkedFiles} files checked | ${summary.errorCount} errors | ${summary.warningCount} warnings`);
    if (errors.length) {
      console.log("\nERRORS:");
      for (const [rule, list] of groupByRule(errors)) {
        console.log(`  [${rule}] (${list.length})`);
        for (const it of list.slice(0, 25)) console.log(`    - ${it.file}: ${it.message}`);
        if (list.length > 25) console.log(`    ... and ${list.length - 25} more`);
      }
    }
    if (warnings.length) {
      console.log("\nWARNINGS:");
      for (const [rule, list] of groupByRule(warnings)) {
        console.log(`  [${rule}] (${list.length})`);
        for (const it of list.slice(0, 25)) console.log(`    - ${it.file}: ${it.message}`);
        if (list.length > 25) console.log(`    ... and ${list.length - 25} more`);
      }
    }
  }

  if (errors.length > 0 || (opts.strict && warnings.length > 0)) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(2);
});
