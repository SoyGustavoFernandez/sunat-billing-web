// Secret scanner: no arguments scans the staged changes, two revisions scan what changes between them
import { execFileSync } from 'node:child_process';
import { findSecret, isForbiddenFile } from './lib/secret-rules.mjs';

const args = process.argv.slice(2);
if (args.length !== 0 && args.length !== 2) {
  console.error('Usage: detect-secrets.mjs [<from-revision> <to-revision>]');
  process.exit(2);
}

const range = args.length === 0 ? ['--cached'] : args;

// A failing git must fail the scan instead of leaving nothing to check
function git(extra) {
  try {
    return execFileSync(
      'git',
      ['-c', 'core.quotepath=false', 'diff', ...range, '--diff-filter=ACMRT', ...extra, '--'],
      { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
    );
  } catch {
    console.error('[Secret Scanner] Could not read the diff, nothing was scanned');
    process.exit(2);
  }
}

// Only the place and the rule are reported, not a single character of the line reaches the terminal
const findings = git(['--name-only', '-z'])
  .split('\0')
  .filter((file) => file !== '' && isForbiddenFile(file))
  .map((file) => ({ place: file, rule: 'forbidden-file' }));

// Binary looking files are read as text and without NUL bytes, so UTF-16 content is scanned too
const diff = git([
  '-U0',
  '--text',
  '--no-textconv',
  '--no-color',
  '--no-ext-diff',
  '--src-prefix=a/',
  '--dst-prefix=b/',
]).replaceAll('\0', '');

let file = '';
let lineNumber = 0;
let header = false;
for (const raw of diff.split('\n')) {
  if (raw.startsWith('diff --git ')) {
    header = true;
  } else if (header && raw.startsWith('+++ ')) {
    file = raw.slice(6).replace(/\t$/, '');
  } else if (raw.startsWith('@@ ')) {
    header = false;
    lineNumber = Number(/ \+(\d+)/.exec(raw)?.[1] ?? 0);
  } else if (!header && raw.startsWith('+')) {
    const rule = findSecret(file, raw.slice(1).replace(/\r$/, ''));
    if (rule !== null) {
      findings.push({ place: `${file}:${lineNumber}`, rule });
    }

    lineNumber += 1;
  }
}

if (findings.length > 0) {
  for (const { place, rule } of findings) {
    console.error(`[Secret Scanner] POTENTIAL SECRET in ${place} (rule: ${rule})`);
  }

  console.error('[Secret Scanner] BLOCKED: remove the secrets before committing or pushing.');
  process.exit(1);
}

console.log('[Secret Scanner] No secrets detected.');
