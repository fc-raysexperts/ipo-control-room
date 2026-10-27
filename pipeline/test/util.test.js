import test from 'node:test';
import assert from 'node:assert/strict';
import { pacificDate, nextPacificReset, istString } from '../lib/util.js';

test('Pacific date follows Google quota day, including the November clock change', () => {
  assert.equal(pacificDate(Date.parse('2026-10-26T06:59:00Z')), '2026-10-25'); // before 00:00 PDT
  assert.equal(pacificDate(Date.parse('2026-10-26T07:01:00Z')), '2026-10-26'); // just after midnight PDT
  assert.equal(pacificDate(Date.parse('2026-11-02T07:59:00Z')), '2026-11-01'); // PST: midnight is 08:00Z
  assert.equal(pacificDate(Date.parse('2026-11-02T08:01:00Z')), '2026-11-02');
});

test('next reset is 12:30 pm IST in summer time and 1:30 pm IST in winter time', () => {
  const summer = nextPacificReset(Date.parse('2026-10-26T08:30:00Z'));
  assert.equal(new Date(summer).toISOString().slice(0, 16), '2026-10-27T07:00');
  assert.match(istString(summer), /12:30 IST$/);
  const winter = nextPacificReset(Date.parse('2026-11-10T08:30:00Z'));
  assert.equal(new Date(winter).toISOString().slice(0, 16), '2026-11-11T08:00');
  assert.match(istString(winter), /13:30 IST$/);
});
