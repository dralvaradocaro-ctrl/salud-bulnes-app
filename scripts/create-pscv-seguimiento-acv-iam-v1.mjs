/**
 * Crea/actualiza el topic "Seguimiento post alta ACV / IAM" (Programa de Salud
 * Cardiovascular, HCSF Bulnes) como BORRADOR (status: 'draft').
 *
 * Fuente: Acompañamiento y rehabilitación a usuarios dados de alta desde el
 * Hospital de Bulnes con diagnóstico de IAM o ACV. Dr. Fernando Alvarado Caro,
 * noviembre 2026. Adapta el protocolo SSÑ (Res. Ex. 1C 1133, enero 2024).
 *
 * Los borradores no aparecen en la categoría ni en el buscador: se abren desde
 * el espacio PSCV o por enlace directo.
 *
 * Uso: node scripts/create-pscv-seguimiento-acv-iam-v1.mjs           (dry-run)
 *      node scripts/create-pscv-seguimiento-acv-iam-v1.mjs --apply
 */
import { createClient } from '@supabase/supabase-js';

const APPLY = process.argv.includes('--apply');

const supabase = createClient(
  process.env.VITE_SUPABASE_URL || 'https://gcuevpxondfepbowvyqa.supabase.co',
  process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_eCS95aS_Aw3SAJnoZvLO1g_erOAjCkh'
);

const CATEGORY_ID = '696ea6ff245ef362de4f431e'; // Policlínico
const TOPIC_NAME = 'Seguimiento post alta ACV / IAM';

