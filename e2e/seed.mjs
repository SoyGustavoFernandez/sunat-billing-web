// Seeds the live API with synthetic companies and documents, no mock is involved
import { join } from 'node:path';
import { SUNAT_REJECTION_CODE } from './lib/sunat-code.mjs';
import { createCertificate, readAsBase64, removeFile } from './lib/certificate.mjs';
import { request } from './lib/http.mjs';
import { expectOutcome, pollFinal } from './lib/settle.mjs';
import { ports, workDir } from './lib/paths.mjs';
import { syntheticRuc } from './lib/ruc.mjs';
import { betaSolCredentials } from './lib/sol.mjs';
import { readState, writeState } from './lib/state.mjs';

const FINAL = new Set(['Accepted', 'Rejected', 'Error', 'NeedsReview', 'Voided']);
// SUNAT Beta response code for an invalid unit of measure, the tests of the Rejected state rely on it (see lib/sunat-code.mjs)
const REJECTED_UNIT_CODE = SUNAT_REJECTION_CODE;
const BATCH_FINAL = new Set(['Accepted', 'Rejected', 'Error', 'NeedsReview']);

// Calendar date of Lima, the API validates the issue date against it
function limaToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
}

function address(code) {
  return {
    ubigeo: '150101',
    department: 'LIMA',
    province: 'LIMA',
    district: 'LIMA',
    urbanization: null,
    addressLine: `AV. DE PRUEBA ${code}`,
    establishmentCode: '0000',
  };
}

function expectStatus(label, response, ...statuses) {
  if (!statuses.includes(response.status)) {
    throw new Error(`${label}: HTTP ${String(response.status)} ${response.text.slice(0, 400)}`);
  }

  return response.json;
}

async function registerTenant({ api, state, name, tradeName, solPassword, ruc }) {
  const pfxPath = join(workDir, `${ruc}.pfx`);
  createCertificate({ ruc, outputPath: pfxPath, password: state.secrets.certificatePassword });
  try {
    const sol = betaSolCredentials();
    const body = expectStatus(
      `register ${ruc}`,
      await request(api, '/api/v1/tenants', {
        method: 'POST',
        headers: { 'X-Platform-Key': state.secrets.platformKey },
        body: {
          ruc,
          legalName: name,
          tradeName,
          address: address(ruc.slice(-3)),
          sol: { user: sol.user, password: solPassword ?? sol.password },
          certificate: {
            pfxBase64: readAsBase64(pfxPath),
            password: state.secrets.certificatePassword,
          },
          consultationUrl: null,
        },
      }),
      201,
    );
    return { id: body.tenantId, ruc, legalName: name, apiKey: body.apiKey };
  } finally {
    // The API already stored the certificate encrypted
    removeFile(pfxPath);
  }
}

function invoiceBody({
  externalId,
  type,
  series,
  today,
  customer,
  lineDescription,
  unitPrice,
  unitCode = 'NIU',
}) {
  return {
    externalId,
    documentType: type,
    series,
    issueDate: today,
    currency: 'PEN',
    pricesIncludeIgv: true,
    ...(customer ? { customer } : {}),
    paymentTerms: { type: 'cash' },
    lines: [
      {
        code: 'E2E-001',
        description: lineDescription,
        unitCode,
        quantity: 2,
        unitPrice,
        taxType: 'taxed',
      },
    ],
  };
}

async function emit(api, tenant, body) {
  const result = expectStatus(
    `emit ${body.externalId}`,
    await request(api, '/api/v1/documents/invoices', {
      method: 'POST',
      headers: { 'X-Api-Key': tenant.apiKey },
      body,
    }),
    200,
    201,
    202,
  );
  return { externalId: body.externalId, id: result.id, type: body.documentType };
}

async function waitSettled(api, tenant, documents) {
  for (const document of documents) {
    const settled = await pollFinal({
      api,
      apiKey: tenant.apiKey,
      path: `/api/v1/documents/${document.id}`,
      finals: FINAL,
      label: `document ${document.externalId}`,
      timeoutMs: 120_000,
      intervalMs: 2000,
    });
    document.status = settled.status;
    document.fullNumber = settled.fullNumber ?? null;
    document.sunatCode = settled.sunat?.responseCode ?? null;
  }
}

