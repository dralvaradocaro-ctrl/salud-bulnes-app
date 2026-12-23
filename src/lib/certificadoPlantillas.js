export const PLANTILLAS_CERTIFICADO = [
  { id: 'patologias', nombre: 'Certificado de patologías' },
  { id: 'escolar-atencion', nombre: 'Justificación escolar: asistencia a atención médica' },
  { id: 'escolar-diagnostico', nombre: 'Justificación escolar: atención con diagnóstico' },
  { id: 'escolar-actividad-fisica', nombre: 'Justificación escolar: restricción de actividad física' },
  { id: 'escolar-actividad-dolor-pecho', nombre: 'Actividad física: dolor de pecho en estudio' },
  { id: 'escolar-actividad-asma', nombre: 'Actividad física: asma de difícil control' },
  { id: 'escolar-actividad-esguince', nombre: 'Actividad física: esguince' },
  { id: 'escolar-actividad-luxacion', nombre: 'Actividad física: luxación' },
];

const motivosActividadFisica = {
  'escolar-actividad-fisica': '[Escribir motivo clínico o diagnóstico]',
  'escolar-actividad-dolor-pecho': 'dolor de pecho en estudio',
  'escolar-actividad-asma': 'asma de difícil control',
  'escolar-actividad-esguince': 'esguince de [Articulación o región afectada], lado [Derecho/izquierdo]',
  'escolar-actividad-luxacion': 'luxación de [Articulación afectada], lado [Derecho/izquierdo]',
};

const sujeto = sexo => sexo === 'femenino'
  ? 'la paciente individualizada se encuentra adscrita'
  : sexo === 'masculino'
    ? 'el paciente individualizado se encuentra adscrito'
    : 'el/la paciente individualizado/a se encuentra adscrito/a';

const sujetoEscolar = sexo => sexo === 'femenino'
  ? 'la paciente individualizada fue atendida'
  : sexo === 'masculino'
    ? 'el paciente individualizado fue atendido'
    : 'el/la paciente individualizado/a fue atendido/a';

export function crearPlantillaCertificado(id, sexo) {
  if (Object.hasOwn(motivosActividadFisica, id)) {
    return { ops: [
      { insert: `El médico que suscribe certifica que ${sujetoEscolar(sexo)} en este centro el día [Fecha de atención], por el siguiente motivo clínico: ${motivosActividadFisica[id]}.\n` },
      { insert: 'De acuerdo con la evaluación clínica realizada, se indica restricción temporal de actividad física desde el [Fecha de inicio] hasta el [Fecha de término], debiendo abstenerse de realizar [Especificar las actividades o esfuerzos contraindicados, incluidas las actividades prácticas de educación física que correspondan].\n' },
      { insert: 'Indicaciones adicionales y reevaluación: [Completar según evaluación médica].\n' },
      { insert: 'Se extiende el presente certificado para ser presentado en el colegio o liceo [Nombre del establecimiento educacional], con el fin de justificar la no participación en las actividades físicas señaladas durante el período indicado.\n' },
    ] };
  }
  if (id === 'escolar-atencion' || id === 'escolar-diagnostico') {
    const diagnostico = id === 'escolar-diagnostico' ? ', recibiendo el diagnóstico de [Escribir diagnóstico]' : '';
    return { ops: [
      { insert: `El médico que suscribe certifica que ${sujetoEscolar(sexo)} en este centro el día [Fecha de atención], a las [Hora de atención] horas${diagnostico}.\n` },
      { insert: 'Se extiende el presente certificado para ser presentado en el colegio o liceo [Nombre del establecimiento educacional], con el fin de justificar la inasistencia escolar correspondiente a esta atención médica.\n' },
    ] };
  }
  if (id !== 'patologias') return null;
  return { ops: [
    { insert: `El médico que suscribe certifica que ${sujeto(sexo)} al Hospital Comunitario de Salud Familiar de Bulnes, y está en seguimiento bajo los siguientes diagnósticos según ficha clínica RAYEN:\n` },
    { insert: '[Escribir diagnósticos]' },
    { insert: '\n', attributes: { list: 'bullet' } },
    { insert: 'Se extiende para los fines que estime pertinentes.\n' },
  ] };
}

// Cambiar únicamente la frase de la plantilla, conservando los diagnósticos,
// los saltos y el formato del resto del documento, incluso con estilos mezclados.
export function adaptarSexoPlantilla(formato, sexo) {
  const ops = formato?.ops || [];
  const texto = ops.map(op => typeof op.insert === 'string' ? op.insert : '\uFFFC').join('');
  const generarSujeto = [sujeto, sujetoEscolar].find(generar =>
    ['', 'femenino', 'masculino'].some(valor => texto.includes(generar(valor))));
  if (!generarSujeto) return formato;
  const variantes = ['', 'femenino', 'masculino'].map(generarSujeto);
  const anterior = variantes.find(frase => texto.includes(frase));
  if (!anterior) return formato;
  const inicio = texto.indexOf(anterior);
  const fin = inicio + anterior.length;
  const salida = [];
  let posicion = 0;
  for (const op of ops) {
    const longitud = typeof op.insert === 'string' ? op.insert.length : 1;
    const siguiente = posicion + longitud;
    if (siguiente <= inicio || posicion >= fin) salida.push(op);
    else {
      if (posicion < inicio) salida.push({ ...op, insert: op.insert.slice(0, inicio - posicion) });
      if (posicion <= inicio) salida.push({ ...op, insert: generarSujeto(sexo) });
      if (siguiente > fin) salida.push({ ...op, insert: op.insert.slice(fin - posicion) });
    }
    posicion = siguiente;
  }
  return { ops: salida };
}
