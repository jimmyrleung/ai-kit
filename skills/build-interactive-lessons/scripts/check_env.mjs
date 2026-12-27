import { args, resolveDependency, launch } from './lib.mjs';

const options = args();
const report = {
  node: process.version,
  channel: options.channel || 'chromium',
  playwright: null,
  sharp: null,
  browserLaunch: false,
  errors: []
};

try {
  report.playwright = resolveDependency('playwright');
} catch (err) {
  report.errors.push(`playwright: ${err.message}`);
}

try {
  report.sharp = resolveDependency('sharp');
} catch (err) {
  report.errors.push(`sharp: ${err.message}`);
}

if (report.playwright) {
  let browser;
  try {
    browser = await launch(options);
    report.browserLaunch = true;
  } catch (err) {
    report.errors.push(`browser: ${err.message}`);
  } finally {
    await browser?.close();
  }
}

console.log(JSON.stringify(report, null, 2));
if (report.errors.length) process.exitCode = 1;
