import assert from 'node:assert/strict';
import test from 'node:test';
import { commitMessageProblems } from './lib/commit-message.mjs';

test('commitMessageProblems_ValidMessages_AreAccepted', () => {
  for (const message of [
    'feat(core): add platform key interceptor\n',
    'build(deps): bump angular to 22.3\r\n',
  ]) {
    assert.deepEqual(commitMessageProblems(message), [], message);
  }
});

test('commitMessageProblems_CommentLines_AreIgnoredOnlyForEditorSessions', () => {
  const template = 'chore(init): scaffold the portal\n\n# Please enter the commit message\n';
  assert.deepEqual(commitMessageProblems(template, { fromEditor: true }), []);
  assert.notDeepEqual(commitMessageProblems(template), []);

  const sneaky = 'chore(init): x\n\n# body\n\n#Co-Authored-By: A <a@b.test>\n';
  assert.notDeepEqual(commitMessageProblems(sneaky), []);
});

test('commitMessageProblems_InvalidMessages_AreRejected', () => {
  for (const message of [
    '',
    'add stuff',
    'feat: add stuff',
    'feat(api): add stuff',
    'wip(core): add stuff',
    'feat(core):add stuff',
    'feat(core): add stuff\n\nWith a body',
    'feat(core): add stuff\n\nCo-Authored-By: Someone <someone@example.test>',
    'feat(core): agrega el interceptor',
    'fix(core): corrección del inicio de sesión',
    `feat(core): ${'a'.repeat(100)}`,
  ]) {
    assert.notDeepEqual(commitMessageProblems(message), [], message);
  }
});
