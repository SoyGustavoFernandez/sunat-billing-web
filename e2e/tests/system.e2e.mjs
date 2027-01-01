import { expect, signIn, test } from '../fixtures.mjs';

function navLink(page, name) {
  return page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name });
}

test.describe('Sistema y sandbox', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('Health_Page_ShowsBetaHealthyApiAndEnabledSandbox', async ({ page }) => {
    await navLink(page, 'Estado del sistema').click();

    await expect(page.getByRole('heading', { name: 'Estado del sistema', level: 1 })).toBeVisible();
    const health = page.locator('section[aria-labelledby="health-title"]');
    await expect(health.locator('.badge', { hasText: 'Operativa' })).toHaveCount(2);
    const system = page.locator('section[aria-labelledby="system-title"]');
    await expect(system.getByText('BETA', { exact: true })).toBeVisible();
    await expect(system.locator('dd', { hasText: 'Habilitado' })).toBeVisible();
    await expect(page.locator('.session__health .badge')).toHaveText('Operativa');
  });

  test('Sandbox_BetaEnvironment_IsAvailableAndShowsTheIssuerForm', async ({ page }) => {
    await navLink(page, 'Emisor de pruebas').click();

    await expect(page.getByRole('heading', { name: 'Emisor de pruebas', level: 1 })).toBeVisible();
    await expect(page.getByText('El emisor de pruebas está deshabilitado.')).toHaveCount(0);
    await expect(page.getByText('consumen correlativos')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Comprobante' })).toBeVisible();
  });
});
