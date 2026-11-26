// HomeLedger play-test + screenshots (run from the repo root):
//   node shots.mjs
// Serves app/ on localhost, opens it in headless Chromium, walks every
// page, exercises the controls (add a transaction, change month, mark a bill
// paid, add to a savings goal, save a budget limit), and takes 4 screenshots
// of the site's own code into screenshots/.

import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { statSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = 8125;
const BASE = `http://127.0.0.1:${PORT}`;

const server = spawn('node', ['serve.ts', String(PORT)], { cwd: here, stdio: 'pipe' });
await new Promise((resolve) => {
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) resolve(); });
  setTimeout(resolve, 5000);
});

const exe = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

const consoleErrors = [];
const badRequests = [];
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
page.on('pageerror', (err) => consoleErrors.push(String(err)));
page.on('request', (req) => {
  const url = req.url();
  if (!url.startsWith(BASE) && !url.startsWith('data:')) badRequests.push(url);
});
page.on('requestfailed', (req) => badRequests.push('FAILED ' + req.url()));

function check(name, ok) {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
  if (!ok) process.exitCode = 1;
}

// --- 1. Dashboard loads clean ---
await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
check('dashboard shows November totals', (await page.textContent('#view')).includes('November 2026'));
check('dashboard shows income figure', (await page.textContent('#view')).includes('₦1,092,000'));
check('donut canvas drawn', await page.evaluate(() => {
  const c = document.getElementById('donut');
  return c && c.width > 0;
}));

// --- 2. Month switching works ---
await page.selectOption('#month-select', '2026-10');
await page.waitForTimeout(300);
check('October loads', (await page.textContent('#view')).includes('October 2026'));
await page.selectOption('#month-select', '2026-11');
await page.waitForTimeout(300);

// --- 3. Add a transaction, then see it in the list ---
await page.goto(BASE + '/#/transactions', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.fill('#tx-desc', 'Test — groundnuts from Mile 12');
await page.fill('#tx-amount', '3500');
await page.selectOption('#tx-category', 'groceries');
await page.click('#tx-submit');
await page.waitForTimeout(400);
check('added transaction appears', (await page.textContent('#view')).includes('Test — groundnuts from Mile 12'));

// --- 4. Search filters the list ---
await page.fill('#tx-search', 'groundnuts');
await page.waitForTimeout(400);
check('search narrows to the new row', (await page.textContent('#view')).includes('groundnuts') &&
  !(await page.textContent('#view')).includes('Shoprite weekly shop'));

// --- 5. Budgets page + save a limit ---
await page.goto(BASE + '/#/budgets', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
const budgetForm = page.locator('.budget-form').first();
await budgetForm.locator('input[name="limit"]').fill('200000');
await budgetForm.locator('button[type="submit"]').click();
await page.waitForTimeout(400);
check('budget limit saved', (await page.textContent('#view')).includes('₦200,000'));

// --- 6. Bills page + mark one paid (October has unpaid bills: the
// October electricity token was ₦38,500, not the usual ₦42,000) ---
await page.selectOption('#month-select', '2026-10');
await page.goto(BASE + '/#/bills', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
check('October shows unpaid bills', (await page.textContent('#view')).includes('Due'));
const before = await page.textContent('#view');
await page.locator('[data-action="pay-bill"]').first().click();
await page.waitForTimeout(400);
const after = await page.textContent('#view');
check('marking a bill paid changes the count', before !== after);
await page.selectOption('#month-select', '2026-11');

// --- 7. Savings page + add to a goal ---
await page.goto(BASE + '/#/savings', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
const goalForm = page.locator('.goal-form').first();
await goalForm.locator('input[name="add"]').fill('50000');
await goalForm.locator('button[type="submit"]').click();
await page.waitForTimeout(400);
check('goal total grew', (await page.textContent('#view')).includes('₦970,000'));

// --- 8. Reports page + bar chart ---
await page.goto(BASE + '/#/reports', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
check('reports shows three months', (await page.textContent('#view')).includes('Average monthly'));
check('bar chart drawn', await page.evaluate(() => {
  const c = document.getElementById('bars');
  return c && c.width > 0;
}));

// --- 9. Screenshots (reset data first so shots show the sample household) ---
await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' });
await page.click('#reset-data');
page.on('dialog', (d) => d.accept());
await page.waitForTimeout(300);
await page.click('#reset-data');
await page.waitForTimeout(500);
check('reset restores the sample data', (await page.textContent('#view')).includes('₦920,000'));
check('reset clears the test transaction', !(await page.textContent('#view')).includes('groundnuts'));

const shots = [
  ['1-dashboard.jpg', '#/dashboard', 1280, 800],
  ['2-transactions.jpg', '#/transactions', 1280, 800],
  ['3-budgets.jpg', '#/budgets', 1280, 800],
  ['4-reports-phone.jpg', '#/reports', 390, 844],
];
for (const [name, route, w, h] of shots) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(BASE + '/' + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(here, 'screenshots', name), type: 'jpeg', quality: 88 });
  const st = statSync(join(here, 'screenshots', name));
  console.log('shot', name, st.size + ' bytes');
  check(name + ' under 256 KiB', st.size <= 262144);
}

// --- 10. Final error sweep ---
check('no console errors', consoleErrors.length === 0);
if (consoleErrors.length) console.log(consoleErrors);
check('no external requests', badRequests.length === 0);
if (badRequests.length) console.log(badRequests);

await browser.close();
server.kill();
console.log('done');
