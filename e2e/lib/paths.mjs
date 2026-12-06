// Locations shared by the orchestrator, the seed and the tests
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const PROJECT = 'sunat-e2e';
export const webRoot = resolve(import.meta.dirname, '..', '..');
export const e2eDir = join(webRoot, 'e2e');
// The API repository is only read: its compose file is combined with the override of this repository
export const apiRepo = resolve(webRoot, process.env.SUNAT_API_REPO ?? '../sunat-billing-api');
export const apiCompose = join(apiRepo, 'docker-compose.yml');
export const overrideCompose = join(e2eDir, 'docker-compose.e2e.yml');
export const certificateScript = join(apiRepo, 'scripts', 'new-test-certificate.ps1');
// Outside every repository: secrets, certificates and the seed manifest live here until `down`
export const stateDir = join(tmpdir(), 'sunat-e2e-state');
export const stateFile = join(stateDir, 'state.json');
export const workDir = join(stateDir, 'work');
export const emptyEnvFile = join(stateDir, 'empty.env');

// Images built only for this environment, removed again by `down`
export const IMAGES = ['sunat-e2e-api:e2e', 'sunat-e2e-dbup:e2e', 'sunat-e2e-web:e2e'];

export const ports = {
  api: Number(process.env.E2E_API_PORT ?? 5081),
  web: Number(process.env.E2E_WEB_PORT ?? 8082),
  hook: Number(process.env.E2E_HOOK_PORT ?? 8091),
  dev: Number(process.env.E2E_DEV_PORT ?? 4201),
};
