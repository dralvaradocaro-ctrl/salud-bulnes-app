import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildInsights, dueLabel, nextOccurrence, parseQuickTask, readJson, sortPending } from './pscvTasks.js';

const now = new Date(2026, 10, 9); // 9 nov 2026

test('quick add detects dates in the text and removes them from the title', () => {
  assert.deepEqual(parseQuickTask('Revisar nómina DM2 30/11', now), { title: 'Revisar nómina DM2', date: '2026-11-30', recurrence: '' });
  assert.deepEqual(parseQuickTask('Enviar informe mañana', now), { title: 'Enviar informe', date: '2026-11-10', recurrence: '' });
  assert.deepEqual(parseQuickTask('Coordinar operativo en 5 días', now), { title: 'Coordinar operativo', date: '2026-11-14', recurrence: '' });
  assert.deepEqual(parseQuickTask('Cierre REM 05/01', now), { title: 'Cierre REM', date: '2027-01-05', recurrence: '' });
  assert.deepEqual(parseQuickTask('Llamar a farmacia', now), { title: 'Llamar a farmacia', date: '', recurrence: '' });
  assert.equal(parseQuickTask('Fecha imposible 31/02', now).date, '');
});

test('pending tasks: overdue first, then by date, undated last', () => {
  const order = sortPending([{ title: 'sin fecha' }, { title: 'luego', item_date: '2026-12-01' }, { title: 'vencida', item_date: '2026-11-01' }, { title: 'hoy', item_date: '2026-11-09' }], now);
  assert.deepEqual(order.map(t => t.title), ['vencida', 'hoy', 'luego', 'sin fecha']);
});

test('due labels', () => {
  assert.equal(dueLabel('2026-11-08', now).tone, 'overdue');
  assert.equal(dueLabel('2026-11-09', now).text, 'Hoy');
  assert.equal(dueLabel('2026-11-12', now).text, 'En 3 días');
  assert.equal(dueLabel('', now), null);
});

test('structured details accept legacy plain text', () => {
  assert.deepEqual(readJson('{"quote":"a","text":"b"}', { quote: '', text: '' }), { quote: 'a', text: 'b' });
  assert.deepEqual(readJson('nota antigua', { quote: '', text: '' }), { quote: '', text: 'nota antigua' });
});

test('recurrence is detected in the text and the next date never lands in the past', () => {
  assert.deepEqual(parseQuickTask('Revisar fondos de ojo cada mes 30/11', now), { title: 'Revisar fondos de ojo', date: '2026-11-30', recurrence: 'monthly' });
  assert.equal(parseQuickTask('Reunión de equipo semanal', now).recurrence, 'weekly');
  assert.equal(nextOccurrence('2026-11-30', 'monthly', now), '2026-12-30');
  assert.equal(nextOccurrence('2026-01-31', 'monthly', now), '2026-11-30');
  assert.equal(nextOccurrence('', 'weekly', now), '2026-11-16');
  assert.equal(nextOccurrence('2026-11-09', 'quarterly', now), '2027-02-09');
  assert.equal(nextOccurrence('2026-11-09', 'bimonthly', now), '2027-01-09');
  assert.equal(parseQuickTask('Reunión de sector semestral', now).recurrence, 'semiannual');
  assert.equal(nextOccurrence('2026-11-09', '', now), '');
});

test('insights flag overdue, due today, meetings without minutes and loose agreements', () => {
  const items = [
    { kind: 'task', title: 'A', item_date: '2026-11-01', done: false },
    { kind: 'task', title: 'B', item_date: '2026-11-09', done: false },
    { kind: 'task', title: 'C', done: false, created_at: '2026-10-01T00:00:00Z' },
    { kind: 'meeting', title: 'R1', item_date: '2026-11-02', details: '{"notes":"","agreements":[]}' },
    { kind: 'meeting', title: 'R2', item_date: '2026-11-05', details: '{"notes":"ok","agreements":[{"text":"x","taskId":""}]}' },
    { kind: 'task', title: 'Z', item_date: '2026-11-01', done: false, archived: true },
  ];
  const ids = buildInsights(items, now).alerts.map(alert => alert.id);
  assert.deepEqual(ids, ['overdue', 'today', 'no-minutes', 'agreements', 'stale']);
  assert.equal(buildInsights([], now).allClear, true);
});
