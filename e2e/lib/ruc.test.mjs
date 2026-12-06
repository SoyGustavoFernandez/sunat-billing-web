import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isValidRuc, rucCheckDigit, syntheticRuc } from './ruc.mjs';

test('rucCheckDigit_KnownNumbers_ReturnsSunatDigit', () => {
  assert.equal(rucCheckDigit('2000000000'), 1);
  assert.equal(rucCheckDigit('2012345678'), 6);
});

test('isValidRuc_WrongDigitOrLength_ReturnsFalse', () => {
  assert.equal(isValidRuc('20000000001'), true);
  assert.equal(isValidRuc('20000000002'), false);
  assert.equal(isValidRuc('2000000000'), false);
  assert.equal(isValidRuc('2000000000a'), false);
});

test('syntheticRuc_ManyCalls_AlwaysValidAndDistinct', () => {
  const taken = [];
  for (let index = 0; index < 200; index += 1) {
    const ruc = syntheticRuc(taken);
    assert.equal(isValidRuc(ruc), true);
    assert.equal(ruc.startsWith('20000'), true);
    assert.equal(taken.includes(ruc), false);
    taken.push(ruc);
  }
});
