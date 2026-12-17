import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNightWindow, getWindowKey } from '../src/lib/themeSchedule.js';

const at = (hour, minute) => new Date(2026, 11, 17, hour, minute);

test('automatic dark mode runs from 02:30 inclusive until 06:30 exclusive', () => {
  for (const [hour, minute, expected] of [[0, 0, false], [2, 29, false], [2, 30, true], [6, 29, true], [6, 30, false], [23, 59, false]]) {
    assert.equal(isNightWindow(at(hour, minute)), expected, `${hour}:${minute}`);
  }
});

test('manual choices expire at both boundaries and cannot revive after the night', () => {
  assert.equal(getWindowKey(at(3, 0)), getWindowKey(at(6, 0)));
  assert.notEqual(getWindowKey(at(2, 29)), getWindowKey(at(2, 30)));
  assert.notEqual(getWindowKey(at(6, 29)), getWindowKey(at(6, 30)));
  assert.notEqual(getWindowKey(at(1, 0)), getWindowKey(at(7, 0)));
  assert.notEqual(getWindowKey(at(7, 0)), getWindowKey(new Date(2026, 11, 18, 7, 0)));
});
