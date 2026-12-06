import test from 'node:test';
import assert from 'node:assert/strict';
import { ayudaImc, referenciaImc } from './nrsImc.js';
test('talla sola muestra límite sin inventar una respuesta', () => {
  const r = ayudaImc('', '170');
  assert.ok(Math.abs(r.limite - 59.245) < 1e-10);
  assert.equal(r.imc, null);
  assert.equal(r.bajoLimite, null);
});
test('no redondea antes de responder cerca del corte', () => {
  assert.equal(ayudaImc('59,2', '170').bajoLimite, true);
  assert.equal(ayudaImc('59.3', '1,70').bajoLimite, false);
  assert.equal(ayudaImc('82', '200').bajoLimite, false);
  assert.equal(ayudaImc('81.99', '200').bajoLimite, true);
});
test('rechaza datos inválidos y admite metros y centímetros', () => {
  for (const v of ['', '0', '-1', 'Infinity', '68kg']) assert.equal(ayudaImc(v, '170').imc, null);
  assert.equal(ayudaImc('68', '0').bajoLimite, null);
  assert.deepEqual(ayudaImc('68', '170'), ayudaImc('68', '1,70'));
});

test('referencia bidireccional sin redondeos acumulados', () => {
  const porTalla = referenciaImc('talla', '170');
  assert.ok(Math.abs(porTalla.peso - 59.245) < 1e-10);
  assert.deepEqual(porTalla, referenciaImc('talla', '1,70'));
  const porPeso = referenciaImc('peso', String(porTalla.peso));
  assert.ok(Math.abs(porPeso.talla - 170) < 1e-10);
  assert.deepEqual(referenciaImc('peso', '82'), { peso: 82, talla: 200 });
  for (const v of ['', '0', '-10', 'abc', 'Infinity']) assert.equal(referenciaImc('peso', v), null);
});
