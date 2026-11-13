import { expect, type Locator, type Page } from '@playwright/test';

const labels = { ru: 'Русский', en: 'English', ky: 'Кыргызча', de: 'Deutsch' } as const;

export function localePicker(scope: Page | Locator) {
  return scope.getByTestId('locale-picker').filter({ visible: true });
}

export async function chooseLocale(page: Page, locale: keyof typeof labels, scope: Page | Locator = page) {
  const picker = localePicker(scope);
  await picker.click();
  await scope.getByRole('menuitem', { name: labels[locale], exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await expect(picker).toHaveAttribute('aria-expanded', 'false');
}
