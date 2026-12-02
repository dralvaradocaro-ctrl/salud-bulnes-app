import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ADVISOR_DUTIES, DUTY_GROUPS, DUTY_SOURCES, FO_FLOW } from './pscvDuties.js';
import { RECURRENCES } from './pscvTasks.js';

test('every duty cites a known source, sits in a known group and has a valid recurrence', () => {
  const groups = DUTY_GROUPS.map(group => group.id);
  const keys = new Set();
  for (const duty of ADVISOR_DUTIES) {
    assert.ok(!keys.has(duty.key), `clave repetida ${duty.key}`); keys.add(duty.key);
    assert.ok(groups.includes(duty.group), duty.key);
    assert.ok(duty.sources.length > 0 && duty.sources.every(([doc]) => DUTY_SOURCES[doc]), duty.key);
    if (duty.recurrence) assert.ok(RECURRENCES[duty.recurrence], duty.key);
    else assert.equal(duty.group, 'case', duty.key);
  }
  assert.ok(DUTY_SOURCES[FO_FLOW.source]);
});
