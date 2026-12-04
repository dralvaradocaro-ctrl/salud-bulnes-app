import { jsPDF } from 'jspdf';
import { format } from 'date-fns';

export function buildImageProtocolPdf(data) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const left = 15, width = 180, bottom = 280, lineHeight = 5;
  let y = 18;
  const nextPage = () => { pdf.addPage(); y = 18; };
  const textBlock = (text, { bold = false, size = 11 } = {}) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    const lines = pdf.splitTextToSize(String(text || ' '), width - 8);
    for (const line of lines) {
      if (y + lineHeight > bottom) nextPage();
      pdf.text(line, left + 4, y);
      y += lineHeight;
    }
  };
  const field = (label, value) => {
    if (y + 18 > bottom) nextPage();
    pdf.setDrawColor(180);
    pdf.line(left, y - 3, left + width, y - 3);
    y += 3;
    textBlock(label, { bold: true, size: 10 });
    textBlock(value || '—');
    y += 4;
  };
  textBlock('ANEXO N°1 · INTERCONSULTA', { bold: true, size: 13 });
  textBlock('UNIDAD DE IMAGENOLOGÍA');
  textBlock('HOSPITAL CLÍNICO HERMINDA MARTIN');
  y += 5;
  field('FECHA / AISLAMIENTO', `${format(new Date(), 'dd/MM/yyyy')} · Aislamiento: ${data.isolation || 'NO'}`);
  field('NOMBRE', data.patientName?.toUpperCase());
  field('RUT', data.patientRut);
  const birth = data.patientBirthDate ? format(new Date(data.patientBirthDate + 'T00:00:00'), 'dd-MM-yyyy') : 'No indicada';
  field('EDAD / FECHA DE NACIMIENTO', `${data.patientAge ? data.patientAge + ' años' : 'No indicada'} · ${birth}`);
  field('PROCEDENCIA', 'HOSPITAL DE BULNES');
  field('HIPÓTESIS DIAGNÓSTICA', data.diagnosis);
  field('EXAMEN SOLICITADO', data.requestedExam?.toUpperCase());
  field('ANTECEDENTES Y JUSTIFICACIÓN CLÍNICA', data.clinicalText);
  if (y + 35 > bottom) nextPage();
  y += 10;
  textBlock('NOMBRE MÉDICO SOLICITANTE', { bold: true });
  textBlock(`DR. ${(data.doctorName || '').toUpperCase()}${data.doctorRut ? ' · RUT ' + data.doctorRut : ''}`);
  textBlock('HCSF BULNES');
  return pdf;
}
