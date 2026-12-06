// Test certificates made with the script of the API repository, always in the temporary directory
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { certificateScript } from './paths.mjs';

/** Creates a self-signed PFX that declares the RUC, the file and its password stay outside the repositories. */
export function createCertificate({ ruc, outputPath, password }) {
  if (!existsSync(certificateScript)) {
    throw new Error(`Certificate script not found: ${certificateScript}`);
  }

  const shell = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';
  // Everything travels in the environment: the password never shows up in a process listing
  const command =
    '$ErrorActionPreference = "Stop"; ' +
    '$secure = ConvertTo-SecureString $env:E2E_PFX_PASSWORD -AsPlainText -Force; ' +
    '& $env:E2E_PFX_SCRIPT -Ruc $env:E2E_PFX_RUC -OutputPath $env:E2E_PFX_PATH -Password $secure';
  const result = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-Command', command], {
    encoding: 'utf8',
    env: {
      ...process.env,
      E2E_PFX_PASSWORD: password,
      E2E_PFX_SCRIPT: certificateScript,
      E2E_PFX_RUC: ruc,
      E2E_PFX_PATH: outputPath,
    },
  });
  if (result.status !== 0 || !existsSync(outputPath)) {
    throw new Error(
      `Could not create the certificate (${shell}): ${result.stderr || result.stdout}`,
    );
  }

  return outputPath;
}

export function readAsBase64(path) {
  return readFileSync(path).toString('base64');
}

export function removeFile(path) {
  rmSync(path, { force: true });
}