// El orden del arreglo define el orden de las pestañas. En la vista modular los
// flujos leen sus pasos de `details`; "Lead → resto" destaca el inicio en negrita
// y las líneas que empiezan con "~" cuelgan del paso anterior.
const content_blocks = [
  {
    id: 'acviam-header',
    type: 'protocol_header',
    ordinario: 'PROTOCOLO LOCAL · BORRADOR',
    title: 'Acompañamiento y rehabilitación post alta ACV / IAM',
    institution: 'Hospital Comunitario de Salud Familiar de Bulnes',
    department: 'Programa de Salud Cardiovascular',
    date: 'Noviembre 2026',
    summary:
      'Seguimiento de usuarios egresados del HCSF Bulnes con diagnóstico de ataque cerebrovascular o infarto agudo al miocardio: notificación, contacto telefónico, visita domiciliaria cuando corresponde, control con especialidad e ingreso/reingreso ECICEP.',
    order: 1,
  },
  {
    id: 'acviam-esencial',
    type: 'key_facts',
    order: 2,
    facts: [
      { label: 'Notificación GES → sector', value: '< 24 h', note: 'ACV e IAM', tone: 'neutral' },
      { label: 'Primer contacto telefónico', value: '≤ 5 días hábiles', note: 'ACV · IAM ≤ 7 días', tone: 'teal' },
      { label: 'Control con especialidad', value: 'Neurología ≤ 10 días', note: 'IAM: Cardiología ≤ 30 días', tone: 'blue' },
      { label: 'Ingreso / reingreso ECICEP', value: '≤ 30 días del alta', note: 'Hora solo con lab + ECG tomados', tone: 'amber' },
    ],
  },

  // ── Inicio ────────────────────────────────────────────────────────────────
  {
    id: 'acviam-plazos',
    type: 'criteria',
    tab: 'Inicio',
    color: 'teal',
    order: 10,
    title: 'Plazos por diagnóstico',
    items: [
      '━━━ ACV ━━━',
      'Notificación: < 24 horas',
      'Contacto telefónico: ≤ 5 días hábiles',
      'Visita domiciliaria: ≤ 10 días hábiles, solo si la pauta lo indica',
      'Neurología (GES): ≤ 10 días',
      'ECICEP: ≤ 30 días corridos',
      '━━━ IAM ━━━',
      'Notificación: < 24 horas',
      'Contacto telefónico: ≤ 7 días',
      'Cardiología (GES): ≤ 30 días',
      'ECICEP: ≤ 72 h post Cardiología, máx. 30 días',
    ],
  },
  {
    id: 'acviam-visita-no-obligatoria',
    type: 'alert',
    tab: 'Inicio',
    color: 'amber',
    order: 11,
    title: 'La visita domiciliaria no es obligatoria',
    content:
      'Se indica según la pauta telefónica y la situación clínica. Si no hay criterios de visita, el contacto telefónico es un seguimiento válido.',
  },
  {
    id: 'acviam-antecedentes',
    type: 'text',
    tab: 'Inicio',
    color: 'blue',
    order: 12,
    title: 'Por qué este protocolo',
    content:
      'El Servicio de Salud Ñuble promulgó en enero de 2024 el protocolo de acompañamiento y rehabilitación post alta IAM/ACV. En el HCSF Bulnes su implementación es parcial; este documento lo adapta a la realidad local para asegurar continuidad terapéutica y mejorar el pronóstico.',
  },
  {
    id: 'acviam-consideraciones',
    type: 'criteria',
    tab: 'Inicio',
    color: 'gray',
    order: 13,
    title: 'Consideraciones',
    items: [
      'Ante dudas, manda el protocolo del Servicio de Salud Ñuble.',
      'Discrepancias de responsabilidades: flujo habitual vía jefaturas o asesores de programa.',
      'Si la gestión ECICEP se duplica entre sectores, cada sector puede resolverla por acuerdo local.',
      'Sin cupo ECICEP en plazo: agendar control cardiovascular; no excluye el ingreso a ECICEP.',
    ],
  },

  // ── Llamada telefónica ────────────────────────────────────────────────────
  {
    id: 'acviam-tel-acv-camino',
    type: 'llamada_acv_assistant',
    tab: 'Llamada telefónica',
    subtab: 'ACV',
    order: 20,
  },
  {
    id: 'acviam-tel-acv-registro',
    type: 'criteria',
    tab: 'Llamada telefónica',
    subtab: 'ACV',
    color: 'gray',
    order: 21,
    title: 'Registro y gestiones',
    items: [
      '━━━ REGISTRO ━━━',
      'Planilla consolidada + RAYEN («Rescate inasistentes»). No se completan formularios.',
      'Sin respuesta: hasta 3 intentos registrados; luego rescate por equipo PSCV.',
      '━━━ QUIÉN GESTIONA ━━━',
      'La visita la agenda el encargado de sector, sin visado médico.',
      'El resto lo activa el médico asesor PSCV en su gestión bisemanal: mantener la planilla al día.',
      'Fuera de ese tiempo, solo renovación de recetas cardiovasculares o especialidad pendiente vía GES, con aviso por correo al médico asesor.\n~En su ausencia: subrogante cardiovascular, médico de policlínico, médico ECICEP o SDM.',
    ],
  },
  {
    id: 'acviam-tel-iam-camino',
    type: 'llamada_iam_assistant',
    tab: 'Llamada telefónica',
    subtab: 'IAM',
    order: 25,
  },

  // ── ACV ───────────────────────────────────────────────────────────────────
  {
    id: 'acviam-acv-alta',
    type: 'flowchart',
    tab: 'ACV',
    subtab: 'Paso a paso',
    color: 'blue',
    order: 30,
    title: 'Al alta hospitalaria · día 0',
    description: 'Médico tratante',
    details: [
      'Epicrisis con evolución clínica y al menos una escala de dependencia (mRS).',
      'Receta por 30 días.',
      'IC y receta GES → ecocardiograma transtorácico y doppler carotídeo',
      '~El doppler se omite si hubo AngioTAC de carótidas en la hospitalización.',
      '~Holter de ritmo según disponibilidad local.',
      'IC a Neurología HHM → control post alta garantizado en 10 días, telemático o presencial.',
      'IC a Kinesioterapia, Terapia Ocupacional y/o Fonoaudiología.',
      'Indicaciones al alta → «Seguimiento ACV APS» y «Control ECICEP dentro de 30 días».',
      'Barthel ≤ 35 o excepción justificada → avisar desde el hospital al referente de postrados (PADDS).',
      '~Si ya pertenecía al programa, indicar el reingreso.',
    ],
  },
  {
    id: 'acviam-acv-notificacion',
    type: 'flowchart',
    tab: 'ACV',
    subtab: 'Paso a paso',
    color: 'blue',
    order: 31,
    title: 'Notificación · < 24 h',
    description: 'Enfermería y oficina GES',
    details: [
      'Enfermería sube la IC a MLE y, idealmente, entrega la fecha antes del alta.',
      'Completa el registro de educación.',
      'Envía a GES la planilla de egresos ACV.',
      'GES gestiona las recetas de exámenes y separa por sector y microrred.',
    ],
  },
  {
    id: 'acviam-acv-sector',
    type: 'flowchart',
    tab: 'ACV',
    subtab: 'Paso a paso',
    color: 'teal',
    order: 32,
    title: 'Seguimiento por el sector',
    description: 'TENS / enfermería de sector y TENS ECICEP',
    details: [
      'Cargar la planilla diaria en la pestaña del sector de la planilla consolidada.',
      'Llamada ≤ 5 días hábiles con la pauta de 7 ítems → ver pestaña «Llamada telefónica».',
      'Visita domiciliaria ≤ 10 días hábiles si la pauta lo indica.',
      '~Registro RAYEN: «Visita domiciliaria de procedimiento persona con dependencia leve o moderada».',
      'TENS ECICEP gestiona laboratorio + ECG e informa las fechas al usuario.',
      'En todo contacto preguntar por rehabilitación → problemas al encargado de rehabilitación ACV.',
    ],
  },
  {
    id: 'acviam-acv-escenarios',
    type: 'criteria',
    tab: 'ACV',
    subtab: 'Paso a paso',
    color: 'amber',
    order: 33,
    title: 'Después de la visita',
    items: [
      'Puede asistir: ECICEP gestiona lab + ECG y agenda, sin otra visita.',
      'Dependencia severa: derivar a referente PADDS.',
      'No asiste ni cumple PADDS: VDI precoz con referente de sector, idealmente con médico.',
    ],
  },
  {
    id: 'acviam-acv-controles',
    type: 'flowchart',
    tab: 'ACV',
    subtab: 'Paso a paso',
    color: 'purple',
    order: 34,
    title: 'Neurología e ingreso ECICEP',
    details: [
      'Control con Neurología ≤ 10 días → presencial en HCSF o HHM, Tele Neurología o Salud Digital.',
      '~El especialista ajusta tratamiento, deriva, pide estudios y extiende receta ≥ 30 días si cambia fármacos.',
      '~Si no puede ir al HHM, avisar para control en Bulnes o telemático. Las horas las asigna solo el HHM.',
      'ECICEP confirma las fechas de laboratorio + ECG y vigila la asistencia.',
      'Con ambos tomados → ingreso o reingreso ECICEP ≤ 30 días del alta, priorizando médico.',
      'No puede asistir y ya se gestionó VDI o PADDS → el médico asesor puede extender las indicaciones del especialista.',
      'Inasistente a ECICEP → médico asesor y referente ECICEP reagendan con SOME.',
    ],
  },
  {
    id: 'acviam-acv-cierre',
    type: 'criteria',
    tab: 'ACV',
    subtab: 'Paso a paso',
    color: 'green',
    order: 35,
    title: 'Cierre del flujo',
    items: [
      'Receta vigente.',
      'Neurología con estudio etiológico avanzado o completo.',
      'ECICEP realizado, o en VDI de sector, o en PADDS.',
      '━━━ EGRESO DESDE OTRO CENTRO ━━━',
      'HHM u otro centro: la continuidad sigue en APS Bulnes.',
      'Llega por la plataforma ACV/IAM o el referente ECICEP SSÑ.',
      'Plazos no GES desde la recepción del caso.',
    ],
  },
  {
    id: 'acviam-acv-mermaid',
    type: 'mermaid',
    tab: 'ACV',
    subtab: 'Flujograma',
    color: 'blue',
    order: 39,
    title: 'Flujograma operativo ACV',
    content: `flowchart TD
    A["Alta hospitalaria · día 0<br/>Epicrisis + mRS · Receta 30 días<br/>IC Neurología · Receta GES estudios"] --> B["Notificación de egreso<br/>GES → sector · < 24 h"]
    B --> C["Primer contacto telefónico<br/>≤ 5 días hábiles · pauta 21 pts"]
    C -->|"3 intentos fallidos"| R["Rescate por equipo PSCV"]
    C --> D{"Resultado de la pauta"}
    D -->|"14–21 e ítems 6 y 7 ≥ 2"| E["Seguimiento ambulatorio<br/>sin VD"]
    D -->|"7–13, ítem 6 o 7 < 2, caídas"| F["Requiere visita domiciliaria"]
    D -->|"< 7"| G["Situación prioritaria<br/>VD + aviso a médico y referente"]
    F --> V["Primera visita domiciliaria<br/>≤ 10 días hábiles"]
    G --> V
    V --> H{"Escenario posterior a la visita"}
    E -->|"Sin VD → directo a control ECICEP"| I
    H --> I["Puede asistir presencialmente<br/>ECICEP: lab + ECG y agenda"]
    H --> J["Dependencia severa<br/>referente PADDS"]
    H --> K["No asiste ni cumple PADDS<br/>VDI precoz"]
    I --> L["Control con Neurología<br/>GES ≤ 10 días"]
    J --> L
    K --> L
    L --> M["Ingreso / reingreso ECICEP<br/>≤ 30 días"]
    M --> N["Cierre del flujo"]`,
  },

  // ── IAM ───────────────────────────────────────────────────────────────────
  {
    id: 'acviam-iam-alta',
    type: 'flowchart',
    tab: 'IAM',
    subtab: 'Paso a paso',
    color: 'red',
    order: 40,
    title: 'Al alta hospitalaria · día 0',
    description: 'Médico tratante y enfermería',
    details: [
      'Epicrisis y receta por 30 días.',
      'IC a Cardiología HHM para control post alta.',
      'Indicaciones al alta → «Seguimiento IAM APS» y «Control ECICEP dentro de 30 días».',
      'Enfermería sube la IC a MLE, completa la educación y envía la planilla de egresos a GES.',
      'GES separa por sector y microrred → < 24 h.',
    ],
  },
  {
    id: 'acviam-iam-sector',
    type: 'flowchart',
    tab: 'IAM',
    subtab: 'Paso a paso',
    color: 'teal',
    order: 41,
    title: 'Seguimiento por el sector',
    description: 'TENS de sector y TENS ECICEP',
    details: [
      'Cargar la planilla diaria en la planilla consolidada IAM.',
      'Llamada ≤ 7 días → ver pestaña «Llamada telefónica».',
      'En la misma llamada → agendar laboratorio + ECG y el ingreso ECICEP.',
    ],
  },
  {
    id: 'acviam-iam-controles',
    type: 'flowchart',
    tab: 'IAM',
    subtab: 'Paso a paso',
    color: 'purple',
    order: 42,
    title: 'Cardiología e ingreso ECICEP',
    details: [
      'Control con Cardiología ≤ 30 días → ajuste terapéutico, estudios y contrarreferencia a APS.',
      'ECICEP confirma las fechas de laboratorio + ECG y vigila la asistencia.',
      'Con ambos tomados → control APS ≤ 72 h hábiles post Cardiología, nunca más de 30 días del alta.',
      'Inasistente a ECICEP → médico asesor y referente ECICEP reagendan con SOME.',
    ],
  },
  {
    id: 'acviam-iam-cierre',
    type: 'criteria',
    tab: 'IAM',
    subtab: 'Paso a paso',
    color: 'green',
    order: 43,
    title: 'Cierre del flujo',
    items: [
      'Receta vigente.',
      'Evaluado por Cardiología.',
      'Ingreso o reingreso ECICEP realizado.',
    ],
  },
  {
    id: 'acviam-iam-mermaid',
    type: 'mermaid',
    tab: 'IAM',
    subtab: 'Flujograma',
    color: 'red',
    order: 49,
    title: 'Flujograma operativo IAM',
    content: `flowchart TD
    A["Alta hospitalaria · día 0<br/>Epicrisis · Receta 30 días<br/>IC Cardiología HHM"] --> B["Notificación de egreso<br/>GES → sector · < 24 h"]
    B --> C["Primer contacto telefónico<br/>≤ 7 días"]
    C -->|"3 intentos fallidos"| R["Rescate por equipo PSCV"]
    C --> D["Preparación ECICEP<br/>lab + ECG en el mismo contacto"]
    D --> E["Control con Cardiología<br/>GES ≤ 30 días"]
    E --> F["Ingreso / reingreso ECICEP<br/>≤ 72 h post Cardiología<br/>máx. 30 días del alta"]
    F -->|"Inasistente"| S["Médico asesor + ECICEP<br/>reagendan con SOME"]
    F --> G["Cierre del flujo"]`,
  },

  // ── Equipo ────────────────────────────────────────────────────────────────
  {
    id: 'acviam-equipo-medicos',
    type: 'criteria',
    tab: 'Equipo',
    color: 'blue',
    order: 60,
    title: 'Médicos',
    items: [
      '━━━ MÉDICO ASESOR PSCV ━━━',
      'Supervisa la implementación y cada etapa del seguimiento ACV e IAM.',
      'Colabora con los estudios etiológicos (doppler carotídeo, ecocardiograma, Holter).',
      'Enlaza dependencia severa con PADDS y da continuidad con VDI a quien no puede asistir.',
      'Registra en la plataforma ACV/IAM y cruza con la planilla local para captar egresos del HHM.',
      'Deriva a ECICEP en plazo (30 días ACV; 48–72 h post Cardiología IAM) según riesgo G1–G3.',
      'Coordina con SOME el rescate de inasistentes y notifica al sector los incumplimientos.',
      '━━━ MÉDICOS APS ━━━',
      'Realizan el ingreso / control ECICEP y su registro.',
      'Revisan epicrisis, especialidad y exámenes; renuevan receta y piden estudios pendientes.',
      '━━━ MÉDICO ECICEP ━━━',
      'Apoya la solicitud de exámenes previos y supervisa los ingresos.',
      '━━━ MÉDICO DE FAMILIA ━━━',
      'Asesora al equipo cardiovascular y ECICEP en la implementación.',
    ],
  },
  {
    id: 'acviam-equipo-sector',
    type: 'criteria',
    tab: 'Equipo',
    color: 'teal',
    order: 61,
    title: 'Sector y ECICEP',
    items: [
      '━━━ TENS DE SECTOR ━━━',
      'Traspasa la planilla diaria y hace el primer contacto telefónico.',
      'Realiza la primera visita ACV cuando corresponde, valorando criterios PADDS.',
      'Revisa exámenes y especialidad e informa al médico asesor.',
      '━━━ ENFERMERA/O O REFERENTE DE SECTOR ━━━',
      'Primera visita ACV y VDI con plan de cuidado integral para quien no puede asistir.',
      '━━━ TENS ECICEP ━━━',
      'Gestiona laboratorio + ECG y agenda el ingreso ECICEP dentro de 30 días.',
      'Revisa las nóminas de rescate del médico asesor.',
      '━━━ ENCARGADO/A DE POLICLÍNICO ━━━',
      'Supervisa las etapas de TENS de sector y remite dificultades.',
    ],
  },
  {
    id: 'acviam-equipo-apoyo',
    type: 'criteria',
    tab: 'Equipo',
    color: 'gray',
    order: 62,
    title: 'Apoyo',
    items: [
      '━━━ EQUIPO GES ━━━',
      'Clasifica y remite la planilla diaria en < 24 h; vigila garantías y envía a la microrred.',
      '━━━ REFERENTE PADDS ━━━',
      'Evalúa a los derivados y garantiza al menos una visita médica a quienes ingresan.',
      '━━━ REHABILITACIÓN ACV ━━━',
      'Gestiona la rehabilitación y la registra en la plataforma ACV/IAM.',
      '━━━ QUÍMICO FARMACÉUTICO ━━━',
      'Continuidad de fármacos del alta, fuera de arsenal, antiplaquetarios y anticoagulantes.',
      '━━━ SOME ━━━',
      'Agenda ECICEP y descompensados; reprograma controles pendientes.',
    ],
  },

  // ── Registros ─────────────────────────────────────────────────────────────
  {
    id: 'acviam-registro-acv',
    type: 'criteria',
    tab: 'Registros',
    color: 'teal',
    order: 70,
    title: 'Planilla ACV consolidada',
    description: 'Cuatro sectores en un solo Excel, compartido con GES, policlínico, ECICEP, médico de familia, médico asesor y SOME.',
    items: [
      'Sector: datos demográficos, contacto telefónico con intentos, visita, destino post visita y control por especialidad.',
      'Referente ECICEP: solicitud y toma de laboratorio + ECG y fecha ECICEP.',
      'Médico asesor PSCV: TAC y AngioTAC intrahospitalarios, mRS de egreso y control por Neurología.',
    ],
  },
  {
    id: 'acviam-registro-iam',
    type: 'criteria',
    tab: 'Registros',
    color: 'red',
    order: 71,
    title: 'Planilla IAM consolidada',
    description: 'Misma planilla compartida, con los estudios cardiológicos.',
    items: [
      'Sector: datos demográficos, contacto telefónico y control por especialidad.',
      'Referente ECICEP: laboratorio + ECG y fecha ECICEP.',
      'Médico asesor PSCV: control por Cardiología.',
    ],
  },
  {
    id: 'acviam-registro-otros',
    type: 'criteria',
    tab: 'Registros',
    color: 'gray',
    order: 72,
    title: 'Planilla diaria y plataforma',
    items: [
      'Planilla diaria: servicios clínicos → GES → sectores, con copia al médico asesor PSCV.',
      'Plataforma ACV/IAM (SSÑ): el médico registra el control post alta y supervisa el registro de educación de enfermería.\n~Inconsistencias a la referente (enfermera Turno 6).',
      'La fecha ECICEP se registra solo cuando laboratorio y ECG están tomados.',
    ],
  },
];

