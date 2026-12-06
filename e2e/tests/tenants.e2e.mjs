import { env, expect, seeded, signIn, test } from '../fixtures.mjs';

const uiCompany = env.manifest.uiCompany;
const legalName = 'E2E EMPRESA REGISTRADA POR UI S.A.C.';

// The tests of this file share the company that the form creates
test.describe.configure({ mode: 'serial' });
test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

let createdKey = '';

async function tenantsPage(page) {
  await signIn(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: 'Empresas' })
    .click();
  await expect(page.getByRole('heading', { name: 'Empresas', level: 1 })).toBeVisible();
}

async function keyStatus(request, key) {
  const response = await request.get(`${env.apiUrl}/api/v1/tenants/me/certificate`, {
    headers: { 'X-Api-Key': key },
  });
  return response.status();
}

async function fillCompanyForm(page) {
  await page.getByLabel('RUC', { exact: true }).fill(uiCompany.ruc);
  await page.getByLabel('Razón social').fill(legalName);
  await page.getByLabel('Nombre comercial (opcional)').fill('E2E UI');
  await page.getByLabel('Ubigeo').fill('150101');
  await page.getByLabel('Departamento').fill('LIMA');
  await page.getByLabel('Provincia').fill('LIMA');
  await page.getByLabel('Distrito').fill('LIMA');
  await page.getByLabel('Dirección', { exact: true }).fill('AV. REGISTRO UI 456');
  await page.getByLabel('Código de establecimiento').fill('0000');
  await page.getByLabel('Usuario SOL').fill(env.solUser);
  await page.getByLabel('Clave SOL').fill(env.solPassword);
  await page.getByLabel('Certificado digital (.pfx o .p12)').setInputFiles(uiCompany.pfxPath);
  await page.getByLabel('Clave del certificado').fill(env.certificatePassword);
}

test.describe('Empresas', () => {
  test('List_Seeded_ShowsBothCompaniesAndSearchNarrowsThem', async ({ page }) => {
    await tenantsPage(page);
    const table = page.locator('.table-wrap');

    await expect(table).toContainText(seeded.active.ruc);
    await expect(table).toContainText(seeded.rejecting.ruc);
    await expect(
      table.locator('tbody tr').first().locator('.badge', { hasText: 'Activa' }),
    ).toBeVisible();
    await expect(table).toContainText('Vigente');

    await page.getByLabel('RUC o nombre').fill(seeded.rejecting.ruc);
    await page.getByRole('button', { name: 'Buscar' }).click();

    await expect(table.locator('tbody tr')).toHaveCount(1);
    await expect(table).toContainText(seeded.rejecting.legalName);
  });

  test('Create_FromTheForm_ShowsTheApiKeyOnceAndTheKeyWorks', async ({ page, request }) => {
    await tenantsPage(page);
    await page.getByRole('link', { name: 'Registrar empresa' }).click();
    await expect(page.getByRole('heading', { name: 'Registrar empresa', level: 1 })).toBeVisible();

    await fillCompanyForm(page);
    await page.getByRole('button', { name: 'Registrar empresa' }).click();

    await expect(page.getByRole('status').filter({ hasText: 'Registré la empresa' })).toContainText(
      uiCompany.ruc,
    );
    await expect(page.getByRole('heading', { name: 'API Key de la empresa' })).toBeVisible();
    createdKey = await page.getByLabel('API Key', { exact: true }).inputValue();
    expect(createdKey).toMatch(/^sbk_/);
    // The tenant key is real and works against the API
    expect(await keyStatus(request, createdKey)).toBe(200);

    await page.getByRole('button', { name: 'Copiar' }).click();
    await expect(page.getByText('Copiado al portapapeles.')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(createdKey);

    await page.getByRole('button', { name: 'Ya lo guardé, ocultar' }).click();
    await expect(page.getByRole('heading', { name: 'API Key de la empresa' })).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(createdKey);

    // Nothing of the key is kept anywhere, not even after a reload
    await page.reload();
    await expect(page.locator('body')).not.toContainText(createdKey);
    const stored = await page.evaluate(() =>
      JSON.stringify({ session: { ...sessionStorage }, local: { ...localStorage } }),
    );
    expect(stored).not.toContain(createdKey);
  });

  test('Detail_CreatedCompany_ShowsItsDataCertificateAndKey', async ({ page }) => {
    await tenantsPage(page);
    await page.getByLabel('RUC o nombre').fill(uiCompany.ruc);
    await page.getByRole('button', { name: 'Buscar' }).click();
    await page.getByRole('link', { name: legalName }).click();

    await expect(page.getByRole('heading', { name: legalName, level: 1 })).toBeVisible();
    await expect(page.locator('#company-title').locator('..')).toContainText(uiCompany.ruc);
    await expect(page.locator('app-certificate-section')).toContainText(`OU=${uiCompany.ruc}`);
    const keys = page.locator('section[aria-labelledby="keys-title"] tbody tr');
    await expect(keys).toHaveCount(1);
    await expect(keys.first()).toContainText('Utilizable');
  });

  test('Rotate_Cancelled_DoesNotCallTheApiAndConfirmedShowsTheNewKeyOnce', async ({
    page,
    request,
  }) => {
    await tenantsPage(page);
    await page.getByLabel('RUC o nombre').fill(uiCompany.ruc);
    await page.getByRole('button', { name: 'Buscar' }).click();
    await page.getByRole('link', { name: legalName }).click();
    await expect(page.getByRole('heading', { name: legalName, level: 1 })).toBeVisible();
    const rotations = [];
    page.on('request', (call) => {
      if (call.method() === 'POST' && call.url().includes('/api-keys/rotate')) {
        rotations.push(call.url());
      }
    });

    // Asking for confirmation comes first, cancelling leaves everything as it was
    await page.getByRole('button', { name: 'Rotar API Key' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: '¿Rotar la API Key?' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialog).toBeHidden();
    expect(rotations).toHaveLength(0);

    await page.getByRole('button', { name: 'Rotar API Key' }).click();
    await dialog.getByRole('button', { name: 'Rotar API Key' }).click();

    await expect(page.getByRole('heading', { name: 'API Key nueva' })).toBeVisible();
    await expect(page.getByText('La anterior vence el')).toBeVisible();
    const newKey = await page.getByLabel('API Key', { exact: true }).inputValue();
    expect(newKey).toMatch(/^sbk_/);
    expect(newKey).not.toBe(createdKey);
    expect(rotations).toHaveLength(1);
    expect(await keyStatus(request, newKey)).toBe(200);
    // The previous key keeps working during its 24 hours
    expect(await keyStatus(request, createdKey)).toBe(200);
    await expect(page.locator('section[aria-labelledby="keys-title"] tbody tr')).toHaveCount(2);

    await page.getByRole('button', { name: 'Copiar' }).click();
    await page.getByRole('button', { name: 'Ya lo guardé, ocultar' }).click();
    await expect(page.locator('body')).not.toContainText(newKey);
  });

  test('Create_ExistingRuc_ShowsTheApiConflictInTheForm', async ({ page, watch }) => {
    watch.allowHttp(409, /\/api\/v1\/tenants$/);
    await tenantsPage(page);
    await page.getByRole('link', { name: 'Registrar empresa' }).click();

    await fillCompanyForm(page);
    await page.getByRole('button', { name: 'Registrar empresa' }).click();

    await expect(page.locator('.alert--critical')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'API Key de la empresa' })).toHaveCount(0);
  });
});
