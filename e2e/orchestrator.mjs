// Orchestrates the isolated E2E stack: up, seed, test, down. Usage: node e2e/orchestrator.mjs <command>
import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import {
  composeEnv,
  composeStream,
  composeSync,
  docker,
  placeholderSecrets,
} from './lib/compose.mjs';
import { request, waitFor } from './lib/http.mjs';
import { IMAGES, apiRepo, e2eDir, ports, stateDir, webRoot } from './lib/paths.mjs';
import { projectIds, remainingResources, removeProjectResources } from './lib/resources.mjs';
import { prepareUiCompany, runSeed } from './seed.mjs';
import { betaSolCredentials } from './lib/sol.mjs';
import {
  createSecrets,
  hasState,
  prepareStateDir,
  readState,
  removeState,
  writeState,
} from './lib/state.mjs';

const apiUrl = `http://127.0.0.1:${String(ports.api)}`;
const webUrl = `http://127.0.0.1:${String(ports.web)}`;
const label = (message) => {
  console.log(`[e2e] ${message}`);
};

function git(...args) {
  try {
    return execFileSync('git', ['-C', apiRepo, ...args], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

// The commit of the API that is built, plus a mark when its sources have uncommitted changes
function apiCommit() {
  const head = git('rev-parse', 'HEAD') || 'unknown';
  const dirty = git('status', '--porcelain', '--', 'src', 'docs') !== '';
  return dirty ? `${head}-dirty` : head;
}

function portInUse(port) {
  return new Promise((resolve) => {
    const socket = connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      resolve(false);
    });
  });
}

const projectNames = (kind) => projectIds(docker, kind);

function removeResources(env) {
  removeProjectResources({
    run: docker,
    composeDown: () => composeSync(['down', '-v', '--remove-orphans'], env, { allowFailure: true }),
    images: IMAGES,
  });
}

async function up() {
  const leftovers = projectNames('containers').length + projectNames('volumes').length;
  if (!hasState() && leftovers > 0) {
    label('Leftovers of a previous run without state: removing only the sunat-e2e project');
    removeResources(composeEnv(placeholderSecrets()));
  }

  if (!hasState()) {
    for (const port of [ports.api, ports.web, ports.hook, ports.dev]) {
      if (await portInUse(port)) {
        throw new Error(
          `Port ${String(port)} is already in use, set E2E_API_PORT, E2E_WEB_PORT, E2E_HOOK_PORT or E2E_DEV_PORT.`,
        );
      }
    }

    prepareStateDir();
    writeState({ secrets: createSecrets(), apiCommit: apiCommit() });
  }

  const state = readState();
  state.apiCommit = apiCommit();
  writeState(state);
  const env = composeEnv(state.secrets, state.apiCommit);
  label(`Building from the API commit ${state.apiCommit}`);
  await composeStream(['up', '-d', '--build'], env);

  label('Waiting for GET /health of the API');
  await waitFor(
    'the API health check',
    async () => {
      const response = await request(apiUrl, '/health').catch(() => null);
      return response?.status === 200 ? true : undefined;
    },
    { timeoutMs: 240_000, intervalMs: 3000 },
  );

  const image = docker([
    'image',
    'inspect',
    IMAGES[0],
    '--format',
    '{{index .Config.Labels "e2e.api.commit"}}',
  ]);
  if (image.stdout.trim() !== state.apiCommit) {
    throw new Error('The API image was not built from the current commit of the API repository.');
  }

  const system = await request(apiUrl, '/api/v1/admin/system', {
    headers: { 'X-Platform-Key': state.secrets.platformKey },
  });
  if (system.status !== 200) {
    throw new Error(`The admin API answered ${String(system.status)} to /admin/system.`);
  }

  await waitFor(
    'the portal and its proxy',
    async () => {
      const [health, proxied] = await Promise.all([
        request(webUrl, '/healthz').catch(() => null),
        request(webUrl, '/health').catch(() => null),
      ]);
      return health?.status === 200 && proxied?.status === 200 ? true : undefined;
    },
    { timeoutMs: 60_000, intervalMs: 2000 },
  );
  label(
    `Stack ready: API ${apiUrl}, portal ${webUrl}, hook http://127.0.0.1:${String(ports.hook)}, environment ${system.json.environment}, sandbox ${String(system.json.sandboxEnabled)} `,
  );
}

async function seed() {
  await runSeed();
}

function stopTree(child) {
  if (!child.pid) {
    return;
  }

  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch (error) {
      // The process may already be gone, which is fine, but any other reason is reported
      label(`taskkill could not stop ng serve (pid ${String(child.pid)}): ${error.message}`);
    }
  } else {
    child.kill('SIGTERM');
  }
}

