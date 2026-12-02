// Funciones del médico asesor / encargado del PSCV, extraídas de los protocolos troncales:
//   HTA1  · Norma de manejo PSCV HCSF Bulnes, 3.ª ed. (jun 2023, vigencia jun 2025)
//   PRO41 · Protocolo SSÑ de acompañamiento y rehabilitación post alta IAM/ACV, 2.ª ed. (ene 2024, vigencia ene 2029)
//   ECICEP· Protocolo ECICEP HCSF Bulnes (primera edición, 2024)
//   ORD05 · Ord. 2G N°05 SSÑ (08-01-2026): proceso y plazos de tamizaje de fondo de ojo en DM2, Decreto GES N°29
//   ACTA46· Ord. 5 N°46 SSÑ (02-02-2026): acta reunión abordaje retinopatía diabética (27-01-2026)
// Para fondo de ojo, ORD05/ACTA46 reemplazan lo descrito en HTA1 Anexo 6.
// `recurrence` sigue pscvTasks.RECURRENCES; las funciones "por caso" no generan tarea recurrente.

export const DUTY_SOURCES = {
  HTA1: 'Norma PSCV HCSF Bulnes 2023',
  PRO41: 'PRO-41 SSÑ seguimiento IAM/ACV 2024',
  ECICEP: 'Protocolo ECICEP HCSF Bulnes 2024',
  ORD05: 'Ord. 2G N°05 SSÑ 2026 · tamizaje FO',
  ACTA46: 'Ord. 5 N°46 SSÑ 2026 · acta RD',
  FLUJOFO: 'Anexo flujo resultado FO (SSÑ)',
};

export const DUTY_GROUPS = [
  { id: 'weekly', title: 'Cada semana' },
  { id: 'monthly', title: 'Cada mes' },
  { id: 'bimonthly', title: 'Cada dos meses' },
  { id: 'semiannual', title: 'Cada semestre' },
  { id: 'case', title: 'Por caso / permanente' },
];

