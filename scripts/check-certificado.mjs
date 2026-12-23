import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
const server = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async path => new Response(await readFile(new URL(`../public${path}`, import.meta.url)));
  const { buildCertificadoPdf } = await server.ssrLoadModule('/src/lib/certificadoPdf.js');
  const { parrafosCertificado, textoCertificado, escribirFormatoCertificado } = await server.ssrLoadModule('/src/lib/certificadoFormato.js');
  const formato = { ops: [{ insert: 'Texto cursivo', attributes: { italic: true } }, { insert: '\n', attributes: { align: 'center', indent: 2 } }, { insert: 'Texto destacado', attributes: { bold: true, underline: true } }, { insert: '\n', attributes: { align: 'justify' } }] };
  assert.equal(textoCertificado(formato), 'Texto cursivo\nTexto destacado');
  assert.equal(parrafosCertificado(formato)[0].align, 'center');
  assert.equal(parrafosCertificado(formato)[0].indent, 2);
  assert.equal(parrafosCertificado({ ops: [{ insert: { image: 'unsafe' } }, { insert: 'Seguro\n', attributes: { indent: 500, align: 'invalid' } }] })[0].indent, 8);
  const trazos = [];
  let font;
  const fake = { setFont: (_, f) => { font = f; }, setFontSize() {}, getTextWidth: t => t.length * 5, text: (t, x, y) => trazos.push({ t, x, y, font }), setLineWidth() {}, line: (...p) => trazos.push({ line: p }) };
  escribirFormatoCertificado(fake, formato, { x: 10, y: 20, ancho: 200, fondo: 500, nuevaPagina: () => 20 });
  assert.equal(trazos[0].font, 'italic');
  assert.equal(trazos[0].x, 10 + 36 + (200 - 36 - 'Texto cursivo'.length * 5) / 2);
  assert.ok(trazos.some(t => t.font === 'bold'));
  assert.ok(trazos.some(t => t.line));
  const cert = { code: 'PRUEBA', paciente: 'Paciente de prueba', rut: '12.345.678-5', fecha: '2026-11-17', texto: textoCertificado(formato), formato, institucion: 'inalab', verifyUrl: 'https://example.com/VerificarCertificado', incluirFirmaElectronica: false, medicoDatos: { nombre: 'Profesional de prueba', titulo: 'Medicina general', rut: '12.345.678-5' } };
  const lista = { ops: [{ insert: 'Primero' }, { insert: '\n', attributes: { list: 'bullet' } }, { insert: 'Segundo' }, { insert: '\n', attributes: { list: 'ordered' } }, { insert: 'Tercero' }, { insert: '\n', attributes: { list: 'ordered' } }] };
  assert.deepEqual(parrafosCertificado(lista).map(p => p.marker), ['•', '1.', '2.']);
  assert.equal(textoCertificado(lista), '• Primero\n1. Segundo\n2. Tercero');
  const pdfLista = await buildCertificadoPdf({ ...cert, formato: lista });
  assert.ok(pdfLista.output().includes('Primero'));
  assert.ok(pdfLista.output().includes('(1.)'));
  assert.ok(pdfLista.output().includes('(2.)'));
  // Una lista corta debe aprovechar la zona del QR cuando está desactivado,
  // incluso con la firma y el timbre reales de INALAB.
  const diagnosticos = cantidad => ({ ops: Array.from({ length: cantidad }, (_, i) => [
    { insert: `Diagnóstico de prueba ${i + 1}` },
    { insert: '\n', attributes: { list: 'bullet' } },
  ]).flat() });
  const firmado = { ...cert, medicoDatos: undefined, incluirFirmaElectronica: true, sinVerificacion: true };
  const listaCorta = await buildCertificadoPdf({ ...firmado, formato: diagnosticos(14) });
  assert.equal(listaCorta.getNumberOfPages(), 1, '14 diagnósticos y la firma caben sin QR');
  const listaConQr = await buildCertificadoPdf({ ...firmado, sinVerificacion: false, formato: diagnosticos(14) });
  assert.equal(listaConQr.getNumberOfPages(), 2, 'El QR conserva su espacio cuando está habilitado');
  const listaExtensa = await buildCertificadoPdf({ ...firmado, formato: diagnosticos(22) });
  assert.ok(listaExtensa.getNumberOfPages() > 1, 'Una lista extensa no debe invadir la firma');
  const pdf = await buildCertificadoPdf(cert);
  assert.ok(pdf.output().includes('Texto cursivo'));
  assert.ok(pdf.output().includes('Profesional de prueba'));
  assert.ok(!pdf.output().includes('FERNANDO ALVARADO'));
  assert.ok(!pdf.output().includes('Firmado electr'));
  const forced = await buildCertificadoPdf({ ...cert, incluirFirmaElectronica: true });
  assert.ok(!forced.output().includes('Firmado electr'));
  const larga = await buildCertificadoPdf({ ...cert, formato: { ops: Array.from({ length: 180 }, (_, i) => [{ insert: `Párrafo ${i}: ` + 'Contenido de prueba '.repeat(8), attributes: { italic: true } }, { insert: '\n', attributes: { align: 'justify', indent: 1 } }]).flat() } });
  assert.ok(larga.getNumberOfPages() > 2);
  const plain = await buildCertificadoPdf({ ...cert, formato: undefined, texto: 'Texto sin formato' });
  assert.ok(plain.output().includes('Texto sin formato'));
  await assert.rejects(buildCertificadoPdf({ ...cert, medicoDatos: { ...cert.medicoDatos, rut: '' } }), /médico/);
  console.log('OK: certificado con formato, sangría, alineación, estilos, médico editable, firma y paginación.');
} finally {
  globalThis.fetch = originalFetch;
  await server.close();
}
