import test from 'node:test';
import assert from 'node:assert/strict';
import { nrsWeightScore, nrsBmiScore, nrsFormalTotal, retainHigherNutrition } from './nrsFormal.js';

test('Pérdida de peso: límites y período obligatorio', () => {
  assert.equal(nrsWeightScore(6, ''), null);
  assert.equal(nrsWeightScore(null, '1'), null);
  assert.equal(nrsWeightScore(5, '1'), 0);
  assert.equal(nrsWeightScore(5.01, '1'), 3);
  assert.equal(nrsWeightScore(6, '2'), 2);
  assert.equal(nrsWeightScore(6, '3'), 1);
  assert.equal(nrsWeightScore(15, '3'), 1);
  assert.equal(nrsWeightScore(15.01, '3'), 3);
});
test('IMC formal exige compromiso general y respeta límites', () => {
  assert.equal(nrsBmiScore(17, false), null);
  assert.equal(nrsBmiScore(17, true), 3);
  assert.equal(nrsBmiScore(18.5, true), 2);
  assert.equal(nrsBmiScore(20.5, true), 2);
  assert.equal(nrsBmiScore(20.51, true), null);
  assert.equal(nrsBmiScore(null, true), null);
});
test('No hay total con componentes pendientes; edad añade un punto', () => {
  assert.equal(nrsFormalTotal({nutritionalStatus: 3, diseaseSeverity: null, age: 1}), null);
  assert.equal(nrsFormalTotal({nutritionalStatus: 0, diseaseSeverity: 0, age: null}), null);
  assert.equal(nrsFormalTotal({nutritionalStatus: 0, diseaseSeverity: 0, age: 0}), 0);
  assert.equal(nrsFormalTotal({nutritionalStatus: 2, diseaseSeverity: 0, age: 1}), 3);
  assert.equal(nrsFormalTotal({nutritionalStatus: 3, diseaseSeverity: 3, age: 1}), 7);
});
test('Las ayudas no suman ni reducen un criterio de mayor gravedad', () => {
  assert.equal(retainHigherNutrition(null, 0), 0);
  assert.equal(retainHigherNutrition(3, 1), 3);
  assert.equal(retainHigherNutrition(1, 2), 2);
  assert.equal(retainHigherNutrition(2, null), 2);
});
