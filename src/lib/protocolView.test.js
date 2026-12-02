import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveProtocolView } from './protocolView.js';

test('all protocols use the modular design by default', () => {
  assert.equal(resolveProtocolView('', null), 'modular');
  assert.equal(resolveProtocolView('?id=abc', 'otra'), 'modular');
});

test('the URL wins over the stored preference', () => {
  assert.equal(resolveProtocolView('?id=abc&vista=modular', 'clasica'), 'modular');
  assert.equal(resolveProtocolView('?vista=clasica', 'modular'), 'clasica');
  assert.equal(resolveProtocolView('?vista=rara', 'modular'), 'modular');
});

test('an explicit preference remains available and invalid URLs do not reset it', () => {
  assert.equal(resolveProtocolView('?id=abc', 'clasica'), 'clasica');
  assert.equal(resolveProtocolView('?vista=rara', 'clasica'), 'clasica');
  assert.equal(resolveProtocolView('?id=otro', 'modular'), 'modular');
});
