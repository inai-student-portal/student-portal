/**
 * Minimal Browser E2E Audit
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const STUDENT = { email: 'test@inai.kg', password: 'password123' };
const ADMIN = { email: 'admin@inai.kg', password: 'AdminPass12345!' };

const VIEWPORTS = [{ name: 'desktop', width: 1440, height: 900 }];
const EXECUTABLE_PATHS = {
  chromium: '/usr/bin/chromium',
};

function createCollector() {
  return { consoleErrors: [], pageErrors: [], networkErrors: [], warnings: [] };
}

function attachListeners(page, collector) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!/favicon|Failed to load resource: net::ERR_/.test(text)) collector.consoleErrors.push(text);
    }
  });
  page.on('pageerror', (err) => collector.pageErrors.push(String(err)));
  page.on('response', (res) => {
    if (res.status() >= 500) collector.networkErrors.push(`${res.url()} -> HTTP ${res.status()}`);
  });
  page.on('requestfailed', (req) => {
    const failure = req.failure();
    if (failure && !/ERR_ABORTED/.test(failure.errorText)) collector.networkErrors.push(`${req.url()} -> ${failure.errorText}`);
  });
}

async function checkPage(page, route, collector) {
  try {
    const res = await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 30000 });
    if (res && res.status() >= 500) collector.networkErrors.push(`${route} -> HTTP ${res.status()}`);
  } catch (e) {
    collector.networkErrors.push(`${route} -> navigation error: ${e.message}`);
    return;
  }

  const imgCount = await page.locator('img').count();
  // Scroll to trigger lazy loading of below-the-fold images
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForLoadState('networkidle');
  for (let i = 0; i < imgCount; i++) {
    const img = page.locator('img').nth(i);
    const ok = await img.evaluate((el) => el.complete && el.naturalWidth > 0).catch(() => true);
    if (!ok) {
      const src = await img.getAttribute('src').catch(() => 'unknown');
      collector.warnings.push(`Broken image on ${route}: ${src}`);
    }
  }

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) collector.warnings.push(`Horizontal overflow on ${route}`);
}

async function login(page, creds, audience = 'student') {
  const loginRoute = audience === 'staff' ? '/admin/login' : '/login';
  await page.goto(BASE + loginRoute, { waitUntil: 'networkidle' });
  await page.fill('input[placeholder="E-mail"]', creds.email);
  await page.fill('input[placeholder="Пароль"]', creds.password);
  await page.getByText('Войти').click();
  await page.waitForTimeout(2500);
}

async function testGuest(page, collector) {
  for (const route of ['/']) {
    await checkPage(page, route, collector);
  }
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const navBtns = page.locator('nav button, header button');
  const navCount = await navBtns.count();
  for (let i = 0; i < Math.min(navCount, 8); i++) {
    try {
      await navBtns.nth(i).click({ timeout: 1000 });
      await page.waitForTimeout(200);
    } catch { /* ignore */ }
  }
}

async function testStudent(page, collector) {
  await login(page, STUDENT);
  const afterLogin = page.url();
  for (const route of ['/students/profile', '/students/clubs']) {
    await checkPage(page, route, collector);
  }
  try {
    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' }).catch(() => null);
  } catch (e) {
    collector.pageErrors.push(`student admin goto: ${e.message}`);
  }
  const finalUrl = page.url();
  const studentEscalated = finalUrl.includes('/admin');
  if (studentEscalated) {
    collector.pageErrors.push(`Student reached admin panel: ${finalUrl}`);
  }
  collector.studentSummary = { afterLogin, adminUrlAfterStudent: finalUrl };
}

async function testAdmin(page, collector) {
  await login(page, ADMIN, 'staff');
  const adminRoutes = ['/admin/dashboard', '/admin/news', '/admin/events', '/admin/users', '/admin/pages', '/admin/partners'];
  for (const route of adminRoutes) {
    try {
      await checkPage(page, route, collector);
    } catch (e) {
      collector.networkErrors.push(`${route} -> navigation error: ${e.message}`);
    }
  }

  // Real CRUD: create a news item via the CMS API, verify it renders, then clean up
  try {
    // 1. Create news via API with authenticated session
    const createRes = await page.evaluate(async () => {
      const body = JSON.stringify({ title: 'E2E Audit News', content: 'Created by E2E audit test', summary: 'E2E test', published: false, author: 'admin@inai.kg' });
      const resp = await fetch('http://localhost:8000/api/admin/news', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body
      });
      return { status: resp.status, ok: resp.ok };
    });
    collector.adminSummary = { newsCreateStatus: createRes.status };
    if (!createRes.ok) collector.warnings.push(`News create failed: ${createRes.status}`);

    // 2. Read news list and verify our item appears
    const listRes = await page.evaluate(async () => {
      const resp = await fetch('http://localhost:8000/api/admin/news', { credentials: 'include' });
      if (!resp.ok) return { error: 'list failed' };
      return await resp.json();
    });
    if (listRes.error) collector.warnings.push(`News list read failed: ${listRes.error}`);
    else if (listRes && listRes.length && listRes.some(n => n.title === 'E2E Audit News')) {
      // Found — CRUD OK
    } else {
      collector.warnings.push(`News item not found in list after creation`);
    }

    // 3. Delete the created news item
    try {
      const items = await page.evaluate(async () => {
        const resp = await fetch('http://localhost:8000/api/admin/news', { credentials: 'include' });
        if (!resp.ok) return { error: 'no list' };
        return await resp.json();
      });
      if (items && !items.error) {
        const e2eItem = items.find(n => n.title === 'E2E Audit News');
        if (e2eItem) {
          await page.evaluate(async (id) => {
            await fetch(`http://localhost:8000/api/admin/news/${id}`, { method: 'DELETE', credentials: 'include' });
          }, e2eItem.id);
        }
      }
    } catch (e) {
      collector.warnings.push(`News cleanup failed: ${e.message}`);
    }
  } catch (e) {
    collector.warnings.push(`News CRUD flow error: ${e.message}`);
  }
}

