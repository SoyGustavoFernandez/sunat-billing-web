// End to end checks of the commit hook and of the CI script against throwaway repositories
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const scripts = dirname(fileURLToPath(import.meta.url));
const root = dirname(scripts);
const forwardSlashes = (path) => path.replaceAll('\\', '/');
const node = forwardSlashes(process.execPath);

// Without GIT_ variables nothing here can reach the real repository, even from inside a hook
function cleanEnvironment() {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
  );
  const pathName = Object.keys(env).find((name) => name.toUpperCase() === 'PATH') ?? 'PATH';
  env[pathName] = `${dirname(process.execPath)}${delimiter}${env[pathName] ?? ''}`;
  return env;
}

// On Windows plain "bash" may be the one of WSL, the one shipped with git is wanted
function bash() {
  if (process.platform !== 'win32') {
    return 'bash';
  }

  const execPath = execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim();
  return join(execPath, '..', '..', '..', 'bin', 'bash.exe');
}

function withRepository(run) {
  const folder = mkdtempSync(join(tmpdir(), 'hook-check-'));
  const env = cleanEnvironment();
  const git = (args, extra = {}) =>
    spawnSync('git', args, { cwd: folder, env: { ...env, ...extra }, encoding: 'utf8' });
  const must = (...args) => {
    const result = git(args);
    assert.equal(result.status, 0, `git ${args.join(' ')}: ${result.stderr}`);
    return result.stdout.trim();
  };

  try {
    must('init', '-q', '-b', 'main');
    for (const [name, value] of [
      ['user.name', 'Hook Test'],
      ['user.email', 'hook-test@example.test'],
      ['commit.gpgsign', 'false'],
      ['core.autocrlf', 'false'],
      ['core.hooksPath', '.git/hooks'],
    ]) {
      must('config', name, value);
    }

    run({ folder, env, git, must });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const SNEAKY = ['-m', 'chore(init): x', '-m', '# body', '-m', '#Co-Authored-By: A <a@b.test>'];

test('commitHook_CommentLinesWithoutEditor_AreNotIgnored', () => {
  assert.match(readFileSync(join(root, '.husky', 'commit-msg'), 'utf8'), /--hook "\$1"/);

  withRepository(({ folder, git, must }) => {
    const hook = join(folder, '.git', 'hooks', 'commit-msg');
    const validator = forwardSlashes(join(scripts, 'validate-commit-msg.mjs'));
    writeFileSync(hook, `#!/bin/sh\n"${node}" "${validator}" --hook "$1"\n`);
    chmodSync(hook, 0o755);

    const sneaky = git(['commit', '--allow-empty', ...SNEAKY]);
    assert.notEqual(sneaky.status, 0);
    assert.match(sneaky.stderr, /Co-Authored-By/);

    // With an editor the template comments are removed by git, so the hook skips them too
    const editor = join(folder, '.git', 'editor.mjs');
    writeFileSync(
      editor,
      "import { writeFileSync } from 'node:fs';\n" +
        'writeFileSync(process.argv.at(-1), process.env.NEW_MESSAGE);\n',
    );
    const commitWithEditor = (message) =>
      git(['commit', '--allow-empty'], {
        GIT_EDITOR: `"${node}" "${forwardSlashes(editor)}"`,
        NEW_MESSAGE: message,
      });
    assert.notEqual(commitWithEditor('chore(init): x\n\nA body\n').status, 0);
    const accepted = commitWithEditor('chore(init): x\n\n# Please enter the commit message\n');
    assert.equal(accepted.status, 0, accepted.stderr);
    assert.equal(must('log', '-1', '--format=%B'), 'chore(init): x');
  });
});

test('checkCommits_MergeCommits_AreScannedForSecretsAndSkippedForMessages', () => {
  withRepository(({ folder, env, must }) => {
    cpSync(scripts, join(folder, 'scripts'), { recursive: true });
    const commit = (file, content, message) => {
      writeFileSync(join(folder, file), content);
      must('add', file);
      must('commit', '-q', '-m', message);
    };

    commit('base.txt', 'base\n', 'chore(init): base');
    const base = must('rev-parse', 'HEAD');
    must('checkout', '-q', '-b', 'side');
    commit('side.txt', 'side\n', 'feat(core): side work');
    must('checkout', '-q', 'main');
    commit('main.txt', 'main\n', 'feat(core): main work');
    must('merge', '-q', '--no-ff', '--no-commit', 'side');
    const planted = "const pa~ssword = 'Zq9-planted-in-the-merge';\n".replace('~', '');
    commit('merge.ts', planted, "Merge branch 'side'");

    const check = (mode, from = base) =>
      spawnSync(
        bash(),
        [forwardSlashes(join(root, '.github', 'scripts', 'check-commits.sh')), mode],
        {
          cwd: folder,
          env: { ...env, BASE_SHA: from, HEAD_SHA: 'HEAD', RUNNER_TEMP: forwardSlashes(folder) },
          encoding: 'utf8',
        },
      );

    const secrets = check('secrets');
    assert.equal(secrets.status, 1, secrets.stderr);
    assert.match(secrets.stderr, /merge\.ts:1/);
    const messages = check('messages');
    assert.equal(messages.status, 0, messages.stderr);

    // The same sneaky message is rejected by CI even if it skipped the local hook
    const head = must('rev-parse', 'HEAD');
    must('commit', '-q', '--allow-empty', '--no-verify', ...SNEAKY);
    assert.equal(check('messages', head).status, 1);
    assert.equal(check('unknown-mode').status, 2);
  });
});
