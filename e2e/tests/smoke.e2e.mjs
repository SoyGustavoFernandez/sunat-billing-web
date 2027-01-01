// Runs against the nginx container and, with the same assertions, against `ng serve` with its proxy
import { expect, signIn, test } from '../fixtures.mjs';

test.describe('Humo', () => {
  test('Portal_SignInDashboardAndDocuments_WorkEndToEnd', async ({ page }) => {
    await signIn(page);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('.session__status .badge', { hasText: 'SUNAT BETA' })).toBeVisible();
    const tenants = page.locator('.kpi', { hasText: 'Empresas activas' }).locator('.kpi__value');
    expect(Number(await tenants.innerText())).toBeGreaterThan(0);

    await page
      .getByRole('navigation', { name: 'Principal' })
      .getByRole('link', { name: 'Comprobantes' })
      .click();
    await expect(page.locator('.table-wrap tbody tr').first()).toBeVisible();
    await expect(page.locator('.session__health .badge')).toHaveText('Operativa');
  });
});
