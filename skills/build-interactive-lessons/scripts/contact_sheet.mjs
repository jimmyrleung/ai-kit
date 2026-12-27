import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { args, dependency, hash, positive, isMain } from './lib.mjs';

const esc = value => String(value).replace(/[&<>"']/g, ch => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;'
})[ch]);

function safe(value) {
  return String(value).replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function buildContactSheets(options) {
  if (!options._[0]) {
    throw new Error('Usage: contact_sheet.mjs CAPTURE/manifest.json [--stride 3] [--crop scene|page] [--cols 4]');
  }
  const manifestPath = resolve(options._[0]);
  const dir = dirname(manifestPath);
  const sharp = dependency('sharp');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const stride = Math.max(1, Math.floor(positive(options.stride || 1, 'stride')));
  const cols = Math.max(1, Math.floor(positive(options.cols || 4, 'cols')));
  const rowsPerSheet = Math.max(1, Math.floor(positive(options.rows || 4, 'rows')));
  const cropMode = String(options.crop || 'scene');
  if (!['scene', 'page'].includes(cropMode)) throw new Error(`Unknown crop mode ${cropMode}`);

  const tileW = 460;
  const tileH = 280;
  const labelH = 26;
  const perSheet = cols * rowsPerSheet;
  const index = {
    artifactHash: manifest.artifactHash,
    stride,
    crop: cropMode,
    groups: []
  };

  for (const group of manifest.groups) {
    const sampled = [];
    for (let i = 0; i < group.frames.length; i += stride) {
      sampled.push(manifest.frames[group.frames[i]]);
    }
    const lastFrame = manifest.frames[group.frames[group.frames.length - 1]];
    if (sampled[sampled.length - 1]?.index !== lastFrame.index) sampled.push(lastFrame);

    const deduped = [];
    for (const frame of sampled) {
      const prev = deduped[deduped.length - 1];
      if (prev && prev.frame.imageHash === frame.imageHash && prev.frame.layout.problems.length === frame.layout.problems.length) {
        prev.repeats++;
      } else {
        deduped.push({ frame, repeats: 1 });
      }
    }

    const sheets = [];
    for (let start = 0; start < deduped.length; start += perSheet) {
      const chunk = deduped.slice(start, start + perSheet);
      const actualRows = Math.ceil(chunk.length / cols);
      const tiles = [];
      for (let idx = 0; idx < chunk.length; idx++) {
        const { frame, repeats } = chunk[idx];
        const raw = await readFile(join(dir, frame.file));
        if (hash(raw) !== frame.imageHash) throw new Error(`Frame altered since capture: ${frame.file}`);
        let img = sharp(raw);
        if (cropMode === 'scene' && frame.layout.scene) {
          const meta = await img.metadata();
          const s = frame.layout.scene;
          const left = Math.max(0, Math.min(Math.floor(s.x), (meta.width || 1) - 1));
          const top = Math.max(0, Math.min(Math.floor(s.y), (meta.height || 1) - 1));
          const width = Math.max(1, Math.min(Math.ceil(s.width), (meta.width || 1) - left));
          const height = Math.max(1, Math.min(Math.ceil(s.height), (meta.height || 1) - top));
          img = img.extract({ left, top, width, height });
        }
        const bg = frame.theme === 'dark' ? '#161513' : '#F3EEE4';
        const resized = await img.resize(tileW, tileH, { fit: 'contain', background: bg }).toBuffer();
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const left = col * tileW;
        const top = row * (tileH + labelH);
        const codes = [...new Set(frame.layout.problems.map(p => p.code))];
        const rep = repeats > 1 ? ` ×${repeats}` : '';
        const text = `#${frame.index} · ${frame.state.time.toFixed(2)}s${rep}${codes.length ? ` · ${codes.join(',')}` : ''}`;
        const fill = codes.length ? '#A12E49' : '#1B1A17';
        tiles.push({
          input: Buffer.from(
            `<svg width="${tileW}" height="${labelH}"><rect width="100%" height="100%" fill="${fill}"/><text x="8" y="17" font-family="sans-serif" font-size="13" fill="#FBF8F1">${esc(text)}</text></svg>`
          ),
          left,
          top
        });
        tiles.push({ input: resized, left, top: top + labelH });
      }
      const fileName = `sheet-${safe(group.id)}-${hash(group.id).slice(0, 6)}-${String(sheets.length).padStart(2, '0')}.png`;
      const outPath = join(dir, fileName);
      await sharp({
        create: { width: cols * tileW, height: actualRows * (tileH + labelH), channels: 3, background: '#C9C2B5' }
      })
        .composite(tiles)
        .png()
        .toFile(outPath);
      const sheetHash = hash(await readFile(outPath));
      sheets.push({ file: fileName, hash: sheetHash, tiles: chunk.length });
    }
    index.groups.push({ id: group.id, totalFrames: group.frames.length, shownTiles: deduped.length, sheets });
  }

  await writeFile(join(dir, 'sheets.json'), JSON.stringify(index, null, 2));
  const totalSheets = index.groups.reduce((sum, g) => sum + g.sheets.length, 0);
  console.log(JSON.stringify({ groups: index.groups.length, sheets: totalSheets, stride, crop: cropMode, index: join(dir, 'sheets.json') }));
  return index;
}

if (isMain(import.meta.url)) {
  buildContactSheets(args()).catch(err => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
