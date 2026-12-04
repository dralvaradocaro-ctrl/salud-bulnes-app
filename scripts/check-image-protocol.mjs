import assert from 'node:assert/strict';
import { Packer } from 'docx';
import JSZip from 'jszip';
import { buildImageProtocolDocx } from '../src/lib/imageProtocolDocument.js';
import { buildImageProtocolPdf } from '../src/lib/imageProtocolPdf.js';

const data = {
  patientName: 'Paciente de prueba con nombre extenso',
  patientRut: '12.345.678-5', patientBirthDate: '1980-07-01', patientAge: '46',
  isolation: 'SÍ', diagnosis: 'Diagnóstico de prueba',
  requestedExam: 'Ecografía abdominal', clinicalText: 'Antecedentes clínicos de prueba.',
  doctorName: 'Profesional de prueba', doctorRut: '12.345.678-5',
};
const zip = await JSZip.loadAsync(await Packer.toBuffer(buildImageProtocolDocx(data)));
const xml = await zip.file('word/document.xml').async('string');
assert.equal((xml.match(/<w:tbl>/g) || []).length, 2);
assert.equal((xml.match(/<w:tblLayout w:type="fixed"/g) || []).length, 2);
assert.ok(xml.includes('<w:gridCol w:w="2093"'));
assert.ok(xml.includes('<w:gridCol w:w="3663"'));
assert.ok(xml.includes('w:gridSpan w:val="3"'));
assert.ok(!xml.includes('w:type="pct"'));
assert.ok(xml.includes('PACIENTE DE PRUEBA CON NOMBRE EXTENSO'));
const pdf = buildImageProtocolPdf(data);
assert.equal(pdf.getNumberOfPages(), 1);
assert.ok(pdf.output().includes('12.345.678-5'));
const longPdf = buildImageProtocolPdf({ ...data, clinicalText: 'Antecedentes extensos para comprobar paginación. '.repeat(500) });
assert.ok(longPdf.getNumberOfPages() > 1);
assert.ok(longPdf.output().includes('PROFESIONAL DE PRUEBA'));
console.log('OK: Word con cuadrículas y anchos fijos; PDF breve de una página y texto extenso paginado.');
