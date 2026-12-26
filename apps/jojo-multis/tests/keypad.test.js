import test from 'node:test';
import assert from 'node:assert/strict';

import {
  appendDigit,
  backspaceDigit,
  evaluateKeypadInput,
  submitKeypadInput
} from '../src/js/keypad.js';

test('appendDigit adds valid digits, ignores leading zero and non-digits, and respects max length', () => {
  // Leading 0 ignored on empty buffer (all 2..10 products >= 4)
  assert.equal(appendDigit('', '0', 56), '');
  assert.equal(appendDigit('', 'x', 56), '');

  // Normal digits up to expected answer length
  assert.equal(appendDigit('', '5', 56), '5');
  assert.equal(appendDigit('5', '0', 50), '50');
  assert.equal(appendDigit('56', '7', 56), '56'); // capped at length 2

  // 3-digit answer (10 x 10 = 100)
  assert.equal(appendDigit('10', '0', 100), '100');
  assert.equal(appendDigit('100', '5', 100), '100');
});

test('backspaceDigit removes last character safely', () => {
  assert.equal(backspaceDigit(''), '');
  assert.equal(backspaceDigit('5'), '');
  assert.equal(backspaceDigit('56'), '5');
  assert.equal(backspaceDigit('100'), '10');
});

test('evaluateKeypadInput auto-submits when buffer length matches expected answer length', () => {
  // 1-digit answer: 2 x 2 = 4
  assert.deepEqual(evaluateKeypadInput('', 4), { status: 'typing', value: '' });
  assert.deepEqual(evaluateKeypadInput('4', 4), { status: 'correct', value: 4 });
  assert.deepEqual(evaluateKeypadInput('6', 4), { status: 'wrong', value: 6 });

  // 2-digit answer: 7 x 8 = 56
  assert.deepEqual(evaluateKeypadInput('5', 56), { status: 'typing', value: '5' });
  assert.deepEqual(evaluateKeypadInput('56', 56), { status: 'correct', value: 56 });
  assert.deepEqual(evaluateKeypadInput('54', 56), { status: 'wrong', value: 54 });

  // 3-digit answer: 10 x 10 = 100
  assert.deepEqual(evaluateKeypadInput('1', 100), { status: 'typing', value: '1' });
  assert.deepEqual(evaluateKeypadInput('10', 100), { status: 'typing', value: '10' });
  assert.deepEqual(evaluateKeypadInput('100', 100), { status: 'correct', value: 100 });
  assert.deepEqual(evaluateKeypadInput('101', 100), { status: 'wrong', value: 101 });
});

test('submitKeypadInput grades partial non-empty buffers and rejects empty buffers', () => {
  assert.deepEqual(submitKeypadInput('', 100), { status: 'empty', value: '' });
  assert.deepEqual(submitKeypadInput('90', 100), { status: 'wrong', value: 90 });
  assert.deepEqual(submitKeypadInput('56', 56), { status: 'correct', value: 56 });
});