export const ADVISOR_DUTIES = [
  // ── Semanal ────────────────────────────────────────────────────────────────
  { key: 'acv-iam-plataforma', group: 'weekly', recurrence: 'weekly',
    title: 'Revisar plataforma de seguimiento ACV-IAM',
    detail: 'Revisar los egresos por ACV/IAM de la semana en la plataforma SSÑ (http://10.6.85.218/seguimiento_ssn) y Rayen/DOCLID.',
    sources: [['HTA1', 'Anexo 9'], ['PRO41', '§6.2.2 y §6.3.2']] },
  { key: 'post-alta-plazos', group: 'weekly', recurrence: 'weekly',
    title: 'Verificar plazos post alta ACV/IAM',
    detail: 'ACV: neurología ≤10 días y médico APS ≤15 días (Norma local; PRO-41: APS después del neurólogo y antes de 30 días, VDI <7 días). IAM: cardiología ≤30 días y médico APS ≤15 días (PRO-41: ingreso ECICEP ≤48 h tras cardiólogo). Confirmar receta renovada según especialista y reingreso prioritario al PSCV.',
    sources: [['HTA1', 'Anexo 9'], ['PRO41', '§6.2.2.2 y §6.3.2.1']] },
  { key: 'post-alta-rescate', group: 'weekly', recurrence: 'weekly',
    title: 'Rescate de usuarios post alta sin control',
    detail: 'Registrar a quienes no tienen control post alta e informar a SOME. Coordinar con EU/TENS la llamada al usuario o cuidador; si no asiste al control APS, nueva hora en ≤48 h. Registrar rescate o rechazo (con firma) en ficha.',
    sources: [['HTA1', 'Anexo 9'], ['PRO41', '§6.2.2.2 y §6.3.2.1']] },

  // ── Mensual ────────────────────────────────────────────────────────────────
  { key: 'formularios', group: 'monthly', recurrence: 'monthly',
    title: 'Seguimiento de formularios de control cardiovascular',
    detail: 'Revisar el llenado del Formulario de Control Cardiovascular por profesional, en conjunto con la enfermera PSCV; retroalimentar faltas reiteradas.',
    sources: [['HTA1', '§8 Encargados PSCV; Anexo 13']] },
  { key: 'inasistentes', group: 'monthly', recurrence: 'monthly',
    title: 'Planilla de inasistentes para SOME',
    detail: 'Elaborar la planilla mensual de inasistentes y entregarla a SOME para agendar el control correspondiente.',
    sources: [['HTA1', '§8 Encargados PSCV']] },
  { key: 'retinopatia', group: 'monthly', recurrence: 'monthly',
    title: 'Gestión de resultados de fondo de ojo',
    detail: 'Revisar la planilla Excel de resultados (UAPO/licitación, ≤45 días) y la plataforma de Teleprocesos de los usuarios derivados a FO. Normal: informar al usuario (TENS o profesional no médico que defina el encargado), registrar en Rayen y SIGGES y descartar RD en Rayen. RD confirmada (cualquier grado): confirmación diagnóstica presencial por médico + constancia GES. RD leve/moderada sin tratamiento: priorizar en poli descompensados/ECICEP. Sospecha de edema macular → OCT con Tecnólogo en CESFAM Violeta Parra. RD severa/proliferativa → SIC en SIGGES (DM2, oftalmología HCHM/HSC; garantía 60 días) + MLE GES. No evaluable → excepción transitoria y FO presencial en UAPO local o convenio (el Ord. 05 decía excepción definitiva; prima el anexo de flujo). Tratamientos inconclusos y usuarios postrados: ver flujo.',
    sources: [['FLUJOFO', 'Anexo'], ['ORD05', '§4 y §5'], ['ACTA46', 'Desarrollo'], ['HTA1', '§8; Anexo 6 (reemplazado)']] },
  { key: 'fo-vigencia', group: 'monthly', recurrence: 'monthly',
    title: 'Vigencia de tamizajes de fondo de ojo',
    detail: 'Verificar que los DM2 sin RD tengan tamizaje: el primero dentro de 12 meses desde la indicación y luego cada 2 años si es normal (solicitud GES: orden de procedimiento en Rayen con H36.0 marcado GES; MLE retinografía 12.01.012 al mismo establecimiento; SIGGES 2508124). Con RD confirmada: FO de control según especialista, por MLE sin garantía (no GES). Rechazo: registrar constancia y excepción definitiva.',
    sources: [['ORD05', '§1, §2, §3 y §6.1']] },
  { key: 'pie-diabetico', group: 'monthly', recurrence: 'monthly',
    title: 'Catastro de pie diabético de riesgo alto y máximo',
    detail: 'Catastrar diabéticos con riesgo alto/máximo de ulceración, citarlos a evaluación presencial y derivar según mapa (fisiatría / cirugía vascular / TMT HCHM).',
    sources: [['HTA1', '§8 Encargados PSCV; Anexo 7.1']] },
  { key: 'polidescompensados', group: 'monthly', recurrence: 'monthly',
    title: 'Comité de polidescompensados',
    detail: 'Reunión multidisciplinaria mensual para discutir usuarios del policlínico de descompensados; quienes cumplan criterio de ingreso inicial (≥65 años, G2/G3) se derivan a rescate ECICEP.',
    sources: [['HTA1', 'Anexo 8 y Anexo 12']] },
  { key: 'ecicep-post-alta', group: 'monthly', recurrence: 'monthly',
    title: 'Derivación a ECICEP desde post alta e IAM',
    detail: 'Enviar al encargado/médico referente ECICEP (por correo) los usuarios en seguimiento post alta ACV/IAM y los contrarreferidos por IAM sin controles al día, para valorar su ingreso.',
    sources: [['HTA1', 'Anexo 9 y Anexo 12'], ['ECICEP', 'Desarrollo: selección de usuarios']] },
  { key: 'hearts', group: 'monthly', recurrence: 'monthly',
    title: 'Monitoreo HEARTS',
    detail: 'Monitorear el número de usuarios ingresados a la estrategia HEARTS y el cumplimiento de sus indicadores. (El protocolo no fija frecuencia; se sugiere mensual.)',
    sources: [['HTA1', '§8 Encargados PSCV; Anexo 4.1']] },

  // ── Bimestral ──────────────────────────────────────────────────────────────
  { key: 'rescate-alto-riesgo', group: 'bimonthly', recurrence: 'bimonthly',
    title: 'Rescate de usuarios de alto riesgo hacia ECICEP',
    detail: 'Cada dos meses, rescatar usuarios de alto riesgo cardiovascular y derivarlos al equipo ECICEP para ingreso y seguimiento.',
    sources: [['HTA1', '§8 Encargados PSCV; Anexo 12']] },

  // ── Semestral ──────────────────────────────────────────────────────────────
  { key: 'reunion-sector', group: 'semiannual', recurrence: 'semiannual',
    title: 'Presentar casos en reunión de sector',
    detail: 'Participar en al menos una reunión de sector por semestre presentando usuarios de alto riesgo e inasistentes reiterados.',
    sources: [['HTA1', '§8 Encargados PSCV; Anexo 9']] },
  { key: 'medicamentos-especiales', group: 'semiannual', recurrence: 'semiannual',
    title: 'Revisión de medicamentos especiales con QF',
    detail: 'Analizar con el químico farmacéutico a los usuarios con vildagliptina y dapagliflozina (criterios de inclusión/exclusión). El protocolo dice "bisemestral": confirmar si es dos veces por semestre o una vez por semestre.',
    sources: [['HTA1', '§8 QF y Encargados PSCV; Anexo 5.2']] },

  // ── Por caso / permanente ──────────────────────────────────────────────────
  { key: 'asesoria', group: 'case',
    title: 'Asesoría del funcionamiento del PSCV',
    detail: 'Médico referente responsable de la asesoría del funcionamiento del programa y, con la enfermera PSCV, de monitorizar el cumplimiento de la norma.',
    sources: [['HTA1', '§3 y Anexo 13']] },
  { key: 'dapagliflozina-registro', group: 'case',
    title: 'Registro y decisión de dapagliflozina',
    detail: 'Recibir a los candidatos que cumplan criterios, llevar su registro y decidir el inicio en reuniones periódicas con QF; seguimiento de usuarios de medicamentos especiales en dupla QF–médico asesor en policlínico de descompensados.',
    sources: [['HTA1', 'Anexo 5.2']] },
  { key: 'estudio-etiologico', group: 'case',
    title: 'Alertar estudio etiológico ACV pendiente',
    detail: 'Si al control con neurólogo falta el estudio etiológico, alertar por correo a la unidad GES de HCHM o a la DGU de HDBAM para gestionar nueva hora.',
    sources: [['PRO41', '§6.1.1']] },
  { key: 'indicador-acv-iam', group: 'case',
    title: 'Indicador de ingreso/reingreso PSCV post ACV-IAM',
    detail: 'Aportar al indicador cuatrimestral SSÑ: % de usuarios con ACV/IAM ingresados o reingresados al PSCV (umbral 90%; responsable a nivel SSÑ el asesor PSCV DSSÑ).',
    sources: [['PRO41', '§11.1']] },
  { key: 'trabajo-ecicep', group: 'case',
    title: 'Coordinación con el referente ECICEP',
    detail: 'Mantener instancias de trabajo con el referente ECICEP (la estrategia se coordina con el referente del programa crónico) y presentar casos en consultorías de mayor complejidad.',
    sources: [['ECICEP', 'Responsables: referente ECICEP (13) y profesional médico']] },
];

