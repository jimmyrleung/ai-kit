import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { args, launch, openLesson } from './lib.mjs';
import { pack } from './pack.mjs';
import { capture } from './capture.mjs';
import { buildStoryboard } from './storyboard.mjs';
import { buildContactSheets } from './contact_sheet.mjs';
import { runAudit } from './audit.mjs';

const options = args();
const skillRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const exampleHtml = join(skillRoot, 'examples', 'queue-flow', 'lesson.html');
const workDir = await mkdtemp(join(tmpdir(), 'build-interactive-lessons-test-'));

function assert(cond, message) {
  if (!cond) throw new Error(`Assertion failed: ${message}`);
}

try {
  const packed = join(workDir, 'packed.html');
  const packResult = await pack(exampleHtml, packed);
  assert(packResult.bytes > 50000, 'Packed HTML should embed fonts and runtime');
  const packedHtml = await readFile(packed, 'utf8');
  assert(!/<link[^>]+rel=['"]stylesheet['"]/i.test(packedHtml), 'Packed HTML must have no external stylesheet links');
  assert(!/<script[^>]+src=/i.test(packedHtml), 'Packed HTML must have no external script tags');

  const kfDir = join(workDir, 'kf');
  const kfManifest = await capture({
    _: [packed],
    out: kfDir,
    mode: 'keyframes',
    viewports: '1440x900,390x844',
    langs: 'en-US,pt-BR',
    themes: 'light,dark',
    channel: options.channel
  });
  assert(kfManifest.problemFrames === 0, `Expected 0 keyframe problem frames, got ${kfManifest.problemFrames}`);
  assert(kfManifest.errors.length === 0, `Expected 0 page errors, got ${kfManifest.errors.join('; ')}`);
  assert(kfManifest.externalRequests.length === 0, 'Expected 0 external network requests');

  const sb = await buildStoryboard({
    _: [join(kfDir, 'manifest.json')],
    viewport: '1440x900',
    lang: 'en-US',
    theme: 'light',
    scenario: 'default'
  });
  assert(sb.files.length >= 1, 'Expected at least 1 storyboard sheet');

  const motionDir = join(workDir, 'motion');
  const motionManifest = await capture({
    _: [packed],
    out: motionDir,
    mode: 'motion',
    fps: 10,
    viewports: '1440x900',
    langs: 'en-US',
    themes: 'light',
    channel: options.channel
  });
  assert(motionManifest.problemFrames === 0, `Expected 0 motion problem frames, got ${motionManifest.problemFrames}`);

  const sheets = await buildContactSheets({
    _: [join(motionDir, 'manifest.json')],
    stride: 2,
    crop: 'scene'
  });
  assert(sheets.groups.length === motionManifest.groups.length, 'Contact sheets must cover every motion group');

  const auditOut = join(workDir, 'audit.json');
  const auditReport = await runAudit({
    _: [packed],
    capture: join(motionDir, 'manifest.json'),
    out: auditOut,
    channel: options.channel
  });
  assert(auditReport.automated === 'passed', `Audit failed: ${JSON.stringify(auditReport.problems)}`);

  const browser = await launch(options);
  try {
    const session = await openLesson(browser, packed);
    const { page } = session;
    const manifest = await page.evaluate(() => window.lesson.getManifest());
    const practiceIdx = manifest.slides.findIndex(s => s.kind === 'practice');
    assert(practiceIdx >= 0, 'Reference lesson must include a practice slide');
    await page.evaluate(i => window.lesson.seek({ slide: i, step: 0, time: 0.6, lang: 'en-US', theme: 'light' }), practiceIdx);
    const disabledBefore = await page.locator('[data-player="continue"]').isDisabled();
    assert(disabledBefore, 'Continue must stay locked before choosing an answer');
    await page.locator('[data-choice]').first().click();
    const disabledAfter = await page.locator('[data-player="continue"]').isDisabled();
    assert(!disabledAfter, 'Continue must unlock after choosing an answer');
    await page.locator('[data-player="continue"]').click();
    await page.waitForFunction(() => !window.lesson.playing);
    const feedbackVisible = await page.locator('.sc-feedback').isVisible();
    assert(feedbackVisible, 'Practice feedback must appear after Check');

    await page.locator('input[name="lesson-lang"][value="pt-BR"]').click({ force: true });
    const ptState = await page.evaluate(() => window.lesson.getState());
    assert(ptState.lang === 'pt-BR' && ptState.slide === practiceIdx && ptState.step === 1, 'Language toggle must preserve practice feedback state');

    await page.locator('[data-command="sources"]').first().click();
    assert(await page.locator('[data-player="drawer"]').isVisible(), 'Sources drawer must open');
    await page.keyboard.press('Escape');
    assert(!(await page.locator('[data-player="drawer"]').isVisible()), 'Escape must close Sources drawer');
    await session.close();
  } finally {
    await browser.close();
  }

  const brokenHtml = join(workDir, 'broken.html');
  await writeFile(
    brokenHtml,
    packedHtml.replace('</style>', '.lp-stage h1 { font-size: 7px !important; }\n</style>'),
    'utf8'
  );
  const brokenDir = join(workDir, 'broken-qa');
  const prevExit = process.exitCode;
  const brokenManifest = await capture({
    _: [brokenHtml],
    out: brokenDir,
    mode: 'keyframes',
    slides: 'hook',
    viewports: '1440x900',
    langs: 'en-US',
    themes: 'light',
    channel: options.channel
  });
  process.exitCode = prevExit || 0;
  assert(
    brokenManifest.frames.some(f => f.layout.problems.some(p => p.code === 'TEXT_TOO_SMALL')),
    'Capture must detect injected TEXT_TOO_SMALL defect'
  );

  console.log(JSON.stringify({ status: 'ok', packedBytes: packResult.bytes, keyframes: kfManifest.frames.length, motionFrames: motionManifest.frames.length, auditChecks: auditReport.checks.length }));
} finally {
  if (!options['keep-work']) {
    await rm(workDir, { recursive: true, force: true });
  } else {
    console.log(JSON.stringify({ workDir }));
  }
}
