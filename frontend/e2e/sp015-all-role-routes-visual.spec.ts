import { expect, test, type Page } from '@playwright/test';

const adminRoutes = [
  '/admin/dashboard',
  '/admin/teachers',
  '/admin/teachers/create',
  '/admin/programs',
  '/admin/programs/create',
  '/admin/documents',
  '/admin/documents/create',
  '/admin/partners',
  '/admin/partners/create',
  '/admin/pages',
  '/admin/pages/create',
  '/admin/news',
  '/admin/news/create',
  '/admin/events',
  '/admin/events/create',
  '/admin/users',
  '/admin/users/create',
  '/admin/clubs',
  '/admin/applications',
  '/admin/resumes',
  '/admin/security',
  '/admin/settings',
] as const;

const studentRoutes = [
  '/students/profile',
  '/students/clubs',
  '/students/daad',
  '/students/documents',
  '/students/schedule',
  '/students/exams',
  '/students/projects',
  '/students/rating',
  '/students/senate',
  '/students/incubator',
  '/students/seniors',
] as const;

async function login(page: Page, identity: 'admin' | 'student') {
  await page.goto(identity === 'admin' ? '/admin/login' : '/login');
  await page.getByPlaceholder('E-mail').fill(
    identity === 'admin' ? 'admin.e2e@example.org' : 'student.e2e@example.org',
  );
  await page.getByPlaceholder('Пароль').fill(
    identity === 'admin' ? 'admin-e2e-2026-password' : 'student-e2e-2026-password',
  );
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page).toHaveURL(
    identity === 'admin' ? /\/admin\/dashboard/ : /\/students\/profile/,
  );
}

function slug(route: string): string {
  return route.replace(/^\//, '').replace(/\//g, '-');
}

async function checkRoute(page: Page, route: string, screenshot: boolean) {
  const result = await page.goto(route, { waitUntil: 'domcontentloaded' });
  expect(result?.status(), route).toBe(200);
  await expect(page).toHaveURL(new RegExp(route.replace(/\//g, '\\/') + '$'));
  const main = page.locator('main');
  await expect(main).toBeVisible();
  await expect(page.locator('body')).not.toContainText('[object Object]');
  await expect(page.locator('body')).not.toContainText('Application error: a client-side exception');
  // Global overflow indicates broken layout. Report actual culprit elements
  // so subsequent failures give actionable CSS evidence, not only pixel counts.
  try {
    await expect.poll(async () => page.evaluate(() =>
      Math.round(document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ), { message: `Document overflow on ${route}` }).toBeLessThanOrEqual(1);
  } catch (error) {
    const culprits = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      return Array.from(document.querySelectorAll<HTMLElement>('body *'))
        .filter(node => {
          const rect = node.getBoundingClientRect();
          const style = window.getComputedStyle(node);
          return style.display !== 'none' && style.visibility !== 'hidden'
            && rect.width > 0 && rect.right > width + 2
            && style.position !== 'fixed';
        })
        .slice(0, 10)
        .map(node => {
          const rect = node.getBoundingClientRect();
          return { tag: node.tagName, className: String(node.className).slice(0, 140),
            width: Math.round(rect.width), right: Math.round(rect.right) };
        });
    });
    throw new Error(`Overflow on ${route}: ${JSON.stringify(culprits)}; ${String(error)}`);
  }
  if (screenshot) {
    await test.info().attach(`screen-${slug(route)}`, {
      body: await page.screenshot({ fullPage: true, animations: 'disabled' }),
      contentType: 'image/png',
    });
  }
}

test('admin: every primary management screen opens and renders', async ({ page }) => {
  test.setTimeout(420_000); // cold compilation of many routes in Next dev
  await login(page, 'admin');
  for (const route of adminRoutes) {
    await test.step(route, async () => checkRoute(page, route, false));
  }
});

test('student: every available student screen opens and renders', async ({ page }) => {
  test.setTimeout(300_000);
  await login(page, 'student');
  for (const route of studentRoutes) {
    await test.step(route, async () => checkRoute(page, route, false));
  }
});

for (const width of [320, 390, 768, 1440]) {
  test(`admin visual review at ${width}px (dashboard, users, news, settings)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await login(page, 'admin');
    for (const route of ['/admin/dashboard', '/admin/users', '/admin/news', '/admin/settings']) {
      await test.step(route, async () => checkRoute(page, route, true));
    }
  });

  test(`student visual review at ${width}px (profile, clubs)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await login(page, 'student');
    for (const route of ['/students/profile', '/students/clubs']) {
      await test.step(route, async () => checkRoute(page, route, true));
    }
  });
}