export const dutyRef = duty => `duty:${duty.key}`;

// Flujo de resultado de fondo de ojo (anexo SSÑ). Cada nodo: texto y, si sigue, sus ramas.
// tone: 'ok' continúa en APS · 'refer' deriva a nivel secundario · 'act' acción del establecimiento.
export const FO_FLOW = {
  source: 'FLUJOFO',
  branches: [
    { text: 'Sin RD', note: 'No crear caso RD', children: [{ text: 'Continúa en APS o se deriva según corresponda', tone: 'ok' }] },
    { text: 'Con RD', note: 'Crear caso RD cuando corresponda', children: [
      { text: 'RD leve o moderada', children: [
        { text: 'Con sospecha de edema macular', children: [{ text: 'Enviar a CESFAM Violeta Parra para OCT', tone: 'act', children: [
          { text: 'Con EM: nivel secundario con garantía de oftalmología en DM2', tone: 'refer' },
          { text: 'Sin EM: continúa en APS según indicación', tone: 'ok' },
        ] }] },
        { text: 'Sin sospecha de edema macular', children: [{ text: 'Continúa en APS', tone: 'ok' }] },
      ] },
      { text: 'RD severa y/o proliferativa', children: [{ text: 'Nivel secundario con garantía de oftalmología en DM2', tone: 'refer' }] },
      { text: 'RD con tratamiento inconcluso', children: [
        { text: 'Inconcluso de 2025 hacia atrás', children: [{ text: 'Nivel secundario con garantía de oftalmología en DM2', tone: 'refer' }] },
        { text: 'Inconcluso de 2026', children: [{ text: 'Correo a Jazmina Cárdenas y María José Balboa (HCHM) y a Daniela Lazcano (HSC)', tone: 'act' }] },
      ] },
    ] },
    { text: 'No evaluable', note: 'Excepción transitoria del tamizaje; FO presencial en UAPO local o convenio', children: [{ text: 'Se informa el resultado', children: [
      { text: 'Con RD: crear caso RD y cargar PO de tamizaje', tone: 'act', children: [{ text: 'Derivar si corresponde', tone: 'refer' }] },
      { text: 'Sin RD: cargar PO de tamizaje', tone: 'act', children: [{ text: 'Derivar si corresponde', tone: 'refer' }] },
      { text: 'Opacidad de medios: NO cargar PO; mantener exceptuado mientras se resuelve el otro problema de salud', tone: 'act', children: [{ text: 'Derivar si corresponde', tone: 'refer' }] },
    ] }] },
    { text: 'Usuario postrado', note: 'Coordinar posible traslado a UAPO (PDS)', children: [
      { text: 'Se asegura traslado', children: [{ text: 'Cargar OA de tamizaje y realizar FO; cargar PO al notificar al usuario', tone: 'act' }] },
      { text: 'Sin posibilidad de traslado', children: [{ text: 'Cargar OA de tamizaje y excepción definitiva', tone: 'act' }] },
    ] },
  ],
};
