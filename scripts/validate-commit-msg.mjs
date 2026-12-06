// Usage: validate-commit-msg.mjs [--hook] <message-file>, or --range <from> <to> to check existing commits
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { SCOPES, TYPES, commitMessageProblems } from './lib/commit-message.mjs';

const args = process.argv.slice(2);
const hook = args[0] === '--hook';
if (hook) {
  args.shift();
}

// Git sets GIT_EDITOR=: for its hooks when no editor takes part, then lines starting with # are kept
const fromEditor = hook && process.env.GIT_EDITOR !== ':';

function messages() {
  if (args[0] === '--range' && args.length === 3) {
    const range = `${args[1]}..${args[2]}`;
    const log = execFileSync('git', ['log', '--no-merges', '-z', '--format=%B', range], {
      encoding: 'utf8',
    });
    return log.split('\0').filter((message) => message.trim() !== '');
  }

  if (args.length !== 1) {
    console.error('Usage: validate-commit-msg.mjs [--hook] <message-file> | --range <from> <to>');
    process.exit(2);
  }

  return [readFileSync(args[0], 'utf8')];
}

let failed = false;
for (const message of messages()) {
  const problems = commitMessageProblems(message, { fromEditor });
  if (problems.length > 0) {
    failed = true;
    console.error(`ERROR: mensaje de commit inválido: ${message.split('\n')[0]}`);
    for (const problem of problems) {
      console.error(`  - ${problem}`);
    }
  }
}

if (failed) {
  console.error(`Tipos válidos: ${TYPES.join(', ')}`);
  console.error(`Alcances válidos: ${SCOPES.join(', ')}`);
  process.exit(1);
}
