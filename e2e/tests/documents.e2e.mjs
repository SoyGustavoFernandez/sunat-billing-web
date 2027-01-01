import { SUNAT_REJECTION_CODE, env, expect, seeded, signIn, test } from '../fixtures.mjs';

const allDocuments = [...seeded.active.documents, ...seeded.rejecting.documents];
const rows = (page) => page.locator('.table-wrap tbody tr');

async function openFilters(page, name = 'Más filtros') {
  await page.getByRole('button', { name }).click();
}

async function search(page, text) {
  await page.locator('#search').fill(text);
  await page.getByRole('button', { name: 'Buscar' }).click();
}

async function filter(page) {
  await page.getByRole('button', { name: 'Filtrar' }).click();
}

test.describe('Explorador de comprobantes', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await expect(page).toHaveURL(/\/dashboard$/);
    await page
      .getByRole('navigation', { name: 'Principal' })
      .getByRole('link', { name: 'Comprobantes' })
      .click();
    await expect(page.getByRole('heading', { name: 'Comprobantes', level: 1 })).toBeVisible();
    await expect(rows(page).first()).toBeVisible();
  });

  test('List_NoFilters_ShowsEverySeededDocument', async ({ page }) => {
    await expect(page.locator('.pager')).toContainText(`${String(allDocuments.length)}`);
    await expect(rows(page)).toHaveCount(allDocuments.length);
  });

  test('Filter_ByType_ShowsOnlyThatType', async ({ page }) => {
    await openFilters(page);
    await page.locator('#documentType').selectOption('03');
    await filter(page);

    await expect(page).toHaveURL(/documentType=03/);
    const boletas = allDocuments.filter((item) => item.type === '03');
    await expect(rows(page)).toHaveCount(boletas.length);
    for (const row of await rows(page).all()) {
      await expect(row).toContainText('Boleta');
    }
  });

  test('Filter_ByCompany_ShowsOnlyItsDocuments', async ({ page }) => {
    await page
      .getByLabel('Empresa')
      .selectOption({ label: `${seeded.rejecting.legalName} · ${seeded.rejecting.ruc}` });

    await expect(page).toHaveURL(new RegExp(`tenantId=${seeded.rejecting.id}`));
    await expect(rows(page)).toHaveCount(seeded.rejecting.documents.length);
    for (const row of await rows(page).all()) {
      await expect(row).toContainText(seeded.rejecting.legalName);
    }
  });

  test('Filter_ByRejectedStatus_ShowsTheRejectedInvoiceWithItsSunatCode', async ({ page }) => {
    await page.getByRole('button', { name: 'Rechazados' }).click();

    await expect(page).toHaveURL(/status=Rejected/);
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('Rechazado');
    await expect(rows(page).first()).toContainText(SUNAT_REJECTION_CODE);
  });

  test('Filter_BySeriesAndNumber_FindsTheBoleta', async ({ page }) => {
    await openFilters(page);
    await page.locator('#series').fill('b001');
    await page.locator('#number').fill('1');
    await filter(page);

    await expect(page).toHaveURL(/series=B001/);
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('B001-1');
  });

  test('Filter_ByDateRangeOfToday_ShowsEverySeededDocument', async ({ page }) => {
    await openFilters(page, 'Fechas');
    await page.locator('#fromDate').fill(env.manifest.today);
    await page.locator('#toDate').fill(env.manifest.today);
    await filter(page);

    await expect(page).toHaveURL(new RegExp(`fromDate=${env.manifest.today}`));
    await expect(rows(page)).toHaveCount(allDocuments.length);
  });

  test('Search_ByExternalId_FindsOneAndClearRestoresTheList', async ({ page }) => {
    await search(page, 'e2e-alfa-factura-2');
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText(seeded.active.legalName);

    await page.getByRole('button', { name: 'Limpiar' }).click();
    await expect(rows(page)).toHaveCount(allDocuments.length);
  });

  test('Search_UnknownText_ShowsTheEmptyState', async ({ page }) => {
    await search(page, 'no-existe-e2e-zzz');

    await expect(page.getByText('No encontré comprobantes con esos filtros.')).toBeVisible();
  });

  test('Pager_PageSizeOfFifty_KeepsTheTotalOnOnePage', async ({ page }) => {
    await page.locator('.pager select').selectOption('50');
    await expect(page).toHaveURL(/pageSize=50/);
    await expect(page.locator('.pager')).toContainText('Página 1 de 1');
  });

  test('Open_FromTheList_ShowsTheDocumentDetail', async ({ page }) => {
    await openFilters(page);
    await page.locator('#series').fill('b001');
    await filter(page);
    await rows(page).first().getByRole('link', { name: 'B001-1' }).click();

    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { level: 1, name: /Boleta B001-1/ })).toBeVisible();
  });
});
