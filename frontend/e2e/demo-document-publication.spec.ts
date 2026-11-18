import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const fixture = path.join(__dirname, 'fixtures', 'demo-workshop-brief.pdf');
const title = 'ДЕМО — План воркшопа (E2E)';
const documentsPage = '/students/documents';
const documentsAPI = '/api/admin/documents';

function responseFor(page: Page, pathname: string, method = 'GET') {
  return page.waitForResponse(r =>
    new URL(r.url()).pathname === pathname && r.request().method() === method);
}

test('demo PDF is downloadable by a guest only while published', async ({ page, browser, baseURL }) => {
  const visitor = await browser.newContext({ baseURL, acceptDownloads: true });
  try {
    const guest = await visitor.newPage();
    const heading = guest.getByRole('heading', { name: title, exact: true });
    const refreshDocuments = async () => {
      const listed = responseFor(guest, documentsAPI + '/public');
      await guest.goto(documentsPage);
      expect((await listed).status()).toBe(200);
    };

    await page.goto('/admin/login');
    await page.getByPlaceholder('E-mail').fill('admin.e2e@example.org');
    await page.getByPlaceholder('Пароль').fill('admin-e2e-2026-password');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard/);

    await page.goto('/admin/documents/create');
    await page.getByLabel('Название документа').fill(title);
    await page.getByLabel('Описание').fill('Вымышленный PDF для сценария демо.');
    const upload = responseFor(page, '/api/admin/upload/documents', 'POST');
    await page.locator('input[type="file"]').setInputFiles(fixture);
    expect((await upload).status()).toBe(200);
    await expect(page.getByText(/Файл загружен: demo-workshop-brief\.pdf/)).toBeVisible();
    const saved = responseFor(page, documentsAPI, 'POST');
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
    const createdResponse = await saved;
    expect(createdResponse.status()).toBe(201);
    const created = await createdResponse.json() as {
      id: number; file_path: string; is_published: boolean;
    };
    expect(created.is_published).toBe(false);
    expect(created.file_path).toMatch(/^\/uploads\/documents\/[A-Za-z0-9_.-]+\.pdf$/);

    await refreshDocuments();
    await expect(guest.getByText('Документы не найдены', { exact: true }).or(
      guest.getByRole('link', { name: 'Скачать', exact: true }).first()
    )).toBeVisible();
    await expect(heading).toHaveCount(0);
    expect((await guest.request.get(created.file_path)).status()).toBe(404);

    await page.goto('/admin/documents/' + created.id + '/edit');
    await expect(page.getByLabel('Название документа')).toHaveValue(title);
    await page.getByText('Опубликовать документ', { exact: true }).click();
    const updated = responseFor(page, documentsAPI + '/' + created.id, 'PUT');
    await page.getByRole('button', { name: 'Сохранить изменения', exact: true }).click();
    const published = await updated;
    expect(published.status()).toBe(200);
    expect((await published.json()).is_published).toBe(true);

    await refreshDocuments();
    await expect(heading).toBeVisible();
    const link = guest.getByRole('link', { name: 'Скачать', exact: true }).and(
      guest.locator('a[href="/api/admin/documents/public/' + created.id + '/file"]')
    );
    await expect(link).toBeVisible();
    const download = await guest.request.get('/api/admin/documents/public/' + created.id + '/file');
    expect(download.status()).toBe(200);
    expect(download.headers()['content-type']).toContain('application/pdf');
    expect(download.headers()['content-disposition']).toContain('attachment');
    expect(await download.body()).toEqual(await readFile(fixture));

    await page.goto('/admin/documents');
    const row = page.getByRole('row').filter({ hasText: title });
    await expect(row).toBeVisible();
    page.once('dialog', dialog => dialog.accept());
    const archived = responseFor(page, documentsAPI + '/' + created.id, 'DELETE');
    await row.getByTitle('В архив').click();
    expect((await archived).status()).toBe(204);
    await expect(row).toContainText('Неактивно');

    await refreshDocuments();
    await expect(guest.getByText('Документы не найдены', { exact: true }).or(
      guest.getByRole('link', { name: 'Скачать', exact: true }).first()
    )).toBeVisible();
    await expect(heading).toHaveCount(0);
    await expect(link).toHaveCount(0);
    expect((await guest.request.get(created.file_path)).status()).toBe(404);
    expect((await guest.request.get('/api/admin/documents/public/' + created.id + '/file')).status()).toBe(404);
  } finally {
    await visitor.close();
  }
});
