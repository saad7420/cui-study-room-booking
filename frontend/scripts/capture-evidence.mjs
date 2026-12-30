// Captures exam evidence with Playwright (Edge):
//  - evidence/tests.png      : the real output of `npm test` (from evidence/tests-output.txt)
//  - evidence/e2e.png        : the real output of `npm run test:e2e`
//  - evidence/screenshots/*  : the running app (needs API on :4000 and web on :3000)
// Usage: node scripts/capture-evidence.mjs   (after saving the *.txt outputs)
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const EV = new URL('../../evidence/', import.meta.url);
const BASE = process.env.BASE_URL || 'http://localhost:3000';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function terminalHtml(title, cmd, text) {
  const body = esc(text)
    .replace(/^(PASS|.*√.*|ok \d.*|.*\d+ passed.*)$/gm, '<span style="color:#4ade80">$1</span>')
    .replace(/^(FAIL|.*✕.*|not ok.*)$/gm, '<span style="color:#f87171">$1</span>');
  return `<html><body style="margin:0;background:#0c0c0c">
  <div style="font:12px Segoe UI;color:#ccc;background:#1f1f1f;padding:6px 12px">${title}</div>
  <pre style="margin:0;padding:14px 16px;color:#e5e5e5;font:14px/1.45 Consolas,monospace;white-space:pre-wrap">PS C:\\...\\CSC337_Lab_Final\\frontend&gt; ${cmd}\n${body}</pre></body></html>`;
}

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });

for (const [file, png, cmd] of [
  ['tests-output.txt', 'tests.png', 'npm test -- --verbose'],
  ['e2e-output.txt', 'e2e.png', 'npm run test:e2e'],
]) {
  await page.setContent(terminalHtml('Windows PowerShell', cmd, readFileSync(new URL(file, EV), 'utf8')));
  await page.screenshot({ path: fileURLToPath(new URL(png, EV)), fullPage: true });
}

const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(`screenshots/${name}.png`, EV)), fullPage: true });
await page.setViewportSize({ width: 1280, height: 800 });

await page.goto(`${BASE}/`); await shot('01-home');
await page.goto(`${BASE}/resources`); await page.getByText(/rooms? found/).waitFor(); await shot('02-resources');
await page.getByLabel('Search study rooms').fill('library'); await page.waitForTimeout(900); await shot('03-resources-search');
await page.goto(`${BASE}/resources`); await page.getByText(/rooms? found/).waitFor();
await page.getByRole('button', { name: 'Next →' }).click(); await page.getByText('Page 2 of').waitFor(); await shot('04-resources-page2');
await page.getByRole('button', { name: '← Previous' }).click(); await page.getByText('Page 1 of').waitFor();
await page.locator('article h3 a').first().click(); await page.waitForURL(/\/resources\/.+/); await shot('05-resource-detail');
await page.goto(`${BASE}/resources/does-not-exist`); await shot('06-resource-404');

await page.goto(`${BASE}/dashboard`); await page.waitForURL(/login/); await shot('07-login-redirect');
await page.getByLabel('Username').fill('student1'); await page.getByLabel('Password').fill('pass1234');
await page.getByRole('button', { name: 'Log in' }).click(); await page.waitForURL(/dashboard/);
const select = page.getByLabel('Study room');
await page.waitForFunction(() => document.querySelectorAll('#roomId option').length > 1);
const date = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
await select.selectOption({ label: 'CS Block Discussion Room' });
await page.getByLabel('Date').fill(date); await page.getByLabel('Start time').fill('14:00'); await page.getByLabel('End time').fill('15:30');
await page.getByLabel('Purpose (optional)').fill('FYP group meeting');
await page.getByRole('button', { name: 'Book room' }).click();
await page.getByTestId('booking-item').filter({ hasText: 'FYP group meeting' }).getByText('pending').waitFor();
await shot('08-dashboard-booking-created');
await page.getByLabel('Start time').fill('15:00'); await page.getByLabel('End time').fill('16:00');
await page.getByLabel('Purpose (optional)').fill('Overlapping slot');
await page.getByRole('button', { name: 'Book room' }).click();
await page.getByText('Booking conflict (409)').waitFor(); await shot('09-dashboard-409-conflict');
await page.getByRole('button', { name: 'Book room' }).click(); // empty-field check
await page.goto(`${BASE}/staff`); await page.waitForURL(/forbidden/); await shot('10-staff-forbidden-for-student');
await page.getByRole('button', { name: 'Log out' }).click(); await page.waitForURL(`${BASE}/`);

await page.goto(`${BASE}/login?callbackUrl=/staff`);
await page.getByLabel('Username').fill('staff1'); await page.getByLabel('Password').fill('pass1234');
await page.getByRole('button', { name: 'Log in' }).click(); await page.waitForURL(/staff/);
await page.getByRole('table').waitFor(); await shot('11-staff-page');
const r = await page.request.get(`${BASE}/api/staff`); console.log('/api/staff as staff ->', r.status());

await page.goto(`${BASE}/api/health`); await shot('12-api-health');
await browser.close();
console.log('evidence captured');
