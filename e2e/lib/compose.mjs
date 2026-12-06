// Runs `docker compose` for the sunat-e2e project only: the API compose file plus the override of this repository
import { spawn, spawnSync } from 'node:child_process';
import {
  PROJECT,
  apiCompose,
  apiRepo,
  emptyEnvFile,
  overrideCompose,
  ports,
  webRoot,
  e2eDir,
} from './paths.mjs';
import { join } from 'node:path';

/** Variables read by the compose files, secrets travel only in the environment of the process. */
export function composeEnv(secrets, apiCommit = 'unknown') {
  return {
    ...process.env,
    SA_PASSWORD: secrets.saPassword,
    PLATFORM_KEY: secrets.platformKey,
    JWT_SIGNING_KEY: secrets.jwtSigningKey,
    MASTER_KEY: secrets.masterKey,
    E2E_API_PORT: String(ports.api),
    E2E_WEB_PORT: String(ports.web),
    E2E_HOOK_PORT: String(ports.hook),
    E2E_WEB_CONTEXT: webRoot,
    E2E_HOOK_DIR: join(e2eDir, 'hook'),
    E2E_API_COMMIT: apiCommit,
  };
}

// An empty --env-file replaces the .env of the API repository, which is never read
function baseArgs() {
  return [
    'compose',
    '-p',
    PROJECT,
    '--project-directory',
    apiRepo,
    '--env-file',
    emptyEnvFile,
    '-f',
    apiCompose,
    '-f',
    overrideCompose,
  ];
}

/** Placeholder values for commands that do not need the real secrets, such as `down`. */
export function placeholderSecrets() {
  const filler = 'x'.repeat(40);
  return {
    saPassword: filler,
    platformKey: filler,
    jwtSigningKey: filler,
    masterKey: Buffer.alloc(32).toString('base64'),
  };
}

export function composeSync(args, env, options = {}) {
  const result = spawnSync('docker', [...baseArgs(), ...args], {
    env,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  if (result.status !== 0 && !options.allowFailure) {
    throw new Error(
      `docker compose ${args[0]} failed (${String(result.status)}): ${result.stderr}`,
    );
  }

  return result;
}

/** Streams the output of a long command, such as the image build. */
export function composeStream(args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', [...baseArgs(), ...args], { env, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`docker compose ${args[0]} exited with ${String(code)}`));
      }
    });
  });
}

export function docker(args, options = {}) {
  return spawnSync('docker', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });
}
