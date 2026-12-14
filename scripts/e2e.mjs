/**
 * Browser walkthrough of the main flows against a running server:
 *   BASE=http://localhost:3000 npm run test:e2e
 * Requires Playwright and a seeded database. Creates, clones and deletes builds.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const out = (n) => `${process.env.E2E_OUT ?? '/tmp'}/${n}`;
function assert(c, m) { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok -', m); }

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  const waitIdle = async () => { await page.waitForLoadState('networkidle'); await page.waitForFunction(() => !document.querySelector('[aria-label="Saving"]')); };
  const pick = async (category, search, name) => {
    await page.getByRole('button', { name: new RegExp(`^Choose ${category}`, 'i') }).click();
    const dlg = page.getByRole('dialog');
    await dlg.waitFor();
    if (search) await dlg.getByLabel(/^Search /).fill(search);
    const row = dlg.locator('tr', { hasText: name }).first();
    await row.waitFor({ timeout: 20000 });
    await row.getByRole('button', { name: /^Add/ }).click();
    await dlg.waitFor({ state: 'detached' });
    await waitIdle();
    await page.locator('table').first().locator('tr', { hasText: name }).first().waitFor();
  };
  const setQty = async (name, q) => {
    const row = page.locator('table').first().locator('tr', { hasText: name }).first();
    const input = row.getByRole('spinbutton', { name: 'Quantity', exact: true });
    await input.fill(String(q));
    await input.press('Enter');
    await waitIdle();
    await page.waitForFunction(([n, q]) => [...document.querySelectorAll('table tr')].some(tr => tr.textContent.includes(n) && tr.querySelector('input[aria-label="Quantity"]')?.value === String(q)), [name, q]);
  };

  console.log('1. Empty builder');
  await page.goto(`${BASE}/builder`);
  await waitIdle();
  assert(await page.getByRole('heading', { name: 'New build' }).isVisible(), 'new build heading');

  console.log('2. CPU');
  await pick('cpu', '9555', 'EPYC 9555');
  assert(/\/builder\/[A-Za-z0-9]+$/.test(page.url()), `URL updated to build id (${page.url()})`);
  await setQty('EPYC 9555', 2);

  console.log('3. Motherboard (picker verdicts)');
  await page.getByRole('button', { name: /^Choose motherboard/i }).click();
  let dlg = page.getByRole('dialog');
  await dlg.locator('tbody tr').first().waitFor();
  const names = await dlg.locator('tbody tr').allInnerTexts();
  assert(!names.some(t => t.includes('H13SSL-N')), 'single-socket H13SSL-N hidden with 2 CPUs (Hide incompatible on)');
  assert(names.some(t => t.includes('MZ73-LM0')), 'dual-socket MZ73-LM0 offered');
  await dlg.getByLabel('Hide incompatible').uncheck();
  await dlg.locator('tr', { hasText: 'H13SSL-N' }).waitFor();
  const h13 = await dlg.locator('tr', { hasText: 'H13SSL-N' }).innerText();
  assert(/No/.test(h13) && /Add anyway/.test(h13), 'H13SSL-N marked incompatible with "Add anyway"');
  await dlg.locator('tr', { hasText: 'H13SSL-N' }).getByRole('button', { name: 'Why?' }).click();
  assert(await dlg.getByText('Too many CPUs').isVisible(), 'issue explanation shown (Too many CPUs)');
  await dlg.locator('tr', { hasText: 'MZ73-LM0' }).getByRole('button', { name: /^Add/ }).click();
  await dlg.waitFor({ state: 'detached' }); await waitIdle();

  console.log('4. Memory: UDIMM rejected, RDIMM accepted');
  await page.getByRole('button', { name: /^Choose memory/i }).click();
  dlg = page.getByRole('dialog');
  await dlg.locator('tbody tr').first().waitFor();
  const memRows = await dlg.locator('tbody tr').allInnerTexts();
  assert(!memRows.some(t => /UDIMM|Unbuffered/i.test(t)), 'UDIMMs hidden as incompatible');
  assert(!memRows.some(t => /DDR4/.test(t)), 'DDR4 modules hidden as incompatible');
  await dlg.getByLabel(/^Search /).fill('KSM64R52');
  await dlg.locator('tr', { hasText: 'DDR5-6400' }).first().getByRole('button', { name: /^Add/ }).click();
  await dlg.waitFor({ state: 'detached' }); await waitIdle();
  await setQty('DDR5-6400', 24);

  console.log('5. GPUs, storage, chassis, coolers, NIC');
  await pick('gpu', 'H100 NVL', 'H100 NVL');
  await setQty('H100 NVL', 2);
  await pick('drive', 'PM9A3 1.92', 'PM9A3 1.92TB M.2');
  await pick('chassis', 'SC747', 'SC747BTQ');
  await pick('cooler', 'Freezer 4U-SP5', 'Freezer 4U-SP5');
  await setQty('Freezer 4U-SP5', 2);
  await pick('network adapter', 'ConnectX-7', 'ConnectX-7');
  await page.screenshot({ path: out('e2e-builder.png'), fullPage: true });

  const report = page.locator('section[aria-labelledby="compat-heading"]');
  const reportText = await report.innerText();
  assert(/0 incompatible/.test(reportText), 'no incompatibilities in the assembled AI node');
  assert(/GPU memory is not pooled/.test(reportText), 'VRAM-not-pooled note present');
  const missing = await page.getByText('Still needed').count();
  assert(missing === 0, 'no missing essential parts (PSUs included with chassis)');

  console.log('6. Low-line input derates PSUs');
  await page.getByLabel('Facility input').selectOption('120');
  await waitIdle();
  await page.getByText('Load exceeds redundant capacity').waitFor();
  assert(true, '120 V shows "Load exceeds redundant capacity"');
  await page.getByLabel('Facility input').selectOption('230');
  await waitIdle();

  console.log('7. AI mode panel');
  await page.getByLabel('AI infrastructure mode').check();
  await waitIdle();
  await page.locator('#ai-heading').waitFor();
  assert(await page.getByText('188 GB total').isVisible(), 'AI panel shows 188 GB total VRAM');
  assert(await page.getByText('94 GB largest single GPU').isVisible(), 'AI panel shows largest single GPU separately');

  console.log('8. Rename + persistence');
  await page.getByRole('button', { name: 'Rename build' }).click();
  await page.getByLabel('Build name').fill('E2E dual EPYC node');
  await page.getByRole('button', { name: 'Save' }).click();
  await waitIdle();
  const buildUrl = page.url();
  await page.reload(); await waitIdle();
  assert(await page.getByRole('heading', { name: 'E2E dual EPYC node' }).isVisible(), 'name persisted after reload');
  assert((await page.locator('table').first().locator('tr', { hasText: 'DDR5-6400' }).getByRole('spinbutton', { name: 'Quantity', exact: true }).inputValue()) === '24', 'quantities persisted');

  console.log('9. Share page from another browser: read-only + clone');
  const id = buildUrl.split('/').pop();
  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const p2 = await ctx2.newPage();
  await p2.goto(`${BASE}/builder/${id}`);
  await p2.waitForURL(`**/builds/${id}`);
  assert(true, 'non-owner redirected from /builder/:id to read-only /builds/:id');
  await p2.getByRole('button', { name: 'Clone to edit' }).waitFor();
  assert(await p2.getByRole('button', { name: 'Edit in builder' }).count() === 0, 'clone button (and no edit button) for non-owner');
  const patch = await p2.evaluate(async (id) => (await fetch(`/api/builds/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'hijack' }) })).status, id);
  assert(patch === 403, `non-owner PATCH rejected (${patch})`);
  await p2.getByRole('button', { name: 'Clone to edit' }).click();
  await p2.waitForURL(/\/builder\/[A-Za-z0-9]+$/);
  assert(!p2.url().endsWith(id), 'clone opened as a new editable build');
  await p2.getByRole('heading', { name: /E2E dual EPYC node \(copy\)/ }).waitFor();
  assert(true, 'clone has copied name');
  const cloneId = p2.url().split('/').pop();
  const delClone = await p2.evaluate(async (id) => (await fetch(`/api/builds/${id}`, { method: 'DELETE' })).status, cloneId);
  assert(delClone === 204, 'clone owner can delete the clone');
  await ctx2.close();

  console.log('10. Add from parts database goes to active build');
  await page.goto(`${BASE}/parts/networking`);
  await page.locator('tr', { hasText: 'X710-DA2' }).getByRole('button', { name: /^Add/ }).click();
  await page.waitForURL(`**/builder/${id}`);
  await page.locator('table').first().locator('tr', { hasText: 'X710-DA2' }).waitFor();
  assert(true, 'parts DB "Add" added to the active build');

  console.log('11. Compare tray');
  await page.goto(`${BASE}/parts/cpus?f.socket=SP5`);
  await page.getByLabel('Compare AMD EPYC 9654', { exact: true }).check();
  await page.getByLabel('Compare AMD EPYC 9555', { exact: true }).check();
  await page.getByRole('link', { name: 'Compare' }).last().click();
  await page.waitForURL(/\/compare\?ids=/);
  await page.getByRole('heading', { name: 'Compare components' }).waitFor();
  await page.locator('tr', { hasText: 'Cores / threads' }).first().waitFor();
  const coresRow = await page.locator('tr', { hasText: 'Cores / threads' }).first().innerText();
  assert(/96 \/ 192/.test(coresRow) && /64 \/ 128/.test(coresRow), 'compare page shows both CPUs side by side');
  await page.screenshot({ path: out('e2e-compare.png'), fullPage: false });

  console.log('12. Delete build');
  await page.goto(buildUrl);
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Delete build' }).click();
  await page.waitForURL('**/builds');
  const gone = await page.evaluate(async (id) => (await fetch(`/api/builds/${id}`)).status, id);
  assert(gone === 404, 'deleted build returns 404');

  console.log('\nconsole/page errors:', errors.length ? errors : 'none');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
