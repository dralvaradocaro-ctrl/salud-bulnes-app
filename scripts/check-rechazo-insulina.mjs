import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
const server = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
const originalFetch = globalThis.fetch;
try {
  const { validarRechazo, buildRechazoInsulinaPdf, textoConstancia, farmacosRechazo } = await server.ssrLoadModule('/src/lib/rechazoInsulina.js');
  const d = {
    paciente: 'Usuario de prueba', rut: '12.345.678-5', fecha: '2026-12-04', fechaHba1c: '2026-11-15', hba1c: '10',
    motivo: 'control metabólico insuficiente', otroMotivo: '', confirmado: true, ordenCargada: true,
    medico: { nombre: 'Médico de prueba', rut: '12.345.678-5', titulo: 'Médico Cirujano' },
    metformina: true, metforminaMg: '850', metforminaPauta: '850 mg cada 12 horas',
    vilda: true, vildaPauta: '50 mg cada 24 horas', dapa: false, dapaPauta: '10 mg cada 24 horas', dapaTipo: 'inicio',
  };
  assert.deepEqual(validarRechazo(d), []);
  assert.ok(validarRechazo({ ...d, confirmado: false }).length);
  assert.ok(validarRechazo({ ...d, fechaHba1c: '2027-01-01' }).length);
  assert.ok(validarRechazo({ ...d, dapa: true }).some(e => e.includes('dapagliflozina')));
  assert.deepEqual(validarRechazo({ ...d, dapa: true, dapaTipo: 'continuidad' }), []);
  assert.deepEqual(validarRechazo({ ...d, dapa: true, hba1c: '9.9' }), []);
  assert.ok(!farmacosRechazo(d).join(' ').includes('Dapagliflozina'));
  assert.ok(textoConstancia(d).includes('15 de noviembre de 2026'));
  globalThis.fetch = async path => new Response(await readFile(new URL('../public' + path, import.meta.url)));
  const pdf = await buildRechazoInsulinaPdf(d);
  assert.ok(pdf.output().includes('850 mg cada 12 horas'));
  assert.ok(!pdf.output().includes('[X]'));
  assert.equal((pdf.output().match(/\[   \]/g) || []).length, 6);
  assert.ok(!pdf.output().includes('se completan a mano'));
  assert.ok(pdf.output().includes('Firma del usuario:'));
  assert.ok(pdf.output().includes('Orden de laboratorio cargada'));
  const sinOrden = await buildRechazoInsulinaPdf({ ...d, ordenCargada: false });
  assert.ok(!sinOrden.output().includes('Orden de laboratorio cargada'));
  const largo = await buildRechazoInsulinaPdf({ ...d, otroMotivo: 'Antecedente extenso de prueba. '.repeat(400) });
  assert.ok(largo.getNumberOfPages() > pdf.getNumberOfPages());
  globalThis.fetch = async () => new Response('', { status: 404 });
  await assert.rejects(buildRechazoInsulinaPdf(d), /logo/);
  console.log('OK: validaciones, corte HbA1c, inicio/continuidad, logo, orden confirmada y paginación. PDF habitual:', pdf.getNumberOfPages(), 'páginas.');
} finally { globalThis.fetch = originalFetch; await server.close(); }
