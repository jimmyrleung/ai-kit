import fs from "node:fs";
import path from "node:path";

function parseArgs(argv) {
  const opts = { root: process.cwd(), check: false };
  for (const a of argv) {
    if (a === "--check") opts.check = true;
    else if (!a.startsWith("--")) opts.root = path.resolve(a);
  }
  return opts;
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

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const srcRoot = path.join(opts.root, ".agents", "skills");
  const dstRoot = path.join(opts.root, ".claude", "skills");
  if (!fs.existsSync(srcRoot)) {
    console.error(`Missing ${srcRoot}`);
    process.exit(2);
  }

  const srcFiles = walkFiles(srcRoot);
  const dstFiles = walkFiles(dstRoot);
  const missing = [];
  const drifted = [];
  const extra = [];

  for (const [rel, srcPath] of srcFiles.entries()) {
    if (!dstFiles.has(rel)) {
      missing.push(rel);
      if (!opts.check) {
        const dest = path.join(dstRoot, rel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(srcPath, dest);
      }
    } else if (!fs.readFileSync(srcPath).equals(fs.readFileSync(dstFiles.get(rel)))) {
      drifted.push(rel);
      if (!opts.check) {
        fs.copyFileSync(srcPath, dstFiles.get(rel));
      }
    }
  }
  for (const rel of dstFiles.keys()) {
    if (!srcFiles.has(rel)) extra.push(rel);
  }

  if (opts.check) {
    console.log(`sync-vault-skills --check: ${srcFiles.size} canonical files | missing=${missing.length} drifted=${drifted.length} extra=${extra.length}`);
    for (const r of missing) console.log(`  MISSING in .claude/skills/: ${r}`);
    for (const r of drifted) console.log(`  DRIFTED in .claude/skills/: ${r}`);
    for (const r of extra) console.log(`  EXTRA in .claude/skills/: ${r}`);
    if (missing.length || drifted.length || extra.length) process.exit(1);
    return;
  }

  console.log(`sync-vault-skills: copied ${missing.length} new, updated ${drifted.length} drifted (${extra.length} extra left untouched for explicit removal)`);
  for (const r of extra) console.log(`  EXTRA in .claude/skills/: ${r}`);
}

main();