const topicPayload = {
  name: TOPIC_NAME,
  title: TOPIC_NAME,
  category_id: CATEGORY_ID,
  subcategory: 'Cardiovascular',
  status: 'draft',
  description:
    'Protocolo local de acompañamiento y rehabilitación de usuarios dados de alta del HCSF Bulnes con diagnóstico de ACV o IAM.',
  tags: ['PSCV', 'ACV', 'IAM', 'Seguimiento post alta', 'ECICEP', 'Barthel', 'Protocolo local'],
  order: 90,
  authors: ['Dr. Fernando Alvarado Caro'],
  last_updated: new Date().toISOString(),
  layout_mode: 'protocol',
  tipo_contenido: ['contenido_medico'],
  has_local_protocol: true,
  content_blocks,
  related_tools: [
    { tool_id: 'barthel-abreviado', label: 'Barthel abreviado — seguimiento ACV' },
  ],
  protocol_code: 'Programa de Salud Cardiovascular',
  protocol_edition: 'Borrador',
  protocol_date: '2026-11-01',
  protocol_authors: [{ name: 'Dr. Fernando Alvarado Caro', role: 'Elaborador' }],
  protocol_objective:
    'Asegurar la continuidad terapéutica y la rehabilitación de usuarios egresados por ACV o IAM, articulando estamentos y niveles asistenciales desde el alta.',
  protocol_participants: ['Médico asesor PSCV', 'Médicos APS y ECICEP', 'TENS y enfermería de sector', 'Equipo GES', 'PADDS', 'Químico farmacéutico', 'SOME'],
};

async function main() {
  const { data: existing, error: findError } = await supabase
    .from('topics')
    .select('id,name,status')
    .eq('category_id', CATEGORY_ID)
    .eq('name', TOPIC_NAME)
    .maybeSingle();
  if (findError) throw findError;

  const tabs = {};
  for (const b of content_blocks) {
    const key = [b.tab || '(sin tab)', b.subtab].filter(Boolean).join(' › ');
    tabs[key] = (tabs[key] || 0) + 1;
  }
  console.log('Bloques por pestaña:', tabs);

  if (!APPLY) {
    console.log(JSON.stringify({ mode: 'dry-run', existing, blocks: content_blocks.length }, null, 2));
    return;
  }

  const query = existing?.id
    ? supabase.from('topics').update(topicPayload).eq('id', existing.id)
    : supabase.from('topics').insert({ ...topicPayload, published_date: new Date().toISOString() });
  const { data, error } = await query.select('id,name,status').single();
  if (error) throw error;
  console.log(JSON.stringify({ action: existing?.id ? 'updated' : 'inserted', topic: data }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