async function issueCreditNote({ api, tenant, invoice, today }) {
  const [series, number] = invoice.fullNumber.split('-');
  const note = expectStatus(
    'credit note',
    await request(api, '/api/v1/documents/credit-notes', {
      method: 'POST',
      headers: { 'X-Api-Key': tenant.apiKey },
      body: {
        externalId: 'e2e-alfa-nota-1',
        series: 'F001',
        issueDate: today,
        affectedDocument: { documentType: '01', series, number: Number(number) },
        reasonCode: '07',
        reason: 'DEVOLUCION DE UNA UNIDAD E2E',
        pricesIncludeIgv: true,
        lines: [
          {
            code: 'E2E-001',
            description: 'SERVICIO DE PRUEBA E2E',
            unitCode: 'NIU',
            quantity: 1,
            unitPrice: 59,
            taxType: 'taxed',
          },
        ],
      },
    }),
    200,
    201,
    202,
  );
  const document = { externalId: 'e2e-alfa-nota-1', id: note.id, type: '07' };
  await waitSettled(api, tenant, [document]);
  expectOutcome(document, 'Accepted');
  return document;
}

async function voidDocument({ api, tenant, document }) {
  const voided = await request(api, '/api/v1/documents/voided', {
    method: 'POST',
    headers: { 'X-Api-Key': tenant.apiKey },
    body: {
      externalId: 'e2e-alfa-baja-1',
      documents: [{ documentId: document.id, reason: 'ERROR EN LA VENTA E2E' }],
    },
  });
  const result = { httpStatus: voided.status, batchId: voided.json?.batches?.[0]?.id ?? null };
  if (!result.batchId) {
    throw new Error(
      `The API did not create the void batch (HTTP ${String(voided.status)}): ${voided.text.slice(0, 200)}`,
    );
  }

  const batch = await pollFinal({
    api,
    apiKey: tenant.apiKey,
    path: `/api/v1/documents/voided/${result.batchId}`,
    finals: BATCH_FINAL,
    label: 'the void batch',
    timeoutMs: 120_000,
    intervalMs: 5000,
  });
  result.finalStatus = batch.status;
  if (batch.status !== 'Accepted') {
    throw new Error(
      `SUNAT Beta answered ${batch.status} for the void batch, the tests expect Accepted.`,
    );
  }

  return result;
}

async function createWebhook({ api, tenant, path, events, hookUrl }) {
  const webhook = expectStatus(
    `webhook ${tenant.ruc}`,
    await request(api, '/api/v1/webhooks', {
      method: 'POST',
      headers: { 'X-Api-Key': tenant.apiKey },
      body: { url: `${hookUrl}${path}`, events },
    }),
    201,
  );
  return { id: webhook.id, url: webhook.url };
}

async function seedActiveTenant({ api, state, ruc, customerRuc, today, hookUrl }) {
  const tenant = await registerTenant({
    api,
    state,
    ruc,
    name: 'E2E ALFA COMERCIAL S.A.C.',
    tradeName: 'E2E ALFA',
  });
  // Before the documents, so every outcome produces a delivery
  tenant.webhook = await createWebhook({
    api,
    tenant,
    hookUrl,
    path: '/hooks/sunat',
    events: ['document.accepted', 'document.rejected', 'document.error', 'document.voided'],
  });

  const customer = { documentType: '6', documentNumber: customerRuc, name: 'CLIENTE E2E S.A.C.' };
  const documents = [
    await emit(
      api,
      tenant,
      invoiceBody({
        externalId: 'e2e-alfa-factura-1',
        type: '01',
        series: 'F001',
        today,
        customer,
        lineDescription: 'SERVICIO DE PRUEBA E2E',
        unitPrice: 59,
      }),
    ),
    await emit(
      api,
      tenant,
      invoiceBody({
        externalId: 'e2e-alfa-factura-2',
        type: '01',
        series: 'F001',
        today,
        customer,
        lineDescription: 'PRODUCTO PARA BAJA E2E',
        unitPrice: 23.6,
      }),
    ),
    await emit(
      api,
      tenant,
      invoiceBody({
        externalId: 'e2e-alfa-boleta-1',
        type: '03',
        series: 'B001',
        today,
        customer: { documentType: '1', documentNumber: '12345678', name: 'JUAN PEREZ E2E' },
        lineDescription: 'BOLETA DE PRUEBA E2E',
        unitPrice: 11.8,
      }),
    ),
  ];
  await waitSettled(api, tenant, documents);
  for (const document of documents) {
    expectOutcome(document, 'Accepted');
  }

  documents.push(await issueCreditNote({ api, tenant, invoice: documents[0], today }));
  tenant.void = await voidDocument({ api, tenant, document: documents[1] });

  tenant.documents = documents;
  return tenant;
}

