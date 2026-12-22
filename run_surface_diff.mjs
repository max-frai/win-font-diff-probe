import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const outFile = process.argv[2] || 'csv-audit-win25.json';
const html = fs.readFileSync(path.resolve('csv_audit_probe.html'), 'utf8');

const server = http.createServer((req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Document-Policy': 'js-profiling',
  });
  res.end(html);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const url = `http://127.0.0.1:${port}/`;

const consoleWarnings = [];
const browser = await chromium.launch({
  channel: 'chrome',
  headless: false,
  args: ['--window-size=1314,801', '--force-device-scale-factor=1', '--lang=en-US'],
});
try {
  const context = await browser.newContext({ viewport: null });
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'warning' || msg.type() === 'error') {
      consoleWarnings.push({ type: msg.type(), text: msg.text() });
    }
  });
  await page.goto(url, { waitUntil: 'load' });
  const report = await page.evaluate(() => window.__runCsvAudit());

  // === Group 9: Interactive Input / Editing / Wheel / ContextMenu / Focus (csv:54, 168, 182, 202-209, 250) ===
  const inputTests = {};

  // 9a. Click & document.hasFocus()
  await page.click('#edit-ta');
  inputTests.hasFocusAfterClick = await page.evaluate(() => document.hasFocus());

  // 9b. EditingBehavior: Ctrl+Shift+Backspace (Linux deletes to start of line; Windows does not)
  await page.evaluate(() => {
    const ta = document.getElementById('edit-ta');
    ta.value = 'hello world';
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  });
  await page.keyboard.press('Control+Shift+Backspace');
  inputTests.afterCtrlShiftBackspace = await page.evaluate(() => document.getElementById('edit-ta').value);

  // 9c. EditingBehavior: Alt+Backspace (Windows undoes; Linux does not)
  await page.evaluate(() => {
    const ta = document.getElementById('edit-ta');
    ta.value = '';
    ta.focus();
  });
  await page.keyboard.type('typed123');
  await page.keyboard.press('Alt+Backspace');
  inputTests.afterAltBackspace = await page.evaluate(() => document.getElementById('edit-ta').value);

  // 9d. contextmenu vs keyup order on Shift+F10 (csv:209: Win fires on keyup, Linux on keydown)
  await page.evaluate(() => {
    window.__cmOrder = [];
    const ta = document.getElementById('edit-ta');
    ta.focus();
    ta.addEventListener('keydown', (e) => { if (e.key === 'F10') window.__cmOrder.push('keydown'); });
    ta.addEventListener('keyup', (e) => { if (e.key === 'F10') window.__cmOrder.push('keyup'); });
    ta.addEventListener('contextmenu', (e) => { e.preventDefault(); window.__cmOrder.push('contextmenu'); });
  });
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(100);
  inputTests.shiftF10Order = await page.evaluate(() => window.__cmOrder);

  // 9e. Duplicate mousemove at identical coordinates (csv:168: Windows drops, Linux may deliver)
  await page.evaluate(() => {
    window.__mmCount = 0;
    window.addEventListener('mousemove', () => { window.__mmCount++; });
  });
  await page.mouse.move(200, 200);
  const c1 = await page.evaluate(() => window.__mmCount);
  await page.mouse.move(200, 200);
  await page.mouse.move(200, 200);
  const c2 = await page.evaluate(() => window.__mmCount);
  inputTests.duplicateMousemoveDelta = c2 - c1;

  // 9f. Wheel deltaY on 100px raw wheel (csv:250)
  await page.evaluate(() => {
    window.__wheel = [];
    window.addEventListener('wheel', (e) => window.__wheel.push({ dy: e.deltaY, mode: e.deltaMode }));
  });
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(50);
  inputTests.wheelEvents = await page.evaluate(() => window.__wheel);

  report.inputTests = inputTests;
  report.consoleWarnings = consoleWarnings;
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
  console.log('Wrote', outFile, 'bytes=', fs.statSync(outFile).size);
} finally {
  await browser.close();
  server.close();
}
