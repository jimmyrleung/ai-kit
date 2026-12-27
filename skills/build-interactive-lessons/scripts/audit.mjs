import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { args, launch, openLesson, sourceHash, hash, dependency, isMain } from './lib.mjs';

export async function runAudit(options) {
  if (!options._[0] || !options.capture || !options.out) {
    throw new Error('Usage: audit.mjs lesson.html --capture DIR/manifest.json --out audit.json [--require-visual]');
  }
  const checks = [];
  const problems = [];
  const record = (name, ok, detail = '') => {
    checks.push({ name, ok, detail });
    if (!ok) problems.push({ name, detail });
  };

  const file = resolve(options._[0]);
  const capturePath = resolve(String(options.capture));
  const dir = dirname(capturePath);
  const manifest = JSON.parse(await readFile(capturePath, 'utf8'));

  record('source-provenance', manifest.sourceHash === (await sourceHash(file)), 'Capture manifest must match the audited HTML');
  for (const dep of manifest.dependencies || []) {
    let actual = null;
    try { actual = await sourceHash(dep.path); } catch {}
    record(`dependency:${dep.path}`, actual === dep.hash, 'Linked source files must match capture');
  }
  record('manifest-integrity', manifest.artifactHash === hash(JSON.stringify(manifest.dependencies)), 'Dependency list hash');
  record('captured-frames', Array.isArray(manifest.frames) && manifest.frames.length > 0);
  record(
    'captured-layout',
    manifest.frames.every(f => f.layout.problems.length === 0),
    `${manifest.frames.filter(f => f.layout.problems.length).length} problem frames`
  );
  record('page-errors', manifest.errors.length === 0, manifest.errors.join('; '));
  record('offline-load', manifest.externalRequests.length === 0, manifest.externalRequests.join('; '));

  for (const frame of manifest.frames) {
    let bytes = Buffer.alloc(0);
    try { bytes = await readFile(join(dir, frame.file)); } catch {}
    if (hash(bytes) !== frame.imageHash) record(`frame:${frame.index}`, false, 'Missing or altered captured PNG');
  }

  const sharp = dependency('sharp');
  const browser = await launch(options);
  try {
    const session = await openLesson(browser, file);
    const { page } = session;
    const info = await page.evaluate(() => window.lesson.getManifest());

    const coverage = info.slides.every((slide, i) =>
      slide.steps.every((_, k) =>
        manifest.groups.some(g => g.slide === i && g.step === k && (g.scenario.id === 'default' || slide.auditDefault === false))
      )
    );
    record('scene-coverage', coverage || Boolean(options.partial), coverage ? 'All slides and steps covered' : 'Partial capture only');

    for (let i = 0; i < info.slides.length; i++) {
      const slide = info.slides[i];
      for (let k = 0; k < slide.steps.length; k++) {
        const target = { slide: i, step: k, time: slide.steps[k].duration * 0.5, inputs: slide.initialInputs || {}, lang: 'en-US', theme: 'light' };
        const snap = async st => {
          await page.evaluate(s => window.lesson.seek(s), st);
          await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
          return {
            html: await page.evaluate(() => document.querySelector('[data-player="scene"]').innerHTML),
            png: await page.locator('[data-player="scene"]').screenshot({ caret: 'hide' })
          };
        };
        const before = await snap(target);
        await page.evaluate(s => window.lesson.seek(s), { slide: (i + 1) % info.slides.length, step: 0, time: 0, lang: 'en-US', theme: 'light' });
        const after = await snap(target);
        let same = before.html === after.html && before.png.equals(after.png);
        let detail = 'Direct and out-of-order seeks must produce identical output';
        if (!same && before.html === after.html) {
          const a = await sharp(before.png).raw().toBuffer({ resolveWithObject: true });
          const b = await sharp(after.png).raw().toBuffer();
          let diff = 0;
          for (let p = 0; p < b.length; p += a.info.channels) {
            if (Math.abs(a.data[p] - b[p]) + Math.abs(a.data[p + 1] - b[p + 1]) + Math.abs(a.data[p + 2] - b[p + 2]) > 24) diff++;
          }
          const ratio = diff / (a.info.width * a.info.height);
          same = ratio < 0.002;
          detail = `Same DOM; ${(ratio * 100).toFixed(3)}% pixel delta`;
        }
        record(`seek:${slide.id}/${slide.steps[k].id}`, same, detail);
      }
    }

    const multi = info.slides.findIndex(s => s.steps.length > 1);
    if (multi >= 0) {
      await page.evaluate(i => window.lesson.seek({ slide: i, step: 0, lang: 'en-US', theme: 'light' }), multi);
      await page.evaluate(() => window.lesson.nextStep());
      const seconds = info.slides[multi].steps[1].duration;
      await page.waitForFunction(() => !window.lesson.playing, null, { timeout: Math.max(5000, seconds * 1000 + 3000) });
      const stopped = await page.evaluate(() => window.lesson.getState());
      record('one-step-stops', stopped.slide === multi && stopped.step === 1 && Math.abs(stopped.time - seconds) < 0.001);

      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.evaluate(i => window.lesson.seek({ slide: i, step: 0, lang: 'en-US', theme: 'light' }), multi);
      await page.evaluate(() => window.lesson.nextStep());
      const reduced = await page.evaluate(() => window.lesson.getState());
      record(
        'reduced-motion-one-step',
        reduced.step === 1 && Math.abs(reduced.time - seconds) < 0.001 && !(await page.evaluate(() => window.lesson.playing))
      );
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    }

    await page.evaluate(() => {
      const m = window.lesson.getManifest();
      window.lesson.seek({ slide: 0, step: m.slides[0].steps.length - 1, lang: 'en-US', theme: 'light' });
      window.lesson.play();
    });
    const total = info.slides[0].steps.reduce((sum, s) => sum + s.duration, 0);
    await page.waitForFunction(() => !window.lesson.playing, null, { timeout: Math.max(5000, total * 1000 + 3000) });
    const end = await page.evaluate(() => window.lesson.getState());
    record('play-stops-before-next-slide', end.slide === 0 && end.step === info.slides[0].steps.length - 1);

    const editable = info.slides.findIndex(s => s.initialInputs && Object.keys(s.initialInputs).length);
    if (editable >= 0) {
      await page.evaluate(i => window.lesson.seek({ slide: i }), editable);
      const input = page.locator('input[type="range"],input[type="number"],textarea,select').first();
      if (await input.count()) {
        const before = await page.evaluate(() => window.lesson.getState());
        await input.focus();
        await page.keyboard.press('ArrowRight');
        const after = await page.evaluate(() => window.lesson.getState());
        record('editing-keeps-navigation', before.slide === after.slide && before.step === after.step);
      }
    }

    const translatedTitles = info.slides.every(s => {
      const en = (s.titleByLang?.['en-US'] || '').trim();
      const pt = (s.titleByLang?.['pt-BR'] || '').trim();
      return en.length > 0 && pt.length > 0 && en !== pt;
    });
    record('bilingual-slide-titles', translatedTitles, 'Every slide must have distinct non-empty en-US and pt-BR titles');

    const switchTarget = Math.min(1, info.slides.length - 1);
    await page.evaluate(i => window.lesson.seek({ slide: i, step: 0, time: 0, lang: 'en-US', theme: 'light' }), switchTarget);
    const enState = await page.evaluate(() => ({
      state: window.lesson.getState(),
      title: document.querySelector('[data-player="title"]').textContent,
      bg: getComputedStyle(document.body).backgroundColor
    }));
    await page.evaluate(() => window.lesson.setLanguage('pt-BR'));
    const ptState = await page.evaluate(() => ({
      state: window.lesson.getState(),
      title: document.querySelector('[data-player="title"]').textContent
    }));
    record(
      'bilingual-switch-preserves-state',
      ptState.state.slide === enState.state.slide &&
        ptState.state.step === enState.state.step &&
        ptState.state.time === enState.state.time &&
        ptState.title !== enState.title,
      'Switching EN -> PT-BR must keep slide/step/time and translate visible chrome'
    );

    await page.evaluate(() => window.lesson.setTheme('dark'));
    const darkState = await page.evaluate(() => ({
      state: window.lesson.getState(),
      bg: getComputedStyle(document.body).backgroundColor
    }));
    record(
      'theme-switch-preserves-state',
      darkState.state.slide === enState.state.slide &&
        darkState.state.step === enState.state.step &&
        darkState.bg !== enState.bg,
      'Switching light -> dark must keep slide/step/time and change rendered surface color'
    );

    record('audit-page-errors', session.errors.length === 0, session.errors.join('; '));
    record('audit-offline', session.external.length === 0, session.external.join('; '));
    await session.close();

    let visual = { status: 'pending', detail: 'No completed visual review recorded' };
    try {
      const review = JSON.parse(await readFile(join(dir, 'review.json'), 'utf8'));
      const sheets = JSON.parse(await readFile(join(dir, 'sheets.json'), 'utf8'));
      let intact = sheets.artifactHash === manifest.artifactHash;
      for (const group of sheets.groups) {
        for (const sheet of group.sheets) {
          intact &&= hash(await readFile(join(dir, sheet.file))) === sheet.hash;
        }
      }
      const complete = review.artifactHash === manifest.artifactHash && manifest.groups.every(group => {
        const entry = review.groups.find(r => r.id === group.id);
        return entry?.status === 'pass' && Boolean(entry.notes?.trim()) && Array.isArray(entry.sheets) && entry.sheets.length > 0;
      });
      visual = {
        status: complete && intact ? 'recorded-pass' : 'pending-or-failed',
        stride: sheets.stride,
        detail: 'Recorded by reviewer; script verifies file integrity, not human visual judgement'
      };
      record('visual-sheet-integrity', intact);
    } catch (err) {
      visual.detail = err.message;
    }

    const verdict = problems.length
      ? 'failed'
      : !coverage
        ? 'partial-review-only'
        : visual.status === 'recorded-pass'
          ? 'ready-with-recorded-review'
          : 'needs-visual-review';
    const report = {
      artifactHash: manifest.artifactHash,
      source: file,
      automated: problems.length ? 'failed' : 'passed',
      visual,
      verdict,
      checks,
      problems
    };
    const outPath = resolve(String(options.out));
    await mkdir(dirname(outPath), { recursive: true });
    await writeFile(outPath, JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ automated: report.automated, visual: visual.status, verdict, checks: checks.length, problems: problems.length }));
    if (problems.length || (options['require-visual'] && visual.status !== 'recorded-pass')) process.exitCode = 1;
    return report;
  } finally {
    await browser.close();
  }
}

if (isMain(import.meta.url)) {
  runAudit(args()).catch(err => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
