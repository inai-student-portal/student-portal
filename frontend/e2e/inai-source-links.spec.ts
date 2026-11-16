import { expect, test } from '@playwright/test';

const official = 'https://inai.kg';

test('catalog and admission tabs link to the same official tariff PDF', async ({ page }) => {
  await page.goto('/applicants/programs');
  const tariff = page.getByRole('link', { name: 'Прейскурант INAI на 2026/27 (PDF)', exact: true });
  await expect(tariff).toHaveAttribute('href', /^https:\/\/inai\.kg\/uploads\/filemanager\/.+\.pdf$/);
  const pdf = await tariff.getAttribute('href');
  expect(decodeURI(pdf!)).toContain('Прейскурант 2026г.-2027г.');
  await page.goto('/applicants/rules');
  for (const degree of ['Бакалавриат', 'Магистратура']) {
    await page.getByRole('button', { name: degree, exact: true }).click();
    await page.getByRole('button', { name: 'Стоимость обучения', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Открыть на сайте INAI', exact: true })).toHaveAttribute('href', pdf!);
  }
});

test('institutional documents expose original links instead of inert text', async ({ page }) => {
  await page.goto('/about/documents');
  await page.getByRole('button', { name: 'НПА КГИПИ', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Лицензия', exact: true }))
    .toHaveAttribute('href', official + '/uploads/filemanager/file%20(3).pdf');
  await expect(page.getByRole('link', { name: 'Сертификат ASIIN', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Все нормативные документы на сайте INAI', exact: true }))
    .toHaveAttribute('href', official + '/application/normative_documents');
});
