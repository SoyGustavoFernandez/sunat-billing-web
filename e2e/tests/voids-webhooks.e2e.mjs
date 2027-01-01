import { env, expect, seeded, signIn, test } from '../fixtures.mjs';

const voidSeed = seeded.active.void;

async function goTo(page, linkName) {
  await signIn(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: linkName })
    .click();
}

test.describe('Bajas y resúmenes', () => {
  test('Voids_SeededVoid_ListsTheBatchWithItsDocument', async ({ page }) => {
    expect(voidSeed?.batchId, 'The seed did not create the void batch').toBeTruthy();
    await goTo(page, 'Bajas y resúmenes');
    await expect(page.getByRole('heading', { name: 'Bajas y resúmenes', level: 1 })).toBeVisible();

    const row = page.locator('.table-wrap tbody tr').filter({ hasText: seeded.active.legalName });
    await expect(row.first()).toBeVisible();
    await expect(row.first()).toContainText('Comunicación de baja');
    await expect(row.first()).toContainText('RA-');

    await row
      .first()
      .getByRole('button', { name: /Documentos del lote/ })
      .click();
    await expect(page.getByText('Motivo: ERROR EN LA VENTA E2E')).toBeVisible();
  });

  test('Voids_FilterByKind_ReportsEmptyForSummaries', async ({ page }) => {
    await goTo(page, 'Bajas y resúmenes');
    await expect(page.getByRole('heading', { name: 'Bajas y resúmenes', level: 1 })).toBeVisible();

    await page.locator('#voidKind').selectOption('RC');

    await expect(page.getByText('No hay lotes con esos filtros.')).toBeVisible();
  });
});

test.describe('Webhooks', () => {
  test('Endpoints_Seeded_ListsBothDestinations', async ({ page }) => {
    await goTo(page, 'Webhooks');
    await expect(page.getByRole('heading', { name: 'Webhooks', level: 1 })).toBeVisible();

    await expect(page.getByRole('tab', { name: /Endpoints/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const table = page.getByRole('region', { name: 'Endpoints registrados' });
    await expect(table).toContainText(seeded.active.webhook.url);
    await expect(table).toContainText(seeded.rejecting.webhook.url);
    await expect(table).toContainText(seeded.active.legalName);
    // The secret is never part of a read
    await expect(table).not.toContainText(/secret/i);
  });

  test('Deliveries_Seeded_ShowDeliveredAndRetryingOnes', async ({ page }) => {
    await goTo(page, 'Webhooks');
    await page.getByRole('tab', { name: /Entregas/ }).click();
    const table = page.getByRole('region', { name: 'Entregas de webhooks' });
    const rows = table.locator('tbody tr');
    await expect(rows.first()).toBeVisible();

    // The receiver of the first company answers 200 and the one of the second answers 500
    const delivered = rows
      .filter({ hasText: seeded.active.ruc })
      .filter({ hasText: 'document.accepted' })
      .filter({ hasText: 'Entregado' });
    await expect(delivered.first()).toBeVisible();
    await expect(delivered.first()).toContainText(seeded.active.webhook.url);

    const failing = rows.filter({ hasText: seeded.rejecting.ruc }).first();
    await expect(failing).toContainText('HTTP 500');
  });

  test('Deliveries_Payload_ShowsTheExactBodyOfTheEvent', async ({ page }) => {
    await goTo(page, 'Webhooks');
    await page.getByRole('tab', { name: /Entregas/ }).click();
    const rows = page
      .getByRole('region', { name: 'Entregas de webhooks' })
      .locator('tbody tr')
      .filter({ hasText: seeded.active.ruc });

    await rows
      .first()
      .getByRole('button', { name: /Payload del evento/ })
      .click();

    const payload = page.locator('pre.payload');
    await expect(payload).toContainText('"eventType"');
    await expect(payload).toContainText('"documentId"');
  });

  test('Deliveries_FilterByStatus_NarrowsTheList', async ({ page }) => {
    await goTo(page, 'Webhooks');
    await page.getByRole('tab', { name: /Entregas/ }).click();
    await expect(page.locator('.table-wrap tbody tr').first()).toBeVisible();

    await page.locator('#deliveryStatus').selectOption('Delivered');

    await expect(page).toHaveURL(/status=Delivered/);
    const rows = page.locator('.table-wrap tbody tr');
    await expect(rows.first()).toBeVisible();
    // The list is replaced when the filtered answer arrives, so the rows are checked until they settle
    await expect(rows.filter({ hasNotText: 'Entregado' })).toHaveCount(0);
    await expect(rows.first()).toContainText('Entregado');
  });

  test('Receiver_AfterTheSeed_RecordedSignedDeliveriesFromTheApi', async ({ request }) => {
    const response = await request.get(`${env.hookUrl}/received`);
    expect(response.status()).toBe(200);
    const received = await response.json();

    const accepted = received.filter((item) => item.path === '/hooks/sunat');
    expect(accepted.length).toBeGreaterThan(0);
    expect(accepted.every((item) => item.signed)).toBe(true);
    expect(accepted.some((item) => item.eventType === 'document.accepted')).toBe(true);
  });

  test('NewWebhook_HttpUrl_IsRejectedByTheFormBeforeCallingTheApi', async ({ page }) => {
    await goTo(page, 'Webhooks');
    await page.getByRole('button', { name: 'Nuevo webhook' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('URL de destino (https)').fill('http://hook:8090/hooks/sunat');
    await dialog.getByRole('checkbox').first().check();
    let created = false;
    page.on('request', (request) => {
      created ||= request.method() === 'POST' && request.url().includes('/webhooks');
    });

    await dialog.getByRole('button', { name: 'Crear webhook' }).click();

    await expect(dialog.locator('.field__error').first()).not.toBeEmpty();
    expect(created).toBe(false);
  });
});
