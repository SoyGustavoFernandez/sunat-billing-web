import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expectOutcome, pollFinal } from './settle.mjs';

const finals = new Set(['Accepted', 'Rejected']);
const options = {
  api: 'http://api',
  apiKey: 'k',
  path: '/d/1',
  finals,
  label: 'document x',
  intervalMs: 1,
};

// Fake http client that answers in sequence and repeats the last answer
function sequence(...answers) {
  const calls = [];
  const http = (api, path, init) => {
    calls.push({ api, path, init });
    const answer = answers[Math.min(calls.length - 1, answers.length - 1)];
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  };
  return { http, calls };
}

const answer = (status, json, text = '') => ({ status, json, text });

test('pollFinal_StatusBecomesFinal_ReturnsItAfterPolling', { timeout: 5000 }, async () => {
  const { http, calls } = sequence(
    answer(200, { status: 'Pending' }),
    answer(200, { status: 'Accepted', fullNumber: 'F001-1' }),
  );
  const result = await pollFinal({ ...options, timeoutMs: 5000, http });
  assert.equal(result.status, 'Accepted');
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].init, { headers: { 'X-Api-Key': 'k' } });
  assert.equal(calls[0].path, '/d/1');
});

test('pollFinal_NeverSettles_ThrowsSunatBetaMessageWithLastStatus', { timeout: 5000 }, async () => {
  // After 100 polls the fake answers with a server error, so a loop that never expires fails fast instead of hanging
  const pending = sequence(answer(200, { status: 'Sending' }));
  let polls = 0;
  const http = (...args) => {
    polls += 1;
    return polls > 100
      ? Promise.resolve(answer(500, null, 'polling did not stop'))
      : pending.http(...args);
  };
  await assert.rejects(
    pollFinal({ ...options, timeoutMs: 20, http }),
    (error) =>
      error.message.includes('SUNAT Beta did not answer for document x') &&
      error.message.includes('last status: Sending') &&
      error.message.includes('not at fault'),
  );
});

test(
  'pollFinal_ApiAnswersServerError_ThrowsApiFailureNotSunatMessage',
  { timeout: 5000 },
  async () => {
    const { http } = sequence(answer(500, null, 'boom'));
    await assert.rejects(
      pollFinal({ ...options, timeoutMs: 5000, http }),
      (error) =>
        error.message === 'The API failed while polling document x: HTTP 500 boom' &&
        !error.message.includes('SUNAT Beta'),
    );
  },
);

test('pollFinal_ApiAnswersNotFound_ThrowsApiFailure', { timeout: 5000 }, async () => {
  const { http } = sequence(answer(404, null, 'missing'));
  await assert.rejects(pollFinal({ ...options, timeoutMs: 5000, http }), /HTTP 404 missing/);
});

test('pollFinal_NetworkError_ThrowsApiFailureWithTheCause', { timeout: 5000 }, async () => {
  const { http } = sequence(new Error('connect ECONNREFUSED'));
  await assert.rejects(
    pollFinal({ ...options, timeoutMs: 5000, http }),
    (error) =>
      error.message.includes('The API failed while polling document x: HTTP 0') &&
      error.message.includes('ECONNREFUSED'),
  );
});

test('expectOutcome_ExpectedStatus_DoesNotThrow', () => {
  assert.doesNotThrow(() => {
    expectOutcome({ externalId: 'a', status: 'Accepted', sunatCode: '0' }, 'Accepted');
  });
});

test('expectOutcome_RejectedWithExpectedCode_DoesNotThrow', () => {
  assert.doesNotThrow(() => {
    expectOutcome({ externalId: 'a', status: 'Rejected', sunatCode: 2936 }, 'Rejected', '2936');
  });
});

test('expectOutcome_UnexpectedStatus_ThrowsNamingDocumentAndBothStates', () => {
  assert.throws(
    () => {
      expectOutcome({ externalId: 'e2e-x', status: 'Rejected', sunatCode: '2936' }, 'Accepted');
    },
    (error) =>
      error.message.includes('answered Rejected (code 2936) for e2e-x') &&
      error.message.includes('expect Accepted') &&
      error.message.includes('before suspecting the portal'),
  );
});

test('expectOutcome_RightStatusWrongCode_Throws', () => {
  assert.throws(() => {
    expectOutcome({ externalId: 'a', status: 'Rejected', sunatCode: '0100' }, 'Rejected', '2936');
  }, /with code 2936/);
});
