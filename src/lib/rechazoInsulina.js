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
export const PASOS_RECHAZO = [
  'Educación con Enfermería: acudir directamente a box 6 y/o SOME para coordinar educación sobre insulinoterapia.',
  'Solicitar en SOME hora con químico farmacéutico y conservar el comprobante de la hora. Si no hay agenda disponible, informar al equipo y volver a solicitarla cuando se habilite.',
  'Retirar en Farmacia la alternativa farmacológica indicada por el médico, previa verificación de los requisitos del flujo vigente. La entrega de vildagliptina por rechazo de insulina requiere educación con Enfermería registrada y derivación a químico farmacéutico.',
  'Acudir a control médico en Policlínico de Descompensados dentro de 3 meses para evaluar la respuesta farmacológica. Acudir a principios del mes del control a Laboratorio para realizar el examen de sangre indicado.',
];
export const AVISO_RECHAZO = 'La alternativa farmacológica NO reemplaza la indicación de insulina. Su continuidad está supeditada a la reevaluación clínica y a la asistencia a los controles y actividades educativas indicados. El incumplimiento deberá ser evaluado por el equipo y podrá condicionar futuros retiros conforme al flujo vigente. La falta de agenda no se considerará inasistencia ni impedirá por sí sola la entrega. No suspenda ni modifique el tratamiento por cuenta propia.';
export const MEMORIA_DAPA = 'Flujo PSCV aprobado: no iniciar dapagliflozina con HbA1c ≥ 10 %. Si ya la utiliza, una HbA1c ≥ 10 % no determina por sí sola el cierre de receta; el médico debe reevaluar el tratamiento.';
const fecha = value => value ? fechaLarga(value) : '________';
export function textoConstancia(d) {
  return `El médico que suscribe certifica que se explicó y educó al usuario ${d.paciente || '________'}, RUT ${d.rut || '________'}, el día ${fecha(d.fecha)}, respecto de su indicación médica de insulinoterapia por ${d.motivo || '________'}${d.otroMotivo ? '. Antecedentes adicionales: ' + d.otroMotivo : ''}. Se explicaron los beneficios esperados, los riesgos de no iniciar insulina y las limitaciones de las alternativas farmacológicas. El usuario manifiesta su rechazo actual a iniciar insulinoterapia. Cuenta con examen de hemoglobina glicosilada del ${fecha(d.fechaHba1c)}, con resultado de ${d.hba1c || '____'} %. Por lo anterior, en base al flujo vigente, se indican las acciones marcadas a continuación.`;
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
  if (d.pasos[2] && !farmacosRechazo(d).length) errores.push('Selecciona la alternativa farmacológica indicada.');
  if ((d.metformina && !d.metforminaPauta.trim()) || (d.vilda && !d.vildaPauta.trim()) || (d.dapa && (!d.dapaPauta.trim() || !d.dapaTipo))) errores.push('Completa la pauta de cada fármaco seleccionado.');
  if (d.dapa && d.dapaTipo === 'inicio' && Number(d.hba1c) >= 10) errores.push('El flujo PSCV no autoriza iniciar dapagliflozina con HbA1c ≥ 10 %.');
  if (!d.pasos.some(Boolean)) errores.push('Selecciona al menos una acción del flujo.');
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
    y += 3;
  }
  escribir(TITULO_RECHAZO, true, 12);
  escribir(textoConstancia(d));
  escribir('PLAN DE DERIVACIÓN Y SEGUIMIENTO', true);
  PASOS_RECHAZO.forEach((paso, i) => {
    escribir(`[${d.pasos[i] ? 'X' : ' '}] ${i + 1}. ${paso}`);
    if (i === 2 && d.pasos[2]) farmacosRechazo(d).forEach(f => escribir('[X] ' + f, false, 10, 6));
    if (i === 3 && d.pasos[3]) escribir(d.ordenCargada ? 'Orden de laboratorio cargada en sistema.' : 'Coordinar con el equipo la orden de laboratorio antes de acudir.', false, 10, 6);
  });
  escribir('IMPORTANTE', true); escribir(AVISO_RECHAZO, false, 9);
  escribir('El control dentro de 3 meses no reemplaza una evaluación anticipada si hay deterioro clínico. Ante vómitos persistentes, dificultad respiratoria o alteración de conciencia, acudir a Urgencia.', false, 9);
  if (y > 245) { pdf.addPage(); y = 24; }
  y += 8;
  escribir(d.medico.nombre, true);
  escribir(`${d.medico.titulo} · RUT ${d.medico.rut}`);
  escribir('Firma y timbre del médico: __________________________________', false, 9);
  for (let n = 1; n <= pdf.getNumberOfPages(); n++) {
    pdf.setPage(n); pdf.setFontSize(8); pdf.setTextColor(100);
    pdf.text(`PSCV Bulnes · ${d.fecha} · Página ${n} de ${pdf.getNumberOfPages()}`, 16, 288);
  }
  return pdf;
}
