import test from 'node:test';
import assert from 'node:assert/strict';
import { crearPlantillaCertificado, adaptarSexoPlantilla } from '../src/lib/certificadoPlantillas.js';
import { textoCertificado } from '../src/lib/certificadoFormato.js';

test('plantilla de patologías con género y lista editable', () => {
  for (const [sexo, frase] of [
    ['', 'el/la paciente individualizado/a se encuentra adscrito/a'],
    ['femenino', 'la paciente individualizada se encuentra adscrita'],
    ['masculino', 'el paciente individualizado se encuentra adscrito'],
  ]) {
    const formato = crearPlantillaCertificado('patologias', sexo);
    assert.ok(textoCertificado(formato).includes(frase));
    assert.ok(textoCertificado(formato).includes('ficha clínica RAYEN:'));
    assert.ok(formato.ops.some(op => op.attributes?.list === 'bullet'));
  }
});

test('cambiar sexo preserva diagnósticos y estilos con la frase repartida en varios segmentos', () => {
  const original = { ops: [
    { insert: 'El médico que suscribe certifica que el paciente ' },
    { insert: 'individualizado', attributes: { bold: true } },
    { insert: ' se encuentra adscrito al Hospital.\n' },
    { insert: 'Diagnóstico editado', attributes: { italic: true } },
    { insert: '\n', attributes: { list: 'bullet' } },
  ] };
  const copia = JSON.stringify(original);
  const femenino = adaptarSexoPlantilla(original, 'femenino');
  assert.ok(textoCertificado(femenino).includes('la paciente individualizada se encuentra adscrita al Hospital.'));
  assert.deepEqual(femenino.ops.slice(-2), original.ops.slice(-2));
  const neutro = adaptarSexoPlantilla(femenino, '');
  assert.ok(textoCertificado(neutro).includes('el/la paciente individualizado/a se encuentra adscrito/a'));
  const masculino = adaptarSexoPlantilla(neutro, 'masculino');
  assert.equal(textoCertificado(masculino), textoCertificado(original));
  assert.equal(JSON.stringify(original), copia);
});

test('respeta una introducción reescrita manualmente', () => {
  const formato = { ops: [{ insert: 'Texto personalizado.\n' }] };
  assert.deepEqual(adaptarSexoPlantilla(formato, 'femenino'), formato);
});

test('justificaciones escolares con y sin diagnóstico conservan los datos al cambiar sexo', () => {
  for (const id of ['escolar-atencion', 'escolar-diagnostico']) {
    const plantilla = crearPlantillaCertificado(id, '');
    const texto = textoCertificado(plantilla);
    assert.ok(texto.includes('[Fecha de atención]'));
    assert.ok(texto.includes('[Hora de atención]'));
    assert.ok(texto.includes('[Nombre del establecimiento educacional]'));
    assert.equal(texto.includes('diagnóstico'), id === 'escolar-diagnostico');
    const editado = { ops: plantilla.ops.map(op => ({ ...op, insert: op.insert
      .replace('[Fecha de atención]', '22/12/2026')
      .replace('[Hora de atención]', '10:30')
      .replace('[Nombre del establecimiento educacional]', 'Liceo de prueba')
      .replace('[Escribir diagnóstico]', 'Diagnóstico de prueba') })) };
    for (const [sexo, frase] of [
      ['femenino', 'la paciente individualizada fue atendida'],
      ['masculino', 'el paciente individualizado fue atendido'],
      ['', 'el/la paciente individualizado/a fue atendido/a'],
    ]) {
      const actualizado = textoCertificado(adaptarSexoPlantilla(editado, sexo));
      assert.ok(actualizado.includes(frase));
      assert.ok(actualizado.includes('22/12/2026, a las 10:30 horas'));
      assert.ok(actualizado.includes('Liceo de prueba'));
      assert.equal(actualizado.includes('Diagnóstico de prueba'), id === 'escolar-diagnostico');
    }
  }
});
