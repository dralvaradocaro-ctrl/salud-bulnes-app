import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMdrd, requestTimestamp } from '../src/lib/restrictedAntimicrobialForm.js';

test('MDRD uses sex, age and creatinine, including comma decimals', () => {
  assert.equal(calculateMdrd('1', '50', 'M'), 79.1);
  assert.equal(calculateMdrd('1', '50', 'F'), 58.7);
  assert.equal(calculateMdrd('1,0', '50', 'F'), 58.7);
  assert.ok(calculateMdrd('2', '50', 'M') < calculateMdrd('1', '50', 'M'));
});
test('MDRD does not invent results for missing, invalid or pediatric data', () => {
  for (const args of [['', 50, 'M'], [0, 50, 'M'], [-1, 50, 'F'], [1, '', 'F'], [1, 17, 'F'], [1, 50, ''], ['1abc', 50, 'M'], [Infinity, 50, 'M']]) assert.equal(calculateMdrd(...args), null);
});
test('request time uses Chile date across UTC midnight and DST', () => {
  assert.deepEqual(requestTimestamp(new Date('2026-12-15T01:30:00Z')), { fecha: '2026-12-14', hora: '22:30' });
  assert.deepEqual(requestTimestamp(new Date('2026-06-15T03:30:00Z')), { fecha: '2026-06-14', hora: '23:30' });
});