// Starts `ng serve` with a proxy to the E2E API, written to the state directory and not to the repository
async function startDevServer() {
  const proxyFile = join(stateDir, 'proxy.dev.json');
  const target = apiUrl;
  writeFileSync(proxyFile, JSON.stringify({ '/api': { target }, '/health': { target } }));
  const ng = join(webRoot, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
  const child = spawn(
    process.execPath,
    [ng, 'serve', '--port', String(ports.dev), '--host', '127.0.0.1', '--proxy-config', proxyFile],
    { cwd: webRoot, stdio: 'ignore', env: { ...process.env, NG_CLI_ANALYTICS: 'false' } },
  );
  const url = `http://127.0.0.1:${String(ports.dev)}`;
  await waitFor(
    'ng serve',
    async () => {
      const response = await request(url, '/').catch(() => null);
      return response?.status === 200 ? true : undefined;
    },
    { timeoutMs: 240_000, intervalMs: 3000 },
  );
  return { child, url };
}

function runPlaywright(env, extraArgs) {
  const cli = join(webRoot, 'node_modules', '@playwright', 'test', 'cli.js');
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [cli, 'test', '-c', join(e2eDir, 'playwright.config.mjs'), ...extraArgs],
      { cwd: webRoot, stdio: 'inherit', env },
    );
    child.on('exit', (code) => {
      resolve(code ?? 1);
    });
  });
}

function testEnv(state, baseUrl) {
  const { manifest, secrets } = state;
  if (!manifest) {
    throw new Error('The environment is not seeded: run `npm run e2e:seed` first.');
  }

  const sol = betaSolCredentials();
  return {
    ...process.env,
    E2E_BASE_URL: baseUrl,
    E2E_API_URL: apiUrl,
    E2E_HOOK_URL: `http://127.0.0.1:${String(ports.hook)}`,
    E2E_PLATFORM_KEY: secrets.platformKey,
    E2E_WRONG_PLATFORM_KEY: secrets.wrongPlatformKey,
    E2E_CERTIFICATE_PASSWORD: secrets.certificatePassword,
    E2E_SOL_USER: sol.user,
    E2E_SOL_PASSWORD: sol.password,
    E2E_MANIFEST: JSON.stringify({ ...manifest, uiCompany: prepareUiCompany() }),
  };
}

// Runs the whole suite against the portal container, then the smoke test against ng serve
async function test({ dev = true } = {}) {
  const state = readState();
  // Arguments after -- go to Playwright, for example a file or --grep
  const separator = process.argv.indexOf('--');
  const forwarded = separator === -1 ? [] : process.argv.slice(separator + 1);
  let code = await runPlaywright(testEnv(state, webUrl), forwarded);
  if (dev && forwarded.length === 0) {
    label('Smoke test against ng serve with proxy');
    const server = await startDevServer();
    try {
      const smoke = await runPlaywright(testEnv(state, server.url), ['smoke']);
      code = code === 0 ? smoke : code;
    } finally {
      stopTree(server.child);
    }
  }

  return code;
}

function down() {
  const env = hasState() ? composeEnv(readState().secrets) : composeEnv(placeholderSecrets());
  label('Removing the sunat-e2e project (containers, volume, network) and its images');
  removeResources(env);
  removeState();
  const left = remainingResources(docker, IMAGES);
  label(left.length === 0 ? 'Nothing of the project is left' : `Still present: ${left.join(', ')}`);
}

const command = process.argv[2];
try {
  switch (command) {
    case 'up':
      await up();
      break;
    case 'seed':
      await seed();
      break;
    case 'test':
      process.exitCode = await test({ dev: !process.argv.includes('--no-dev') });
      break;
    case 'down':
      down();
      break;
    case 'all':
      try {
        await up();
        await seed();
        process.exitCode = await test();
      } finally {
        down();
      }
      break;
    default:
      console.error('Usage: node e2e/orchestrator.mjs <up|seed|test|down|all> [--no-dev]');
      process.exitCode = 2;
  }
} catch (error) {
  console.error(`[e2e] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
