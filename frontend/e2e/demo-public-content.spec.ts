import { expect, test } from '@playwright/test';

for (const [path, title] of [
  ['/about', 'Знакомство с нашим Институтом'],
  ['/alumni/events', 'Мероприятия'],
  ['/students/senate', 'Студенческий сенат'],
] as const) {
  test(`${path} displays public content without broken images`, async ({ page }) => {
    const failedImages: string[] = [];
    page.on('response', response => {
      if (response.request().resourceType() === 'image' && response.status() >= 400) {
        failedImages.push(`${response.status()} ${response.url()}`);
      }
    });

    await page.goto(path);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1, name: title })).toBeVisible();

    if (path === '/about') {
      await expect(main.getByRole('img', { name: 'Студент INAI в VR очках' })).toBeVisible();
      await expect(main.getByRole('img', { name: 'Студенты на стенде' })).toBeVisible();
    }

    if (path === '/students/senate') {
      await expect(main.getByRole('heading', { name: 'Наша команда' })).toBeVisible();
      await expect(main.getByRole('heading', { name: 'Соловьёва Яна Дмитриевна' })).toBeVisible();
      await expect(main.locator('img[src="/images/team-1.svg"]')).toBeVisible();
    }

    // Lazy-loaded images below the fold must be checked too.
    await main.locator('img').evaluateAll(images => Promise.all(images.map(async element => {
      const image = element as HTMLImageElement;
      image.loading = 'eager';
      await image.decode();
    })));
    expect(failedImages).toEqual([]);
  });
}

test('public catalog does not advertise unconfirmed tuition for either degree', async ({ page }) => {
  await page.goto('/applicants/programs');
  const main = page.getByRole('main');

  for (const [tab, heading] of [
    ['Бакалавриат', 'Общие сведения о бакалавриате'],
    ['Магистратура', 'Общие сведения о магистратуре'],
  ] as const) {
    await main.getByRole('button', { name: tab, exact: true }).click();
    await expect(main.getByRole('heading', { name: heading })).toBeVisible();
    await expect(main.getByText('Плата за обучение', { exact: true })).toHaveCount(0);
    await expect(main.getByText(/100\s*000\s*сом/i)).toHaveCount(0);
    await expect(main.getByRole('link', { name: 'Контакты института' })).toHaveAttribute('href', '/contacts');
  }
});