// SUNAT Beta accepts any SOL password, so the Rejected state is reached with a unit of measure that is not in its catalog
async function seedRejectingTenant({ api, state, ruc, customerRuc, today, hookUrl }) {
  const tenant = await registerTenant({
    api,
    state,
    ruc,
    name: 'E2E BETA RECHAZOS S.A.C.',
    tradeName: 'E2E BETA',
  });
  tenant.webhook = await createWebhook({
    api,
    tenant,
    hookUrl,
    path: '/hooks/fail',
    events: ['document.rejected', 'document.accepted'],
  });

  const customer = { documentType: '6', documentNumber: customerRuc, name: 'CLIENTE E2E S.A.C.' };
  const documents = [
    await emit(
      api,
      tenant,
      invoiceBody({
        externalId: 'e2e-beta-factura-1',
        type: '01',
        series: 'F001',
        today,
        customer,
        lineDescription: 'SERVICIO ACEPTADO E2E',
        unitPrice: 118,
      }),
    ),
    await emit(
      api,
      tenant,
      invoiceBody({
        externalId: 'e2e-beta-factura-2',
        type: '01',
        series: 'F001',
        today,
        customer,
        lineDescription: 'UNIDAD INVALIDA E2E',
        unitPrice: 50,
        unitCode: 'XYZ',
      }),
    ),
  ];
  await waitSettled(api, tenant, documents);
  expectOutcome(documents[0], 'Accepted');
  // The code 2936 is what SUNAT Beta answers today to a unit of measure outside its catalog, it is an external dependency
  expectOutcome(documents[1], 'Rejected', REJECTED_UNIT_CODE);
  tenant.documents = documents;
  return tenant;
}

/** A new company for the registration test, with its certificate: every run of the suite needs its own RUC. */
export function prepareUiCompany() {
  const state = readState();
  const ruc = syntheticRuc(state.usedRucs);
  const pfxPath = join(workDir, `${ruc}.pfx`);
  createCertificate({ ruc, outputPath: pfxPath, password: state.secrets.certificatePassword });
  writeState({ ...state, usedRucs: [...(state.usedRucs ?? []), ruc] });
  return { ruc, pfxPath };
}

/** Registers the companies, emits the documents and stores the manifest in the state. */
export async function runSeed() {
  const state = readState();
  if (state.manifest) {
    console.log('[e2e:seed] Already seeded, run `npm run e2e:down` to start from scratch.');
    return state.manifest;
  }

  const api = `http://127.0.0.1:${ports.api}`;
  const rucs = [];
  const nextRuc = () => {
    const ruc = syntheticRuc(rucs);
    rucs.push(ruc);
    return ruc;
  };
  const common = {
    api,
    state,
    today: limaToday(),
    hookUrl: 'http://hook:8090',
    customerRuc: nextRuc(),
  };

  console.log('[e2e:seed] Registering the first company and issuing its documents');
  const alfa = await seedActiveTenant({ ...common, ruc: nextRuc() });
  console.log('[e2e:seed] Registering the company whose invoice SUNAT rejects');
  const beta = await seedRejectingTenant({ ...common, ruc: nextRuc() });

  const manifest = {
    today: common.today,
    tenants: [alfa, beta].map((tenant) => ({
      id: tenant.id,
      ruc: tenant.ruc,
      legalName: tenant.legalName,
      webhook: tenant.webhook,
      void: tenant.void ?? null,
      documents: tenant.documents,
    })),
  };
  // The API keys stay in the private state, the manifest handed to the tests has none
  writeState({
    ...state,
    manifest,
    tenantKeys: { [alfa.id]: alfa.apiKey, [beta.id]: beta.apiKey },
    usedRucs: rucs,
  });

  for (const tenant of manifest.tenants) {
    const states = tenant.documents.map((item) => `${item.externalId}=${item.status}`).join(', ');
    console.log(`[e2e:seed] ${tenant.ruc}: ${states}; void: ${JSON.stringify(tenant.void)}`);
  }

  return manifest;
}
