import { env, expect, signIn, test } from '../fixtures.mjs';

test.describe('Acceso', () => {
  test('Login_WrongPlatformKey_RejectedAndStaysOnLogin', async ({ page, watch }) => {
    // The 401 of the probe against admin/system is the behavior under test
    watch.allowHttp(401, /\/api\/v1\/admin\/system$/);
    await signIn(page, { key: env.wrongPlatformKey });

    await expect(
      page.getByRole('alert').filter({ hasText: 'La clave de plataforma no es válida.' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    // Nothing of a rejected key is kept
    expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).not.toContain(
      env.wrongPlatformKey,
    );
  });

  test('Login_ValidPlatformKey_OpensDashboardOnBeta', async ({ page }) => {
    await signIn(page);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
    await expect(page.locator('.topbar__session .badge', { hasText: 'SUNAT BETA' })).toBeVisible();
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
    expect(page.url()).not.toContain(env.platformKey);
  });

  test('Login_ApiUrlOfAnotherOrigin_WorksThroughCors', async ({ page }) => {
    await signIn(page, { apiBaseUrl: env.apiUrl });

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('.kpi', { hasText: 'Empresas activas' })).toBeVisible();
    await expect(page.locator('.topbar__api')).toContainText(new URL(env.apiUrl).host);
  });

  test('SignOut_FromTheShell_ReturnsToLogin', async ({ page }) => {
    await signIn(page);
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole('button', { name: 'Cerrar sesión' }).click();

    await expect(page).toHaveURL(/\/login/);
    await page.goto('/documents');
    await expect(page).toHaveURL(/\/login/);
  });
});
