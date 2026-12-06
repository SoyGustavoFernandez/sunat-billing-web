// Shared fixtures: environment, sign in and a watcher that fails a test on unexpected errors
import { expect, test as base } from '@playwright/test';
export { SUNAT_REJECTION_CODE } from './lib/sunat-code.mjs';

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set: run the tests with \`npm run e2e\`.`);
  }

  return value;
}

export const env = {
  apiUrl: required('E2E_API_URL'),
  hookUrl: required('E2E_HOOK_URL'),
  platformKey: required('E2E_PLATFORM_KEY'),
  wrongPlatformKey: required('E2E_WRONG_PLATFORM_KEY'),
  certificatePassword: required('E2E_CERTIFICATE_PASSWORD'),
  solUser: required('E2E_SOL_USER'),
  solPassword: required('E2E_SOL_PASSWORD'),
  manifest: JSON.parse(required('E2E_MANIFEST')),
};

/** Company and documents of the seed, by position: 0 has accepted documents, 1 also has a rejected one. */
export const seeded = {
  active: env.manifest.tenants[0],
  rejecting: env.manifest.tenants[1],
};

export function documentOf(tenant, externalId) {
  const found = tenant.documents.find((item) => item.externalId === externalId);
  if (!found) {
    throw new Error(`The seed has no document ${externalId}`);
  }

  return found;
}

/** Signs in through the login screen and waits for the dashboard. */
export async function signIn(page, { key = env.platformKey, apiBaseUrl = '' } = {}) {
  await page.goto('/login');
  await page.getByLabel('Clave de plataforma').fill(key);
  if (apiBaseUrl) {
    await page.getByLabel('URL base de la API (opcional)').fill(apiBaseUrl);
  }

  await page.getByRole('button', { name: 'Ingresar' }).click();
}

export const test = base.extend({
  // Collects console errors, page errors and HTTP answers of 400 or more, and fails on those not allowed
  watch: [
    async ({ page }, use) => {
      const problems = [];
      const allowances = [];
      page.on('console', (message) => {
        if (message.type() === 'error') {
          problems.push({ kind: 'console', text: message.text(), url: message.location().url });
        }
      });
      page.on('pageerror', (error) => {
        problems.push({ kind: 'pageerror', text: error.message, url: '' });
      });
      page.on('response', (response) => {
        if (response.status() >= 400) {
          problems.push({
            kind: 'http',
            status: response.status(),
            text: `${response.request().method()} ${response.url()}`,
            url: response.url(),
          });
        }
      });

      await use({
        /** Declares an expected HTTP answer, and the console line the browser prints for it. */
        allowHttp(status, urlPattern) {
          allowances.push((problem) => {
            if (problem.kind === 'http') {
              return problem.status === status && urlPattern.test(problem.url);
            }

            return (
              problem.kind === 'console' &&
              problem.text.includes(`status of ${String(status)}`) &&
              urlPattern.test(problem.url)
            );
          });
        },
        problems,
      });

      const unexpected = problems.filter(
        (problem) => !allowances.some((allowed) => allowed(problem)),
      );
      expect(unexpected, 'unexpected console errors or HTTP answers >= 400').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
