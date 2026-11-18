import { expect, test } from '@playwright/test';

const official = 'https://inai.kg';
const bachelor = official + '/application/bachelor_for_graduates';
const master = official + '/application/master_for_graduates';

test('catalog and both admissions sections point to the official tuition page instead of the withdrawn PDF', async ({ page }) => {
  await page.goto('/applicants/programs');
  await expect(page.getByRole('link', { name: 'Стоимость обучения на сайте INAI', exact: true }))
    .toHaveAttribute('href', bachelor + '#p10');
  for (const degree of ['bachelor', 'master']) {
    await page.goto('/applicants/rules' + (degree === 'master' ? '?degree=master' : ''));
    await page.getByRole('button', { name: 'Стоимость обучения', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Открыть на сайте INAI', exact: true }))
      .toHaveAttribute('href', bachelor + '#p10');
    await expect(page.locator('a[href$=".pdf"]')).toHaveCount(0);
  }
});

test('public admissions distinguishes the new bachelor intake and the master application instructions', async ({ page }) => {
  await page.goto('/applicants/rules');
  await expect(page.getByText(/подачи заявок на бакалавриат на 2027\/28/)).toBeVisible();
  await page.getByRole('button', { name: 'Портал заявок', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Портал подачи заявок' }))
    .toHaveAttribute('href', 'https://2020.edu.gov.kg/vuz');
  await page.getByRole('button', { name: 'Для иностранных граждан', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Портал для иностранных абитуриентов' }))
    .toHaveAttribute('href', 'https://edugate.edu.gov.kg/');
  await page.getByRole('link', { name: 'Магистратура', exact: true }).click();
  await expect(page).toHaveURL(/\?degree=master$/);
  await expect(page.getByRole('link', { name: 'Открыть на сайте INAI', exact: true }))
    .toHaveAttribute('href', master);
  await expect(page.getByRole('button', { name: 'Портал заявок', exact: true })).toHaveCount(0);
});

test('published programme without its own curriculum links to the official module catalogue', async ({ page }) => {
  await page.route('**/api/admin/programs/public/software-engineering', route => route.fulfill({
    status: 200,
    json: { id: 1, slug: 'software-engineering', title: 'Программные технологии', category: 'bachelor', curriculum: [] },
  }));
  await page.goto('/applicants/programs/software-engineering');
  await expect(page.getByText('Учебный план пока не размещён на портале.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Официальный каталог дисциплин этой программы' }))
    .toHaveAttribute('href', official + '/module/software-technologies');
});

test('DAAD does not present stale amounts or confuse entry scholarships with mobility', async ({ page }) => {
  await page.goto('/applicants/daad');
  const officialLink = page.getByRole('main').getByRole('link', { name: 'Открыть на сайте INAI' });
  await expect(officialLink).toHaveAttribute('href', bachelor + '#p6');
  await page.getByRole('button', { name: 'Магистратура', exact: true }).click();
  await expect(officialLink).toHaveAttribute('href', master + '#p3');
  await expect(page.getByRole('main').getByText(/2025.2026|850 евро/)).toHaveCount(0);
  await page.goto('/students/daad');
  await expect(officialLink).toHaveAttribute('href', official + '/page/daad-grants-for-zwickau');
  await expect(page.getByRole('main').getByText(/861\s*€/)).toHaveCount(0);
});

test('institutional documents preserve official links and open the filtered portal document library', async ({ page }) => {
  await page.goto('/about/documents');
  await page.getByRole('button', { name: 'НПА КГИПИ', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Лицензия', exact: true }))
    .toHaveAttribute('href', official + '/uploads/filemanager/file%20(3).pdf');
  await expect(page.getByRole('link', { name: 'Сертификат ASIIN', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Все нормативные документы на сайте INAI', exact: true }))
    .toHaveAttribute('href', official + '/application/normative_documents');
  const request = page.waitForRequest(req => {
    const url = new URL(req.url());
    return url.pathname === '/api/admin/documents/public' && url.searchParams.get('category') === 'regulations';
  });
  await page.getByRole('link', { name: 'Положения в библиотеке портала' }).click();
  await request;
  await expect(page).toHaveURL(/\/students\/documents\?category=regulations$/);
  await expect(page.getByRole('button', { name: 'Положения', exact: true })).toBeVisible();
});

test('official student resources and Erasmus details have a destination', async ({ page }) => {
  for (const [route, destination] of [
    ['/students/schedule', '/page/grafik-sessii'],
    ['/students/exams', '/page/grafik-sessii-1'],
    ['/students/projects', '/page/grafik-zashchity-kursovyh-rabot'],
  ]) {
    await page.goto(route);
    await expect(page.getByRole('link', { name: 'Открыть на сайте INAI', exact: true }))
      .toHaveAttribute('href', official + destination);
  }
  await page.goto('/about/international');
  await page.getByRole('button', { name: 'Партнеры ВУЗы' }).click();
  await expect(page.getByRole('link', { name: 'Партнёрские организации' })).toHaveAttribute('href', '/about/partners');
  await page.getByRole('button', { name: 'Проект Erasmus+' }).click();
  await expect(page.getByText(/DIGITECH/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Открыть на сайте INAI' }).last())
    .toHaveAttribute('href', official + '/application/internationalization#p4');
});
