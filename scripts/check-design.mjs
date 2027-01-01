// Design rules of the portal: no gradients anywhere and readable contrast on every colour pair
import { readFileSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contrastRatio } from './lib/contrast.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const SCANNED = new Set(['.scss', '.css', '.html', '.ts', '.svg']);

// Text pairs need 4.5:1, borders and focus marks need 3:1 (WCAG 2.2 AA)
const TEXT_PAIRS = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text', 'surface-alt'],
  ['text', 'accent-soft'],
  ['text-muted', 'bg'],
  ['text-muted', 'surface'],
  ['text-muted', 'surface-alt'],
  ['on-accent', 'accent-strong'],
  ['on-accent', 'accent-hover'],
  ['accent-text', 'surface'],
  ['accent-text', 'bg'],
  ['accent-text', 'accent-soft'],
  ['on-success', 'success-strong'],
  ['success-text', 'success-soft'],
  ['success-text', 'surface'],
  ['on-critical', 'critical'],
  ['critical-text', 'surface'],
  ['critical-text', 'bg'],
  ['critical-text', 'critical-soft'],
  ['on-warning', 'warning'],
  ['warning-text', 'warning-soft'],
  ['warning-text', 'surface'],
  ['info-text', 'info-soft'],
];
const MARK_PAIRS = [
  ['accent', 'surface'],
  ['accent', 'bg'],
  ['success', 'surface'],
  ['border-strong', 'surface'],
  ['border-strong', 'bg'],
  ['focus-on-critical', 'critical'],
];

function filesUnder(folder) {
  return readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && SCANNED.has(extname(entry.name)))
    .map((entry) => join(entry.parentPath, entry.name));
}

const problems = [];

for (const file of [...filesUnder(join(root, 'src')), ...filesUnder(join(root, 'public'))]) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      if (/gradient\s*\(|<(linear|radial)Gradient/i.test(line)) {
        problems.push(`${file}:${index + 1}: gradients are not allowed, use solid colours`);
      }
    });
}

const tokens = readFileSync(join(root, 'src', 'styles', '_tokens.scss'), 'utf8');
const colors = Object.fromEntries(
  [...tokens.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((match) => [
    match[1],
    match[2],
  ]),
);

for (const [pairs, minimum] of [
  [TEXT_PAIRS, 4.5],
  [MARK_PAIRS, 3],
]) {
  for (const [foreground, background] of pairs) {
    if (!colors[foreground] || !colors[background]) {
      problems.push(`Missing colour token: ${foreground} or ${background}`);
      continue;
    }

    const ratio = contrastRatio(colors[foreground], colors[background]);
    if (ratio < minimum) {
      problems.push(
        `Contrast ${ratio.toFixed(2)}:1 of ${foreground} on ${background} is below ${minimum}:1`,
      );
    }
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}

console.log(`Design check passed: ${TEXT_PAIRS.length + MARK_PAIRS.length} colour pairs verified.`);
