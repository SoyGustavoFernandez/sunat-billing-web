// Ephemeral state of one E2E run, kept in a temporary directory outside the repositories
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { emptyEnvFile, stateDir, stateFile, workDir } from './paths.mjs';

function token(length) {
  const alphabet = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(length);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

// SQL Server asks for upper case, lower case and digits, the fixed prefix guarantees the three
function sqlPassword() {
  return `Sa1${token(24)}`;
}

/** Fresh random secrets, none of them is ever written inside a repository or printed. */
export function createSecrets() {
  return {
    saPassword: sqlPassword(),
    platformKey: token(48),
    jwtSigningKey: token(48),
    masterKey: randomBytes(32).toString('base64'),
    // Platform key that the API never accepts, for the rejection test
    wrongPlatformKey: token(48),
    certificatePassword: token(24),
  };
}

// Only the current user may read the directory: on Windows the inherited permissions are removed
function restrict(path) {
  if (process.platform !== 'win32') {
    return;
  }

  try {
    const user = process.env.USERNAME ?? '';
    execFileSync('icacls', [path, '/inheritance:r', '/grant:r', `${user}:(OI)(CI)F`], {
      stdio: 'ignore',
    });
  } catch {
    // Best effort: the directory is already inside the profile of the user
  }
}

export function prepareStateDir() {
  mkdirSync(workDir, { recursive: true, mode: 0o700 });
  writeFileSync(emptyEnvFile, '', { mode: 0o600 });
  restrict(stateDir);
}

export function hasState() {
  return existsSync(stateFile);
}

export function readState() {
  if (!hasState()) {
    throw new Error('There is no E2E state: run `npm run e2e:up` first.');
  }

  return JSON.parse(readFileSync(stateFile, 'utf8'));
}

export function writeState(state) {
  prepareStateDir();
  writeFileSync(stateFile, JSON.stringify(state, null, 2), { mode: 0o600 });
}

export function removeState() {
  rmSync(stateDir, { recursive: true, force: true });
}
