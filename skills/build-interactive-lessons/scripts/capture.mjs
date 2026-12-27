import { mkdir, writeFile, access } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { args, launch, openLesson, sourceHash, hash, positive, isMain } from './lib.mjs';

export function inspectFrame({
  minFont = 11,
  budget = { title: 12, caption: 30, scene: 120, practice: 140, summary: 80, labels: 28 },
  typeSizes = 4,
  textColors = 5,
  maxFamilies = 2,
  endpoint = false,
  coverage = { opening: 0.45, explain: 0.45, diagram: 0.45, mock: 0.3 }
} = {}) {
  const problems = [];
  const textBoxes = [];
  const scene = document.querySelector('[data-player="scene"]') || document.querySelector('[data-qa-boundary="scene"]');
  const visible = e =>
    e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    e.getBoundingClientRect().width > 0.5 &&
    e.getBoundingClientRect().height > 0.5;
  const toBox = r => ({ x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom });
  const outside = (r, b) => r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1;

  function clipper(e, { camera = false } = {}) {
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      if (a.hasAttribute('data-qa-scroll')) return null;
      if (a.hasAttribute('data-qa-camera')) return camera ? a : null;
      const o = getComputedStyle(a);
      if (o.overflowX !== 'visible' || o.overflowY !== 'visible') return a;
    }
    return null;
  }

  function painted(e) {
    const r = e.getBoundingClientRect();
    let area = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      const o = getComputedStyle(a);
      if (a.hasAttribute('data-qa-camera') || o.overflowX !== 'visible' || o.overflowY !== 'visible') {
        const c = a.getBoundingClientRect();
        area = {
          left: Math.max(area.left, c.left),
          top: Math.max(area.top, c.top),
          right: Math.min(area.right, c.right),
          bottom: Math.min(area.bottom, c.bottom)
        };
      }
    }
    return area;
  }

  function renderedFont(e) {
    const size = parseFloat(getComputedStyle(e).fontSize) || 0;
    const m = e instanceof SVGGraphicsElement ? e.getScreenCTM() : null;
    return m ? size * Math.hypot(m.a, m.b) : size;
  }

  const marked = [...document.querySelectorAll('[data-qa-text]')].filter(visible);
  if (scene && !scene.querySelector('[data-qa-text]')) {
    problems.push({ code: 'NO_SCENE_TEXT_INSTRUMENTATION', detail: 'Mark essential scene text with data-qa-text' });
  }

  for (const e of marked) {
    const r = e.getBoundingClientRect();
    const name = e.dataset.qaText;
    const scrolls = Boolean(e.closest('[data-qa-scroll]'));
    if (!scrolls && (r.left < -1 || r.right > innerWidth + 1)) {
      problems.push({ code: 'OUTSIDE_PAGE_WIDTH', element: name, box: toBox(r) });
    }
    const boundary = e.closest('[data-qa-boundary]');
    if (boundary && !scrolls && outside(r, boundary.getBoundingClientRect())) {
      problems.push({ code: 'OUTSIDE_BOUNDARY', element: name, boundary: boundary.dataset.qaBoundary, box: toBox(r) });
    }
    const clip = clipper(e);
    if (clip && clip !== boundary && outside(r, clip.getBoundingClientRect())) {
      problems.push({ code: 'TEXT_CLIPPED', element: name, by: clip.tagName.toLowerCase(), box: toBox(r) });
    }
    const font = renderedFont(e);
    if (e.textContent.trim() && font < minFont) {
      problems.push({ code: 'TEXT_TOO_SMALL', element: name, px: Math.round(font * 10) / 10, min: minFont });
    }
    const seen = painted(e);
    if (!e.dataset.qaAllowOverlap && seen.right - seen.left > 0.5 && seen.bottom - seen.top > 0.5) {
      textBoxes.push({ e, r: seen, name });
    }
  }

  for (let i = 0; i < textBoxes.length; i++) {
    for (let j = i + 1; j < textBoxes.length; j++) {
      const a = textBoxes[i];
      const b = textBoxes[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      if (
        Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 2 &&
        Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 2
      ) {
        problems.push({ code: 'TEXT_OVERLAP', elements: [a.name, b.name] });
      }
    }
  }

  if (document.documentElement.scrollWidth > innerWidth + 1) {
    problems.push({ code: 'PAGE_HORIZONTAL_OVERFLOW' });
  }

  if (innerWidth >= 1000 && innerHeight >= 700) {
    const control = document.querySelector('[data-player="continue"]');
    if (control && control.getBoundingClientRect().bottom > innerHeight + 1) {
      problems.push({
        code: 'CONTROLS_BELOW_FOLD',
        bottom: Math.round(control.getBoundingClientRect().bottom),
        viewport: innerHeight
      });
    }
  }

  const words = str => (str.match(/[\p{L}\p{N}][\p{L}\p{N}'’.,%-]*/gu) || []).length;
  const titleEl = document.querySelector('[data-player="title"]');
  const captionEl = document.querySelector('[data-player="caption"]');
  if (titleEl && words(titleEl.textContent) > budget.title) {
    problems.push({ code: 'TITLE_TOO_LONG', words: words(titleEl.textContent), max: budget.title });
  }
  if (captionEl && captionEl.checkVisibility() && words(captionEl.textContent) > budget.caption) {
    problems.push({ code: 'CAPTION_TOO_LONG', words: words(captionEl.textContent), max: budget.caption });
  }

  const norm = str => (str.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(w => w.length >= 4);
  const echoes = (arr, set) => arr.length >= 4 && arr.filter(w => set.has(w)).length / arr.length >= 0.8;

  if (scene) {
    const voice = captionEl && captionEl.checkVisibility() && captionEl.textContent.trim() ? captionEl : null;
    const prose = [...scene.querySelectorAll('.sc-say,.sc-sub,.sc-read,.sc-feedback')].filter(
      e => visible(e) && !e.closest('.mock,.mock-app,[data-qa-mock]')
    );
    if (voice && prose.length) {
      problems.push({ code: 'TEXT_COMPETES', detail: 'Scene prose and bar voice are both visible' });
    }
    if (voice) {
      const voiceWords = new Set(norm(voice.textContent));
      for (const e of scene.querySelectorAll('[data-qa-text]')) {
        if (visible(e) && !e.closest('.mock,.mock-app,[data-qa-mock]') && echoes(norm(e.textContent), voiceWords)) {
          problems.push({ code: 'TEXT_REPEATS', element: e.dataset.qaText });
        }
      }
      if (titleEl && echoes(norm(titleEl.textContent), voiceWords)) {
        problems.push({ code: 'TITLE_REPEATS_VOICE' });
      }
    }
    const svgLabels = new Set(
      [...scene.querySelectorAll('svg text')]
        .filter(e => visible(e) && !e.closest('[data-qa-mock],[aria-hidden="true"]') && /\p{L}{3}/u.test(e.textContent))
        .map(e => e.textContent.trim())
    );
    if (svgLabels.size > budget.labels) {
      problems.push({ code: 'TOO_MANY_LABELS', count: svgLabels.size, max: budget.labels });
    }

    let wordTotal = 0;
    const sizes = [];
    const colors = new Set();
    const families = new Set();
    const walker = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || !node.textContent.trim() || parent.closest('.mock,.mock-app,[data-qa-mock],[data-qa-budget-exempt],[aria-hidden="true"]')) {
        continue;
      }
      if (!parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      wordTotal += words(node.textContent);
      const st = getComputedStyle(parent);
      const fam = st.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      sizes.push(renderedFont(parent));
      colors.add(parent instanceof SVGElement ? st.fill : st.color);
      if (!/mono|menlo|consolas|courier/i.test(fam)) families.add(fam);
    }
    const kind = document.querySelector('.lp')?.dataset.kind || '';
    const maxWords = budget[kind] ?? budget.scene;
    if (wordTotal > maxWords) {
      problems.push({ code: 'TEXT_WALL', words: wordTotal, max: maxWords, kind });
    }
    const tiers = [];
    for (const sz of sizes.sort((a, b) => a - b)) {
      if (!tiers.length || sz > tiers[tiers.length - 1] * 1.18) tiers.push(sz);
    }
    if (tiers.length > typeSizes) {
      problems.push({ code: 'TYPE_SIZES', tiers: tiers.map(v => Math.round(v)), max: typeSizes });
    }
    if (colors.size > textColors) {
      problems.push({ code: 'TEXT_COLORS', count: colors.size, max: textColors });
    }
    if (families.size > maxFamilies) {
      problems.push({ code: 'FONT_FAMILIES', families: [...families], max: maxFamilies });
    }

    if (endpoint && coverage[kind]) {
      const area = scene.getBoundingClientRect();
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const e of scene.querySelectorAll('*')) {
        const isMock = e.matches('.mock,.mock-app,[data-qa-mock]');
        if (!isMock && (e.closest('.mock,.mock-app,[data-qa-mock]') || (e.children.length && !(e instanceof SVGTextElement)) || e.tagName.toLowerCase() === 'svg')) {
          continue;
        }
        if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const r = e.getBoundingClientRect();
        if (r.width < 1 || r.height < 1 || r.width * r.height > area.width * area.height * 0.95) continue;
        x0 = Math.min(x0, r.left);
        y0 = Math.min(y0, r.top);
        x1 = Math.max(x1, r.right);
        y1 = Math.max(y1, r.bottom);
      }
      const filled = x1 > x0 ? ((x1 - x0) * (y1 - y0)) / (area.width * area.height) : 0;
      if (filled < coverage[kind]) {
        problems.push({ code: 'SCENE_SPARSE', filled: Math.round(filled * 100) / 100, min: coverage[kind], kind });
      }
    }
  }

  for (const e of [...document.querySelectorAll('[data-qa-focal]')].filter(visible)) {
    const r = e.getBoundingClientRect();
    const boundary = e.closest('[data-qa-boundary]');
    if (boundary && outside(r, boundary.getBoundingClientRect())) {
      problems.push({ code: 'FOCAL_CROPPED', element: e.dataset.qaFocal });
    }
    const cam = clipper(e, { camera: true });
    if (cam && outside(r, cam.getBoundingClientRect())) {
      problems.push({ code: 'FOCAL_CROPPED', element: e.dataset.qaFocal, by: 'camera' });
    }
  }

  const running = document.getAnimations().filter(a => a.playState === 'running').length;
  if (running) problems.push({ code: 'UNCONTROLLED_ANIMATION', count: running });

  const sRect = scene?.getBoundingClientRect();
  return {
    problems,
    markedTextCount: marked.length,
    scene: sRect ? { x: sRect.x + scrollX, y: sRect.y + scrollY, width: sRect.width, height: sRect.height } : null
  };
}

function selected(filter, id) {
  return !filter || filter === 'all' || String(filter).split(',').includes(id);
}

function safe(value) {
  return String(value).replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function capture(options) {
  if (!options._[0] || !options.out) {
    throw new Error('Usage: capture.mjs lesson.html --out DIR --mode keyframes|motion [--viewports 1440x900,390x844] [--langs en-US,pt-BR] [--themes light,dark]');
  }
  const file = resolve(options._[0]);
  const out = resolve(String(options.out));
  const mode = String(options.mode || 'keyframes');
  if (!['keyframes', 'motion'].includes(mode)) throw new Error(`Unknown mode ${mode}`);
  const fps = positive(options.fps || 30, 'fps');
  const limit = positive(options['max-frames'] || 6000, 'max-frames');
  const minFont = positive(options['min-font'] || 11, 'min-font');
  try {
    await access(join(out, 'manifest.json'));
    if (!options.overwrite) throw new Error('Output already contains manifest.json; pick a new directory or pass --overwrite');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  await mkdir(out, { recursive: true });

  const viewports = String(options.viewports || '1440x900').split(',').map(v => {
    const m = /^(\d+)x(\d+)$/.exec(v.trim());
    if (!m) throw new Error(`Invalid viewport ${v}`);
    return { width: positive(m[1], 'width'), height: positive(m[2], 'height') };
  });
  const langs = String(options.langs || 'en-US').split(',').map(s => s.trim()).filter(Boolean);
  const themes = String(options.themes || 'light').split(',').map(s => s.trim()).filter(Boolean);

  const browser = await launch(options);
  const manifest = {
    format: 2,
    source: file,
    sourceHash: await sourceHash(file),
    mode,
    fps,
    createdAt: new Date().toISOString(),
    minFont,
    langs,
    themes,
    frames: [],
    groups: [],
    errors: [],
    externalRequests: [],
    dependencies: []
  };
  const deps = new Set([file]);

  try {
    for (const viewport of viewports) {
      const session = await openLesson(browser, file, viewport);
      const { page } = session;
      const info = await page.evaluate(() => window.lesson.getManifest());
      let matched = 0;
      for (const lang of langs) {
        for (const theme of themes) {
          for (let i = 0; i < info.slides.length; i++) {
            const slide = info.slides[i];
            if (!selected(options.slides, slide.id)) continue;
            for (let k = 0; k < slide.steps.length; k++) {
              const step = slide.steps[k];
              if (!selected(options.steps, step.id)) continue;
              matched++;
              const scenarios = [
                ...(slide.auditDefault === false ? [] : [{ id: 'default', inputs: {} }]),
                ...(slide.auditCases || [])
              ].filter(sc => selected(options.scenarios, sc.id));
              for (const scenario of scenarios) {
                const times = mode === 'motion' && step.duration > 0
                  ? Array.from({ length: Math.ceil(step.duration * fps) + 1 }, (_, j) => Math.min(j / fps, step.duration))
                  : [...new Set([0, step.duration * 0.25, step.duration * 0.5, step.duration * 0.75, step.duration])];
                if (manifest.frames.length + times.length > limit) {
                  throw new Error(`Capture exceeds --max-frames (${limit}); filter slides/steps/langs/themes or batch runs`);
                }
                const vpKey = `${viewport.width}x${viewport.height}`;
                const groupId = `${vpKey}--${lang}--${theme}--${slide.id}--${step.id}--${scenario.id}`;
                const group = {
                  id: groupId,
                  title: slide.titleByLang?.[lang] || slide.title,
                  slide: i,
                  step: k,
                  duration: step.duration,
                  scenario,
                  viewport,
                  lang,
                  theme,
                  frames: []
                };
                manifest.groups.push(group);
                for (let f = 0; f < times.length; f++) {
                  const targetState = { slide: i, step: k, time: times[f], inputs: scenario.inputs, lang, theme };
                  await page.evaluate(st => window.lesson.seek(st), targetState);
                  const layout = await page.evaluate(inspectFrame, {
                    minFont,
                    endpoint: k === slide.steps.length - 1 && times[f] === step.duration
                  });
                  const name = `${safe(groupId)}-${hash(groupId).slice(0, 8)}--${String(f).padStart(5, '0')}.png`;
                  const image = await page.screenshot({ path: join(out, name), fullPage: true, caret: 'hide' });
                  const index = manifest.frames.length;
                  manifest.frames.push({ index, groupId, state: targetState, viewport, lang, theme, file: name, imageHash: hash(image), layout });
                  group.frames.push(index);
                }
              }
            }
          }
        }
      }
      if (!matched) throw new Error('No slides or steps matched selection');
      for (const dep of session.files) deps.add(dep);
      manifest.errors.push(...session.errors);
      manifest.externalRequests.push(...session.external);
      await session.close();
    }
    if (!manifest.frames.length) throw new Error('No scenarios matched selection');
    for (const dep of [...deps].sort()) {
      manifest.dependencies.push({ path: dep, hash: await sourceHash(dep) });
    }
    manifest.artifactHash = hash(JSON.stringify(manifest.dependencies));
    manifest.problemFrames = manifest.frames.filter(f => f.layout.problems.length).length;
    manifest.errors = [...new Set(manifest.errors)];
    manifest.externalRequests = [...new Set(manifest.externalRequests)];
    await writeFile(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
    await writeFile(
      join(out, 'review.json'),
      JSON.stringify({
        artifactHash: manifest.artifactHash,
        groups: manifest.groups.map(g => ({ id: g.id, status: 'pending', notes: '', sheets: [] }))
      }, null, 2)
    );
    console.log(JSON.stringify({
      frames: manifest.frames.length,
      groups: manifest.groups.length,
      problemFrames: manifest.problemFrames,
      errors: manifest.errors.length,
      manifest: join(out, 'manifest.json')
    }));
    if (manifest.problemFrames || manifest.errors.length || manifest.externalRequests.length) process.exitCode = 1;
    return manifest;
  } finally {
    await browser.close();
  }
}

if (isMain(import.meta.url)) {
  capture(args()).catch(err => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
