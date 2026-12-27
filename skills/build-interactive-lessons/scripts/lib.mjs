import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { resolve, join, delimiter } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export function args(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const eq = token.indexOf('=');
      if (eq > 0) {
        out[token.slice(2, eq)] = token.slice(eq + 1);
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith('--')) {
          out[key] = next;
          i++;
        } else {
          out[key] = true;
        }
      }
    } else {
      out._.push(token);
    }
  }
  return out;
}

export function positive(value, name) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`Expected positive number for ${name}`);
  return n;
}

export function hash(data) {
  return createHash('sha256').update(data).digest('hex');
}

export async function sourceHash(filePath) {
  return hash(await readFile(resolve(filePath)));
}

export function isMain(metaUrl) {
  if (!process.argv[1]) return false;
  return resolve(process.argv[1]).toLowerCase() === resolve(fileURLToPath(metaUrl)).toLowerCase();
}

export function resolveDependency(name) {
  const roots = [];
  if (process.env.LESSON_NODE_MODULES) {
    for (const part of process.env.LESSON_NODE_MODULES.split(delimiter).filter(Boolean)) {
      roots.push(resolve(part));
    }
  }
  roots.push(resolve(homedir(), '.cache', 'build-interactive-lessons', 'node_modules'));
  roots.push(resolve(fileURLToPath(new URL('..', import.meta.url)), 'node_modules'));
  roots.push(resolve(process.cwd(), 'node_modules'));
  for (const root of roots) {
    try {
      const req = createRequire(join(root, '_loader.cjs'));
      return req.resolve(name);
    } catch {}
  }
  const req = createRequire(import.meta.url);
  return req.resolve(name);
}

export function dependency(name) {
  const resolved = resolveDependency(name);
  return createRequire(import.meta.url)(resolved);
}

export async function launch(options = {}) {
  const { chromium } = dependency('playwright');
  const launchOpts = { headless: true };
  if (options.channel) launchOpts.channel = String(options.channel);
  return chromium.launch(launchOpts);
}

export async function openLesson(browser, filePath, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  const files = new Set();
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  await page.route('**/*', route => {
    const url = route.request().url();
    if (/^(file:|data:|blob:|about:)/i.test(url)) {
      if (url.startsWith('file:')) {
        try { files.add(fileURLToPath(url)); } catch {}
      }
      return route.continue();
    }
    external.push(url);
    return route.abort('blockedbyclient');
  });
  await page.goto(pathToFileURL(resolve(filePath)).href, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lesson && (window.lesson.ready || window.lesson.error), null, { timeout: 15000 });
  const initError = await page.evaluate(() => window.lesson?.error || null);
  if (initError) errors.push(`lesson.error: ${initError}`);
  return {
    page,
    context,
    errors,
    external,
    files: [...files],
    close: () => context.close()
  };
}
