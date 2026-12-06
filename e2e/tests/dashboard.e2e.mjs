import { env, documentOf, expect, seeded, signIn, test } from '../fixtures.mjs';

async function overviewOf(request) {
  const response = await request.get(`${env.apiUrl}/api/v1/admin/overview`, {
    headers: { 'X-Platform-Key': env.platformKey },
  });
  expect(response.status()).toBe(200);
  return response.json();
}

function kpiValue(page, label) {
  return page.locator('.kpi', { hasText: label }).locator('.kpi__value');
}

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  });

  test('Kpis_SeededEnvironment_ShowRealCountsFromTheApi', async ({ page, request }) => {
    const overview = await overviewOf(request);
    expect(overview.activeTenants).toBeGreaterThan(0);
    expect(overview.issued.total).toBeGreaterThan(0);

    await expect(kpiValue(page, 'Empresas activas')).toHaveText(String(overview.activeTenants));
    await expect(kpiValue(page, 'Emitidos hoy')).toHaveText(String(overview.issued.today));
    await expect(kpiValue(page, 'Emitidos en el mes')).toHaveText(String(overview.issued.month));
    await expect(kpiValue(page, 'En error')).toHaveText(String(overview.byStatus.error));
    expect(Number(await kpiValue(page, 'Emitidos hoy').innerText())).toBeGreaterThan(0);
    expect(Number(await kpiValue(page, 'Empresas activas').innerText())).toBeGreaterThan(0);
  });

  test('RecentDocuments_Seeded_ListsTheIssuedDocuments', async ({ page }) => {
    const invoice = documentOf(seeded.active, 'e2e-alfa-factura-1');
    const row = page
      .locator('section[aria-labelledby="recent-title"]')
      .getByRole('row')
      .filter({ hasText: seeded.active.legalName })
      .filter({ hasText: invoice.fullNumber });

    await expect(row.first()).toBeVisible();
    await expect(row.first().getByRole('link', { name: invoice.fullNumber })).toBeVisible();
  });

  test('ErrorPanel_SeededEnvironmentWithoutErrors_ShowsTheEmptyMessage', async ({
    page,
    request,
  }) => {
    // SUNAT Beta accepts any credential, so the seed leaves a rejected document but none in Error
    const overview = await overviewOf(request);
    expect(overview.byStatus.error).toBe(0);
    expect(overview.byStatus.rejected).toBeGreaterThan(0);

    const card = page.getByRole('region', { name: 'Comprobantes en error' });
    await expect(card.getByText('No hay comprobantes en error.')).toBeVisible();
    await expect(card.getByRole('button', { name: /^Reintentar / })).toHaveCount(0);
  });

  test('AcceptanceKpi_WithARejectedDocument_ReportsItAndTheRate', async ({ page, request }) => {
    const overview = await overviewOf(request);
    expect(overview.byStatus.rejected).toBeGreaterThan(0);
    const kpi = page.locator('.kpi', { hasText: 'Aceptación SUNAT' });

    await expect(kpi.locator('.kpi__detail')).toHaveText(
      `${String(overview.byStatus.rejected)} rechazados`,
    );
    await expect(kpi.locator('.kpi__value')).toHaveText(
      `${(overview.acceptanceRate * 100).toFixed(1)} %`,
    );
  });

  test('Kpi_ErrorLink_OpensTheDocumentsFilteredByError', async ({ page }) => {
    await page.locator('.kpi', { hasText: 'En error' }).getByRole('link').click();

    await expect(page).toHaveURL(/\/documents\?.*status=Error/);
    await expect(page.getByRole('heading', { name: 'Comprobantes', level: 1 })).toBeVisible();
  });
});
