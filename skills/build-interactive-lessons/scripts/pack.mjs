import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, extname } from 'node:path';
import { args, isMain } from './lib.mjs';

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4'
};

function resolveLocal(reference, base) {
  if (/^(https?:|\/\/)/i.test(reference)) {
    throw new Error(`External asset not permitted in offline bundle: ${reference}`);
  }
  if (/^[a-z]+:/i.test(reference)) {
    throw new Error(`Unsupported asset scheme: ${reference}`);
  }
  return resolve(base, decodeURIComponent(reference.split(/[?#]/)[0]));
}

async function toDataUrl(reference, base) {
  if (reference.startsWith('data:') || reference.startsWith('#')) return reference;
  const file = resolveLocal(reference, base);
  const bytes = await readFile(file);
  const type = MIME[extname(file).toLowerCase()];
  if (!type) throw new Error(`Unsupported embedded asset extension: ${file}`);
  return `data:${type};base64,${bytes.toString('base64')}`;
}

async function replaceAsync(input, regex, fn) {
  const matches = [...input.matchAll(regex)];
  const replacements = await Promise.all(matches.map(fn));
  let idx = 0;
  return input.replace(regex, () => replacements[idx++]);
}

async function inlineCssUrls(css, base) {
  if (/@import\b/i.test(css)) throw new Error('Resolve CSS @import statements before packing');
  return replaceAsync(css, /url\(\s*(['"]?)([^'"()]+)\1\s*\)/gi, async m => `url("${await toDataUrl(m[2].trim(), base)}")`);
}

export async function pack(inputPath, outputPath) {
  const input = resolve(inputPath);
  const out = resolve(outputPath);
  const base = dirname(input);
  let html = await readFile(input, 'utf8');
  if (/\bsrcset\s*=/i.test(html)) throw new Error('Resolve srcset attributes before packing');
  html = await replaceAsync(html, /<link\b[^>]*\brel=['"]stylesheet['"][^>]*>/gi, async m => {
    const href = /\bhref=['"]([^'"]+)['"]/i.exec(m[0]);
    if (!href) throw new Error('Stylesheet link missing href');
    const cssPath = resolveLocal(href[1], base);
    const css = await inlineCssUrls(await readFile(cssPath, 'utf8'), dirname(cssPath));
    return `<style>\n${css}\n</style>`;
  });
  html = await replaceAsync(html, /<script\b([^>]*?)\bsrc=['"]([^'"]+)['"]([^>]*)>\s*<\/script>/gi, async m => {
    if (/\btype=['"]module['"]/i.test(m[1] + m[3])) {
      throw new Error('Bundle ES module scripts before packing; packer expects classic local scripts');
    }
    const js = await readFile(resolveLocal(m[2], base), 'utf8');
    return `<script>\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>`;
  });
  html = await replaceAsync(html, /(<(?:img|source|video|audio)\b[^>]*?\bsrc=)(['"])([^'"]+)\2/gi, async m =>
    `${m[1]}${m[2]}${await toDataUrl(m[3], base)}${m[2]}`
  );
  html = await replaceAsync(html, /<style\b[^>]*>([\s\S]*?)<\/style>/gi, async m =>
    `<style>${await inlineCssUrls(m[1], base)}</style>`
  );
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, html, 'utf8');
  return { output: out, bytes: Buffer.byteLength(html) };
}

if (isMain(import.meta.url)) {
  const options = args();
  if (!options._[0] || !options.out) {
    console.error('Usage: pack.mjs source.html --out output.html');
    process.exitCode = 1;
  } else {
    pack(options._[0], String(options.out))
      .then(result => console.log(JSON.stringify({ ...result, note: 'Capture and audit the packed HTML offline' })))
      .catch(err => {
        console.error(err.message);
        process.exitCode = 1;
      });
  }
}
