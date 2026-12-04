import { jsPDF } from 'jspdf';
import { fechaLarga, INSTITUCIONES } from '@/lib/certificadoPdf';
import { validateRut } from '@/lib/rut-ges';
import { medicoCompleto } from '@/lib/medicoDocumento';

export const TITULO_RECHAZO = 'RECHAZO DE INSULINOTERAPIA EN USUARIO CON INDICACIÓN MÉDICA';
export const MOTIVOS_INSULINA = [
  'control metabólico insuficiente pese al tratamiento indicado',
  'HbA1c elevada con indicación de insulinoterapia según evaluación médica',
  'hiperglicemia sintomática con pérdida de peso involuntaria',
  'descompensación clínica que requiere insulinoterapia según evaluación médica',
];
export const ACCIONES_RECHAZO = [
  'Educación con Enfermería',
  'Solicitar hora con químico farmacéutico',
  'Retirar medicamentos en Farmacia',
  'Control médico dentro de 3 meses',
];
export const PASOS_RECHAZO = [
  'Acudir directamente a box 6 y/o SOME.',
  'Acudir a SOME y conservar el comprobante de la hora.',
  'Farmacia verificará los pasos previos: educación con Enfermería registrada, derivación a QF y comprobante de hora solicitada. Sin cumplirlos, no se despachará vildagliptina. Se exceptúa el comprobante cuando no hay agenda disponible.',
  'Solicitar hora en SOME para Policlínico de Descompensados. Exámenes en Laboratorio a principios del mes del control.',
];
export const AVISO_RECHAZO = 'Estos medicamentos NO reemplazan la insulina. Su continuidad requiere controles, educación y reevaluación médica; el incumplimiento puede condicionar futuros retiros tras evaluación del equipo. La falta de agenda no constituye inasistencia ni impide por sí sola la entrega. No modifique el tratamiento por cuenta propia.';
export const CONOCIMIENTO_RECHAZO = 'Tomé conocimiento de la indicación de insulina, los riesgos de rechazarla y el plan de seguimiento explicado.';
export const ALERTA_RECHAZO = 'No espere al control si empeora. Ante vómitos persistentes, dificultad respiratoria o alteración de conciencia, acuda a Urgencia.';
export const MEMORIA_DAPA = 'Flujo PSCV aprobado: no iniciar dapagliflozina con HbA1c ≥ 10 %. Si ya la utiliza, una HbA1c ≥ 10 % no determina por sí sola el cierre de receta; el médico debe reevaluar el tratamiento.';
const fecha = value => value ? fechaLarga(value) : '________';
export function textoConstancia(d) {
  return `El médico que suscribe certifica que el ${fecha(d.fecha)} explicó y educó a ${d.paciente || '________'}, RUT ${d.rut || '________'}, sobre su indicación de insulinoterapia por ${d.motivo || '________'}. Informados los beneficios, riesgos del rechazo y límites de las alternativas, el usuario rechaza actualmente iniciar insulina. HbA1c: ${d.hba1c || '____'} % del ${fecha(d.fechaHba1c)}.${d.otroMotivo ? ' Antecedentes: ' + d.otroMotivo : ''}`;
}
export function farmacosRechazo(d) {
  return [
    d.metformina && `Metformina ${d.metforminaMg} mg: ${d.metforminaPauta || 'pauta pendiente'}.`,
    d.vilda && `Vildagliptina 50 mg: ${d.vildaPauta || 'pauta pendiente'}.`,
    d.dapa && `Dapagliflozina 10 mg: ${d.dapaPauta || 'pauta pendiente'} (${d.dapaTipo === 'continuidad' ? 'continuidad' : 'inicio'}).`,
  ].filter(Boolean);
}
export function validarRechazo(d) {
  const errores = [];
  if (!d.paciente.trim() || !validateRut(d.rut)) errores.push('Completa nombre y RUT válido del usuario.');
  if (!medicoCompleto(d.medico)) errores.push('Completa los datos del médico.');
  if (!d.fecha || !d.fechaHba1c || d.fechaHba1c > d.fecha) errores.push('Revisa las fechas de atención y HbA1c.');
  if (!(Number(d.hba1c) > 0 && Number(d.hba1c) <= 30)) errores.push('Ingresa una HbA1c válida en %.');
  if (!d.motivo || !d.confirmado) errores.push('Confirma la educación realizada y el rechazo manifestado.');
  if (!farmacosRechazo(d).length) errores.push('Selecciona la alternativa farmacológica indicada.');
  if ((d.metformina && !d.metforminaPauta.trim()) || (d.vilda && !d.vildaPauta.trim()) || (d.dapa && (!d.dapaPauta.trim() || !d.dapaTipo))) errores.push('Completa la pauta de cada fármaco seleccionado.');
  if (d.dapa && d.dapaTipo === 'inicio' && Number(d.hba1c) >= 10) errores.push('El flujo PSCV no autoriza iniciar dapagliflozina con HbA1c ≥ 10 %.');
  return errores;
}
export async function buildRechazoInsulinaPdf(d) {
  const errores = validarRechazo(d);
  if (errores.length) throw new Error(errores.join(' '));
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const response = await fetch(INSTITUCIONES.bulnes.logo);
  if (!response.ok) throw new Error('No se pudo cargar el logo del hospital. Intenta nuevamente.');
  pdf.addImage(new Uint8Array(await response.arrayBuffer()), 'PNG', 16, 12, 19, 19);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(11); pdf.setTextColor(24, 55, 80);
  pdf.text(['HOSPITAL COMUNITARIO DE SALUD FAMILIAR DE BULNES', 'POLICLÍNICO · PROGRAMA DE SALUD CARDIOVASCULAR'], 40, 18, { maxWidth: 154 });
  pdf.setDrawColor(35, 95, 115); pdf.line(16, 35, 194, 35);
  let y = 43;
  function escribir(text, bold = false, size = 10, indent = 0) {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(size); pdf.setTextColor(25);
    const lines = pdf.splitTextToSize(text, 178 - indent);
    for (const line of lines) {
      if (y > 271) { pdf.addPage(); y = 20; }
      pdf.text(line, 16 + indent, y); y += size * 0.43;
    }
    y += 2.5;
  }
  escribir(TITULO_RECHAZO, true, 12);
  escribir(textoConstancia(d));
  escribir('PLAN DE DERIVACIÓN Y SEGUIMIENTO', true);
  PASOS_RECHAZO.forEach((paso, i) => {
    escribir(`[   ] ${i + 1}. ${ACCIONES_RECHAZO[i]}`, true);
    escribir(paso, false, 10, 6);
    if (i === 2) farmacosRechazo(d).forEach(f => escribir('[   ] ' + f, true, 10, 6));
    if (i === 3 && d.ordenCargada) escribir('Orden de laboratorio cargada en sistema.', false, 10, 6);
  });
  escribir('IMPORTANTE', true); escribir(AVISO_RECHAZO, false, 9);
  escribir(ALERTA_RECHAZO, false, 9);
  if (y > 245) { pdf.addPage(); y = 24; }
  y += 8;
  escribir(d.medico.nombre, true);
  escribir(`${d.medico.titulo} · RUT ${d.medico.rut}`);
  escribir('Firma y timbre del médico: __________________________________', false, 9);
  if (y > 233) { pdf.addPage(); y = 24; }
  y += 6;
  escribir('TOMÉ CONOCIMIENTO · USUARIO', true);
  escribir(CONOCIMIENTO_RECHAZO, false, 9);
  y += 7;
  escribir('Firma del usuario: ________________________    Fecha: __________________', false, 9);
  escribir(`Nombre: ${d.paciente} · RUT ${d.rut}`, false, 9);
  for (let n = 1; n <= pdf.getNumberOfPages(); n++) {
    pdf.setPage(n); pdf.setFontSize(8); pdf.setTextColor(100);
    pdf.text(`PSCV Bulnes · ${d.fecha} · Página ${n} de ${pdf.getNumberOfPages()}`, 16, 288);
  }
  return pdf;
}
