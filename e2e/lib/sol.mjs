// Public SOL credentials of SUNAT Beta, read from the environment or from the documentation of the API
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { apiRepo } from './paths.mjs';

export function betaSolCredentials() {
  const user = process.env.E2E_SOL_USER;
  const password = process.env.E2E_SOL_PASSWORD;
  if (user && password) {
    return { user, password };
  }

  // The README of the API publishes them in its first-use section: "usuario SOL es `X` y la contraseña `Y`"
  const readme = join(apiRepo, 'README.md');
  const text = existsSync(readme) ? readFileSync(readme, 'utf8') : '';
  const match = /usuario SOL es `([^`]+)` y la contraseña `([^`]+)`/.exec(text);
  if (!match) {
    throw new Error(
      'Set E2E_SOL_USER and E2E_SOL_PASSWORD: the public SUNAT Beta credentials were not found.',
    );
  }

  return { user: match[1], password: match[2] };
}
