import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { args, dependency, hash, isMain } from './lib.mjs';

const esc = value => String(value).replace(/[&<>"']/g, ch => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;'
})[ch]);

export async function buildStoryboard(options) {
  if (!options._[0]) {
    throw new Error('Usage: storyboard.mjs CAPTURE/manifest.json [--viewport 1440x900] [--lang en-US] [--theme light] [--scenario default]');
  }
  const manifestPath = resolve(options._[0]);
  const dir = dirname(manifestPath);
  const sharp = dependency('sharp');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const first = manifest.groups[0];
  if (!first) throw new Error('Manifest has no captured groups');

  const viewport = String(options.viewport || `${first.viewport.width}x${first.viewport.height}`);
  const lang = String(options.lang || first.lang || 'en-US');
  const theme = String(options.theme || first.theme || 'light');
  const scenario = String(options.scenario || 'default');

  const scoped = manifest.groups.filter(
    g => `${g.viewport.width}x${g.viewport.height}` === viewport && (g.lang || 'en-US') === lang && (g.theme || 'light') === theme
  );
  const picked = scoped
    .filter(g =>
      g.scenario.id === scenario ||
      (scenario === 'default' &&
        !scoped.some(o => o.slide === g.slide && o.step === g.step && o.scenario.id === 'default') &&
        g === scoped.find(o => o.slide === g.slide && o.step === g.step))
    )
    .map(g => ({ group: g, frame: manifest.frames[g.frames[g.frames.length - 1]] }));

  if (!picked.length) {
    throw new Error(`No groups for scenario=${scenario} lang=${lang} theme=${theme} viewport=${viewport}`);
  }

  const W = 960;
  const H = 600;
  const headerH = 32;
  const files = [];

  for (let i = 0; i < picked.length; i += 4) {
    const tiles = [];
    for (let j = 0; j < 4 && i + j < picked.length; j++) {
      const { group, frame } = picked[i + j];
      const bytes = await readFile(join(dir, frame.file));
      if (hash(bytes) !== frame.imageHash) throw new Error(`Frame altered since capture: ${frame.file}`);
      const left = (j % 2) * W;
      const top = Math.floor(j / 2) * (H + headerH);
      const codes = [...new Set(frame.layout.problems.map(p => p.code))];
      const prefix = `${viewport}--${lang}--${theme}--`;
      const label = `${i + j + 1}. ${group.id.replace(prefix, '')}${codes.length ? ` · ${codes.join(', ')}` : ''}`;
      const barBg = codes.length ? '#A12E49' : '#1B1A17';
      tiles.push({
        input: Buffer.from(
          `<svg width="${W}" height="${headerH}"><rect width="100%" height="100%" fill="${barBg}"/><text x="12" y="21" font-family="sans-serif" font-size="15" fill="#FBF8F1">${esc(label)}</text></svg>`
        ),
        left,
        top
      });
      const bg = theme === 'dark' ? '#161513' : '#F3EEE4';
      tiles.push({
        input: await sharp(bytes).resize(W, H, { fit: 'contain', position: 'top', background: bg }).toBuffer(),
        left,
        top: top + headerH
      });
    }
    const name = `storyboard-${scenario}-${lang}-${theme}-${viewport}-${String(i / 4).padStart(2, '0')}.png`;
    await sharp({
      create: { width: W * 2, height: (H + headerH) * 2, channels: 3, background: '#C9C2B5' }
    })
      .composite(tiles)
      .png()
      .toFile(join(dir, name));
    files.push(name);
  }

  const indexName = `storyboard-${scenario}-${lang}-${theme}-${viewport}.json`;
  const summary = {
    artifactHash: manifest.artifactHash,
    scenario,
    lang,
    theme,
    viewport,
    steps: picked.length,
    files
  };
  await writeFile(join(dir, indexName), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ steps: picked.length, sheets: files.length, files: files.map(f => join(dir, f)) }));
  return summary;
}

if (isMain(import.meta.url)) {
  buildStoryboard(args()).catch(err => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