async function runOne(engineName, viewport) {
  const collector = createCollector();
  const execPath = EXECUTABLE_PATHS[engineName];
  if (!execPath) {
    return {
      engine: engineName, viewport: viewport.name, fatal: `no executable path`,
      consoleErrors: [], pageErrors: [], networkErrors: [], warnings: [],
    };
  }

  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: execPath,
      args: [
        '--disable-gpu',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--hide-scrollbars',
        '--mute-audio',
      ],
    });
  } catch (e) {
    return {
      engine: engineName, viewport: viewport.name, fatal: `launch failed: ${e.message}`,
      consoleErrors: [], pageErrors: [], networkErrors: [], warnings: [],
    };
  }

  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
  const page = await context.newPage();
  attachListeners(page, collector);

  try { await testGuest(page, collector); } catch (e) { collector.pageErrors.push(`guest: ${e.message}`); }
  try { await testStudent(page, collector); } catch (e) { collector.pageErrors.push(`student: ${e.message}`); }
  try { await page.context().clearCookies(); } catch { /* ignore */ }
  try { await testAdmin(page, collector); } catch (e) { collector.pageErrors.push(`admin: ${e.message}`); }

  await context.close();
  await browser.close();

  return {
    engine: engineName,
    viewport: viewport.name,
    fatal: null,
    consoleErrors: collector.consoleErrors, pageErrors: collector.pageErrors,
    networkErrors: collector.networkErrors, warnings: collector.warnings,
    studentSummary: collector.studentSummary || null,
  };
}

async function main() {
  const requested = process.argv[2];
  const engines = requested ? [requested] : Object.keys(EXECUTABLE_PATHS);
  const REPORT = [];
  const jobs = [];
  for (const engineName of engines) {
    for (const vp of VIEWPORTS) jobs.push(runOne(engineName, vp));
  }
  const results = await Promise.all(jobs);
  for (const r of results) {
    REPORT.push(r);
    const status = r.fatal ? 'FATAL' : 'OK';
    console.log(`\n[${r.engine.toUpperCase()} / ${r.viewport}] ${status}`);
    if (r.fatal) console.log('  FATAL:', r.fatal);
    console.log(`  console errors : ${r.consoleErrors.length}`);
    console.log(`  page errors    : ${r.pageErrors.length}`);
    console.log(`  network errors : ${r.networkErrors.length}`);
    console.log(`  warnings       : ${r.warnings.length}`);
    r.consoleErrors.slice(0, 5).forEach((e) => console.log('    console:', e));
    r.pageErrors.slice(0, 5).forEach((e) => console.log('    page   :', e));
    r.networkErrors.slice(0, 5).forEach((e) => console.log('    net    :', e));
    r.warnings.slice(0, 8).forEach((e) => console.log('    warn   :', e));
    if (r.studentSummary) console.log('  student:', JSON.stringify(r.studentSummary));
  }
  const totals = {
    console: REPORT.reduce((a, r) => a + r.consoleErrors.length, 0),
    page: REPORT.reduce((a, r) => a + r.pageErrors.length, 0),
    network: REPORT.reduce((a, r) => a + r.networkErrors.length, 0),
    warnings: REPORT.reduce((a, r) => a + r.warnings.length, 0),
    fatal: REPORT.filter((r) => r.fatal).length,
  };
  console.log('\n================ SUMMARY ================');
  console.log(`Runs        : ${REPORT.length}`);
  console.log(`Fatal       : ${totals.fatal}`);
  console.log(`Console err : ${totals.console}`);
  console.log(`Page errors : ${totals.page}`);
  console.log(`Network err : ${totals.network}`);
  console.log(`Warnings    : ${totals.warnings}`);
  const hardFailures = totals.console + totals.page + totals.network + totals.fatal;
  process.exit(hardFailures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(2);
});