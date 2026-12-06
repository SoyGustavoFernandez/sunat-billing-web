import { readFileSync } from 'node:fs';
import { SUNAT_REJECTION_CODE, documentOf, expect, seeded, signIn, test } from '../fixtures.mjs';

const invoice = documentOf(seeded.active, 'e2e-alfa-factura-1');
const note = documentOf(seeded.active, 'e2e-alfa-nota-1');
const rejected = documentOf(seeded.rejecting, 'e2e-beta-factura-2');

const pdfAnswer = (format) => (response) => {
  const url = new URL(response.url());
  return url.pathname.endsWith('/pdf') && url.searchParams.get('format') === format;
};

async function open(page, document) {
  await signIn(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto(`/documents/${document.id}`);
}

test.describe('Detalle de comprobante', () => {
  test('Detail_AcceptedInvoice_ShowsSunatAnswerAndSubmissionLogs', async ({ page }) => {
    await open(page, invoice);

    await expect(page.getByRole('heading', { level: 1, name: /Factura F001-1/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'SUNAT', level: 2 })).toBeVisible();
    await expect(page.locator('#sunat-title').locator('..')).toContainText('ha sido aceptada');

    const entries = page.locator('.timeline__item');
    await expect(entries.first()).toBeVisible();
    await expect(entries.first()).toContainText('Envío a SUNAT');
    await expect(entries.first()).toContainText('Intento 1');
    await expect(entries.first()).toContainText('CDR recibido');
    await expect(entries.first()).toContainText('SUNAT 0');
  });

  // The headless shell has no PDF viewer, so the capability is forced to cover both branches of the portal
  const forcePdfViewer = (page, enabled) =>
    page.addInitScript((value) => {
      Object.defineProperty(Object.getPrototypeOf(navigator), 'pdfViewerEnabled', {
        get: () => value,
      });
      // The CSP forbids fetching a blob, so the blobs that the portal creates are recorded instead
      const created = {};
      const original = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => {
        const url = original(blob);
        created[url] = { type: blob.type, size: blob.size };
        return url;
      };
      globalThis.__e2eBlobs = created;
    }, enabled);

  test('PdfViewer_ThreeFormats_AnswerWithAPdfAndEmbedItEachTime', async ({ page }) => {
    await forcePdfViewer(page, true);
    const first = page.waitForResponse(pdfAnswer('a4'));
    await open(page, invoice);

    const preview = page.locator('iframe[title="Vista previa del PDF"]');
    const formats = [
      ['A4', 'a4', first],
      ['Ticket 80 mm', 'ticket80', null],
      ['Ticket 58 mm', 'ticket58', null],
    ];
    for (const [label, query, pending] of formats) {
      const answered = pending ?? page.waitForResponse(pdfAnswer(query));
      if (!pending) {
        await page.getByRole('radio', { name: label }).check();
      }

      const response = await answered;
      expect(response.status(), `${query} status`).toBe(200);
      expect(response.headers()['content-type'], `${query} type`).toContain('application/pdf');
      const body = await response.body();
      expect(body.subarray(0, 5).toString('latin1'), `${query} magic`).toBe('%PDF-');
      await expect(page.getByRole('radio', { name: label })).toBeChecked();
      await expect(preview).toBeVisible();
      await expect(preview).toHaveAttribute('src', /^blob:/);
      // The embedded blob is the very PDF that the API sent
      const embedded = await preview.evaluate((frame) => globalThis.__e2eBlobs[frame.src]);
      expect(embedded, `${query} the frame shows a blob made by the portal`).toBeDefined();
      expect(embedded.type, `${query} embedded type`).toBe('application/pdf');
      expect(embedded.size, `${query} embedded size`).toBe(body.length);
      await expect(page.getByText('Este navegador no muestra PDF')).toHaveCount(0);
    }
  });

  test('PdfViewer_BrowserWithoutPdfSupport_ShowsTheExplicitFallbackInsteadOfTheFrame', async ({
    page,
  }) => {
    await forcePdfViewer(page, false);
    const answered = page.waitForResponse(pdfAnswer('a4'));
    await open(page, invoice);

    const response = await answered;
    expect(response.status()).toBe(200);
    await expect(
      page.getByText('Este navegador no muestra PDF dentro de la página: descárgalo.'),
    ).toBeVisible();
    await expect(page.locator('iframe[title="Vista previa del PDF"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Descargar PDF' })).toBeEnabled();
  });

  test('Download_Xml_SavesTheSignedInvoice', async ({ page }) => {
    await open(page, invoice);
    await expect(page.getByRole('button', { name: 'Descargar XML' })).toBeEnabled();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Descargar XML' }).click(),
    ]);

    expect(download.suggestedFilename()).toMatch(/\.xml$/);
    const xml = readFileSync(await download.path(), 'utf8');
    expect(xml).toContain('<Invoice');
    expect(xml).toContain('F001-1');
    expect(xml).toContain('Signature');
  });

  test('Download_Cdr_SavesAZipOfTheAcceptedInvoice', async ({ page }) => {
    await open(page, invoice);
    await expect(page.getByRole('button', { name: 'Descargar CDR' })).toBeEnabled();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Descargar CDR' }).click(),
    ]);

    expect(download.suggestedFilename()).toMatch(/\.zip$/);
    expect(
      readFileSync(await download.path())
        .subarray(0, 2)
        .toString('latin1'),
    ).toBe('PK');
  });

  test('Detail_CreditNote_LinksTheAffectedInvoice', async ({ page }) => {
    await open(page, note);

    await expect(page.getByRole('heading', { level: 1, name: /Nota de crédito/ })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver afectado' })).toBeVisible();
    await expect(page.getByText('DEVOLUCION DE UNA UNIDAD E2E')).toBeVisible();
  });

  test('Detail_InvoiceWithCreditNote_ListsTheRelatedNote', async ({ page }) => {
    await open(page, invoice);

    await expect(page.getByRole('heading', { name: 'Notas relacionadas', level: 2 })).toBeVisible();
    await expect(page.locator('section[aria-labelledby="notes-title"]')).toContainText(
      note.fullNumber,
    );
  });

  test('Detail_RejectedInvoice_ShowsTheSunatRejectionAndNoRetry', async ({ page }) => {
    await open(page, rejected);

    await expect(page.getByRole('heading', { level: 1, name: /Factura F001-2/ })).toBeVisible();
    await expect(page.locator('#sunat-title').locator('..')).toContainText(SUNAT_REJECTION_CODE);
    await expect(page.getByRole('button', { name: 'Reintentar envío' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Descargar CDR' })).toBeVisible();
  });
});
