/**
 * Crea/actualiza el protocolo HCSFB 173 — Ubicación segura y vigilancia de pacientes
 * con patología psiquiátrica descompensada en el Servicio Médico-Quirúrgico.
 *
 * Fuente: "173. Potocolo Ubicación y Vigilancia de pctes con tapologia psiquitrica
 * descompensada HCSFB.pdf" (Res. Exenta N.º 2818, 04-12-2026). Texto extraído con OCR local.
 *
 * Uso:
 *   node --env-file=.env scripts/insert-hcsfb-173-ubicacion-psiquiatrica-v1.mjs <ruta-pdf>
 *   node --env-file=.env scripts/insert-hcsfb-173-ubicacion-psiquiatrica-v1.mjs <ruta-pdf> --apply
 */
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { readFile } from 'fs/promises';

const CATEGORY_ID = '696ea6ff245ef362de4f431d'; // Hospitalizados
const CODE = 'HCSFB 173';
const TOPIC_NAME = 'Ubicación Segura y Vigilancia de Pacientes con Patología Psiquiátrica Descompensada';
const STORAGE_PATH = 'protocolos/hospitalizados/hcsfb-173-ubicacion-vigilancia-psiquiatrica.pdf';
const PDF_PATH = process.argv.slice(2).find((a) => !a.startsWith('--'));
const APPLY = process.argv.includes('--apply');

// Protocolos relacionados (vínculo bidireccional)
const REF = {
  gcl110: { id: '64dfc162-38ac-40c9-8cff-2e898bd40988', label: 'GCL 1.10 — Manejo de Pacientes con Intento Suicida en Urgencias' },
  h165: { id: '099cba54-aec4-4d2b-9760-64b5302fe77e', label: 'HCSFB 165 — Activación y Respuesta Rápida para Pacientes Hospitalizados con Diagnóstico Psiquiátrico' },
  h159: { id: '13e6128f-882a-4a19-8e18-47cbf13203eb', label: 'HCSFB 159 — Contención Farmacológica y No Farmacológica en Agitación Psicomotora' },
  gcl19: { id: '9e0b3406-9055-43a4-8a75-bf6d290bceb4', label: 'GCL 1.9 — Procedimiento de Contención Física en Paciente Hospitalizado' },
  h166: { id: 'fa57bf50-f39c-4438-af5e-bfa33be36fce', label: 'HCSFB 166 — Criterios de Ingreso, Derivación y Egreso de Pacientes con Diagnóstico de Salud Mental' },
};

const supabase = createClient(
  process.env.VITE_SUPABASE_URL || 'https://gcuevpxondfepbowvyqa.supabase.co',
  process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_eCS95aS_Aw3SAJnoZvLO1g_erOAjCkh'
);

const ref = (id, tab, key) => ({
  id, type: 'reference', tab, title: 'Ver también',
  reference_type: 'topic', reference_id: REF[key].id, reference_label: REF[key].label,
});

const MAIN_CHART = `flowchart TD
    A(["Paciente con patología psiquiátrica<br/>descompensada o riesgo conductual"]):::inicio --> B["Médico tratante / de turno<br/>evaluación clínica y estratificación"]
    B --> C{"Nivel de riesgo"}
    C -->|Bajo| D["Cama estándar<br/>supervisión habitual"]:::bajo
    C -->|Moderado| E["Barrido de la habitación<br/>(Anexo 1)"]:::moderado
    C -->|Alto| F["Barrido exhaustivo<br/>(Anexo 1)"]:::alto
    E --> E2["Cama cerca de la estación<br/>control cada 6 h"]:::moderado
    F --> F2["Visibilidad directa y continua<br/>vigilancia cada 2–4 h<br/>avisar a jefatura y seguridad"]:::alto
    F2 --> G{"¿Indicación médica<br/>de derivar a HCHM?"}
    G -->|Sí| H["Derivación formal por SGH<br/>vigilancia continua 1:1"]:::alto
    H --> I(["Traslado a HCHM<br/>con resumen de derivación"]):::fin
    G -->|No| R{"¿Se estabiliza?"}
    D --> R
    E2 --> R
    R -->|Sí| K(["Alta con seguimiento<br/>ambulatorio en salud mental"]):::fin
    R -->|No o cambia la conducta| L["Reevaluar y<br/>reestratificar el riesgo"]:::inicio
    classDef inicio fill:#eef2ff,stroke:#818cf8,color:#312e81
    classDef bajo fill:#dcfce7,stroke:#22c55e,color:#14532d
    classDef moderado fill:#fef3c7,stroke:#f59e0b,color:#78350f
    classDef alto fill:#fee2e2,stroke:#ef4444,color:#7f1d1d
    classDef fin fill:#e0f2fe,stroke:#38bdf8,color:#0c4a6e`;

const MEDIDAS_CHART = `flowchart TD
    A(["Paciente ya ubicado"]):::inicio --> B{"¿Qué riesgo<br/>adicional presenta?"}
    B -->|Fuga| C["Lejos de salidas<br/>avisar a seguridad<br/>más rondas<br/>salir solo acompañado"]:::fuga
    B -->|Caída o alteración<br/>conductual| D["Cama baja y frenada<br/>barandas en alto<br/>timbre y luz nocturna<br/>cerca de baño asistido"]:::caida
    B -->|Riesgo inminente para<br/>sí o terceros| E["Contención farmacológica<br/>y/o física con indicación<br/>escrita y reevaluación"]:::alto
    C --> F(["Registrar en ficha<br/>clínica / SGH"]):::fin
    D --> F
    E --> F
    classDef inicio fill:#eef2ff,stroke:#818cf8,color:#312e81
    classDef fuga fill:#ede9fe,stroke:#8b5cf6,color:#4c1d95
    classDef caida fill:#fef3c7,stroke:#f59e0b,color:#78350f
    classDef alto fill:#fee2e2,stroke:#ef4444,color:#7f1d1d
    classDef fin fill:#e0f2fe,stroke:#38bdf8,color:#0c4a6e`;

const content_blocks = [
  // ─── Protocolo ───────────────────────────────────────────────
  {
    id: 'h173-objetivo', type: 'text', tab: 'Protocolo', order: 10, title: 'Objetivo y alcance',
    content: [
      'El HCSF de Bulnes **no cuenta con servicio de hospitalización psiquiátrica**, pero el servicio médico-quirúrgico hospitaliza habitualmente pacientes con patología psiquiátrica descompensada. Este protocolo estandariza **dónde y cómo ubicarlos según su riesgo, qué vigilancia adoptar y cuándo derivar** a hospitalización psiquiátrica en el HCHM, para disminuir eventos adversos (autolesión, fuga, agresión a terceros, caída).',
      '',
      '**Pacientes incluidos:** adultos hospitalizados en el servicio médico-quirúrgico con psicosis, trastorno afectivo bipolar, depresión, trastorno de personalidad, delirium, síndrome de abstinencia de alcohol y drogas, o riesgo autolítico o conductual de cualquier etiología.',
      '',
      '**Aplica a:** médicos, enfermería, TENS, auxiliares de servicio, equipo de seguridad y equipo psicosocial (psicología y/o trabajo social, cuando estén disponibles).',
    ].join('\n'),
  },
  {
    id: 'h173-alerta-suicidio', type: 'alert', tab: 'Protocolo', order: 20, color: 'red',
    title: 'Ideación, conducta o intento suicida',
    content: 'La evaluación y el manejo clínico se realizan conforme al Protocolo de Manejo de Pacientes con Intento Suicida GCL 1.10 vigente. Este protocolo define solo la ubicación y la vigilancia en sala.',
  },
  {
    id: 'h173-estratificacion', type: 'table', tab: 'Protocolo', order: 30, color: 'blue',
    title: 'Estratificación de riesgo',
    description: 'La define el médico tratante o de turno; enfermería aplica la ubicación y organiza la vigilancia.',
    headers: ['Nivel', 'Criterios clínicos', 'Ubicación', 'Vigilancia'],
    rows: [
      ['**Bajo**', 'Antecedente psiquiátrico estable, sin ideación suicida activa, sin conducta de riesgo actual.', 'Cama estándar del servicio.', 'Supervisión habitual de enfermería según rutina del servicio.'],
      ['**Moderado**', 'Ideación suicida pasiva sin plan; delirium leve; agitación leve a moderada controlada; intento suicida antiguo (> 1 año) sin factores de riesgo actuales.', 'Cama cercana a la estación de enfermería; evitar extremos de pasillo; evitar habitación compartida con pacientes frágiles o inmunodeprimidos.', 'Control de enfermería cada 6 h o según indicación médica; reportar cambios al médico tratante.'],
      ['**Alto**', 'Ideación suicida activa con plan; intento suicida reciente (< 72 h o durante la hospitalización actual); agitación psicomotora severa; heteroagresividad.', 'Habitación con visibilidad directa y continua desde la estación, sin objetos de riesgo, próxima a una salida controlada, o derivar a hospitalización psiquiátrica en el HCHM.', 'Cada 2–4 h mientras se gestiona el traslado; notificar a jefatura y equipo de seguridad.'],
    ],
  },
  {
    id: 'h173-alerta-alto', type: 'alert', tab: 'Protocolo', order: 35, color: 'amber',
    title: 'Riesgo alto en espera de traslado al HCHM',
    content: 'Una vez indicada la derivación, el paciente permanece con vigilancia continua (1:1) en la ubicación de riesgo alto hasta el traslado (punto 6.6). La contención farmacológica y/o física solo se indica ante riesgo inminente para el paciente o terceros, con indicación médica escrita, tiempo acotado y reevaluación periódica.',
  },
  {
    id: 'h173-proceso', type: 'flowchart', tab: 'Protocolo', order: 40, color: 'blue',
    title: 'Secuencia de actuación',
    description: 'Desde la identificación del paciente hasta el término del proceso.',
    details: [
      'Identificar al paciente con patología psiquiátrica descompensada, riesgo conductual o antecedente de riesgo autolítico.',
      'Médico tratante o de turno: evaluación clínica inicial y estratificación de riesgo (bajo, moderado o alto).',
      'Riesgo moderado o alto: enfermería y/o TENS realizan el barrido de la habitación antes de ubicar al paciente (Anexo 1).',
      'Ubicar según el nivel de riesgo y los principios generales (ver pestaña Ubicación).',
      'Aplicar las medidas adicionales si hay riesgo de fuga, de caída o alteración conductual.',
      'Organizar la vigilancia del nivel de riesgo; TENS reporta oportunamente cualquier cambio conductual.',
      'Riesgo alto: notificar a jefatura y seguridad; evaluar derivación al HCHM.',
      'Registrar en SGH la estratificación y las medidas de ubicación adoptadas.',
      'Término: alta con seguimiento ambulatorio en salud mental, o traslado al HCHM con la información clínica y de riesgo en la epicrisis o el resumen de derivación.',
    ],
  },
  ref('h173-ref-gcl110', 'Protocolo', 'gcl110'),

  // ─── Ubicación ───────────────────────────────────────────────
  {
    id: 'h173-mapa', type: 'ward_map', tab: 'Ubicación', order: 10,
    title: 'Mapa simulado del servicio',
    description: 'Selecciona un nivel de riesgo para ver qué camas son adecuadas.',
    footnote: 'Esquema genérico para orientar la decisión: aplica los mismos criterios a la distribución real de las camas del servicio médico-quirúrgico.',
  },
  {
    id: 'h173-principios', type: 'criteria', tab: 'Ubicación', order: 20, color: 'green',
    title: 'Principios generales de ubicación',
    items: [
      'Priorizar la visibilidad directa desde la estación de enfermería.',
      'Evitar habitaciones aisladas, extremos de pasillo o con baja supervisión.',
      'Ubicar cerca de la estación de enfermería y de un baño asistido.',
      'Evitar la proximidad con pacientes vulnerables, inmunodeprimidos o de edad avanzada.',
      'Evaluar la habitación antes del ingreso (barrido): el servicio no es un ambiente resistente a ligadura, por lo que la mitigación depende de una revisión proactiva y documentada en cada caso.',
    ],
  },
  {
    id: 'h173-fuga', type: 'criteria', tab: 'Ubicación', order: 30, color: 'purple',
    title: 'Paciente con riesgo de fuga',
    items: [
      'Evitar camas próximas a puertas de salida o vías de escape.',
      'Informar al equipo de seguridad del hospital.',
      'Reforzar la supervisión, aumentando la frecuencia de rondas.',
      'Considerar restricción de salida de la unidad, solo con acompañamiento.',
      'Registrar en la ficha clínica la condición de riesgo de fuga y las medidas adoptadas.',
    ],
  },
  {
    id: 'h173-caida', type: 'criteria', tab: 'Ubicación', order: 40, color: 'amber',
    title: 'Paciente con riesgo de caída y alteración conductual',
    items: [
      'Cama en posición baja, con frenos de las ruedas activados.',
      'Barandas en alto.',
      'Timbre de llamada accesible, considerando la capacidad cognitiva del paciente para usarlo.',
      'Iluminación adecuada, incluida luz nocturna.',
      'Cercanía a baño asistido.',
      'Considerar contención torácica según indicación médica y normativa institucional, evaluando riesgo-beneficio y con reevaluación periódica.',
    ],
  },

  // ─── Barrido ─────────────────────────────────────────────────
  {
    id: 'h173-barrido-checklist', type: 'checklist', tab: 'Barrido', order: 10,
    title: 'Barrido de la habitación (Anexo 1)',
    sections: [
      {
        label: 'Antes de ubicar a un paciente de riesgo moderado o alto — retirar o marcar "no aplica"',
        items: [
          'Cables, cordones, cinturones u otros elementos que puedan usarse como ligadura',
          'Elementos cortopunzantes (rastrillos, tijeras, vidrio)',
          'Bolsas plásticas',
          'Encendedores o fósforos',
          'Medicamentos o sustancias de uso personal no supervisado',
          'Dispositivos médicos no esenciales para el cuidado inmediato',
        ],
      },
      {
        label: 'Riesgo alto: además, barrido exhaustivo',
        items: [
          'Ropa de cama con cordones extensos',
          'Vidrio y elementos cortopunzantes del entorno',
          'Dispositivos médicos no esenciales para el cuidado inmediato',
        ],
      },
    ],
  },
  {
    id: 'h173-barrido-registro', type: 'criteria', tab: 'Barrido', order: 20, color: 'blue',
    title: 'Registro del barrido',
    items: [
      'Lo realizan enfermería y/o TENS; el médico jefe de servicio supervisa su cumplimiento.',
      'El formulario del Anexo 1 consigna: identificación del paciente, N.º de cama, responsable de la evaluación y fecha/hora.',
      'Se completa en el registro institucional (papel o SGH). Esta lista es solo una guía y no guarda datos del paciente.',
    ],
  },

  // ─── Derivación ──────────────────────────────────────────────
  {
    id: 'h173-derivacion', type: 'flowchart', tab: 'Derivación', order: 10, color: 'red',
    title: 'Derivación a hospitalización psiquiátrica (HCHM)',
    description: 'Pacientes de riesgo alto descompensados: ideación suicida activa con plan, intento reciente, agitación severa o heteroagresividad.',
    details: [
      'Indicación médica de derivación al HCHM, según el flujo de referencia y contrarreferencia vigente en la red del SSÑ.',
      'Mientras se gestiona: vigilancia continua (1:1) en la ubicación de riesgo alto.',
      'El médico tratante genera la derivación formal en SGH, consignando la estratificación de riesgo y las medidas de seguridad implementadas.',
      'Coordinar con la Unidad de Psiquiatría del HCHM.',
      'Trasladar con la información clínica y de riesgo consignada en el resumen de derivación.',
    ],
  },
  {
    id: 'h173-termino', type: 'criteria', tab: 'Derivación', order: 20, color: 'green',
    title: 'Término del proceso',
    items: [
      'Alta con indicación de seguimiento ambulatorio en salud mental, o',
      'Traslado a hospitalización psiquiátrica en el HCHM.',
      'En ambos casos: información clínica y de riesgo consignada en la epicrisis o en el resumen de derivación.',
    ],
  },
  {
    id: 'h173-registros', type: 'criteria', tab: 'Derivación', order: 30, color: 'blue',
    title: 'Registros obligatorios',
    items: [
      'SGH: estratificación de riesgo y medidas de ubicación adoptadas.',
      'Registro del barrido de la habitación previo a ubicar pacientes de riesgo moderado y alto (Anexo 1).',
      'Registro de derivaciones al HCHM.',
      'Registro de eventos adversos o incidentes de seguridad asociados a pacientes con patología psiquiátrica hospitalizados.',
    ],
  },
  ref('h173-ref-166', 'Derivación', 'h166'),

  // ─── Equipo ──────────────────────────────────────────────────
  {
    id: 'h173-equipo', type: 'criteria', tab: 'Equipo', order: 10, color: 'blue',
    title: 'Quién hace qué',
    items: [
      '━━━ MÉDICO TRATANTE / DE TURNO ━━━',
      'Evaluación clínica inicial y estratificación de riesgo.',
      'Indica la ubicación física y la vigilancia; decide la derivación al HCHM.',
      '━━━ ENFERMERA/O A CARGO ━━━',
      'Aplica los criterios de ubicación según la estratificación indicada.',
      'Coordina el barrido de la habitación y organiza la vigilancia según el nivel de riesgo.',
      '━━━ TENS ━━━',
      'Ejecuta las medidas de vigilancia indicadas.',
      'Acompaña al paciente en traslados dentro y fuera de la unidad.',
      'Reporta oportunamente cualquier cambio conductual al profesional a cargo.',
      '━━━ EQUIPO DE SEGURIDAD ━━━',
      'Apoya el manejo de pacientes con riesgo de fuga, auto o heteroagresividad.',
      'Resguarda los accesos de la unidad cuando se requiera.',
      '━━━ EQUIPO PSICOSOCIAL (PSICOLOGÍA / TRABAJO SOCIAL) ━━━',
      'Cuando esté disponible: apoya la evaluación de factores de riesgo social y familiar y la contención emocional del paciente y su familia.',
    ],
  },
  {
    id: 'h173-encargado', type: 'criteria', tab: 'Equipo', order: 20, color: 'purple',
    title: 'Jefe de Servicio Médico-Quirúrgico (encargado)',
    items: [
      'Difunde y vela por la aplicación del protocolo en el equipo del servicio.',
      'Supervisa el barrido previo a la ubicación de pacientes de riesgo moderado y alto.',
      'Mantiene actualizado el registro de eventos adversos asociados y de derivaciones al HCHM.',
      'Actualiza el protocolo ante cambios normativos o nueva evidencia clínica relevante.',
    ],
  },
  ref('h173-ref-165', 'Equipo', 'h165'),
  ref('h173-ref-159', 'Equipo', 'h159'),
  ref('h173-ref-gcl19', 'Equipo', 'gcl19'),

  // ─── Flujogramas ─────────────────────────────────────────────
  {
    id: 'h173-mermaid-general', type: 'mermaid', tab: 'Flujogramas', order: 10,
    title: 'Algoritmo de ubicación y vigilancia',
    description: 'Verde: riesgo bajo · Ámbar: moderado · Rojo: alto.',
    content: MAIN_CHART,
  },
  {
    id: 'h173-mermaid-medidas', type: 'mermaid', tab: 'Flujogramas', order: 20,
    title: 'Medidas adicionales según el riesgo asociado',
    content: MEDIDAS_CHART,
  },
];

const topicPayload = {
  id: randomUUID(),
  name: TOPIC_NAME,
  title: null,
  category_id: CATEGORY_ID,
  subcategory: 'Salud Mental',
  status: 'published',
  description: 'Ubicación física según riesgo (bajo, moderado, alto), barrido de la habitación, vigilancia y derivación al HCHM de pacientes psiquiátricos descompensados en el Servicio Médico-Quirúrgico.',
  order: 173,
  tags: ['psiquiatría', 'salud mental', 'hospitalizado', 'ubicación segura', 'vigilancia', 'riesgo suicida', 'riesgo de fuga', 'barrido', 'HCHM'],
  authors: {
    elaboradores: ['Dr. Ignacio San Martín Reyes', 'Dr. Vicente Aguilera N.'],
    revisores: ['Dra. Micaela Fasani Montagna'],
    aprobadores: ['Dr. Álvaro Lagos Llanos'],
  },
  last_updated: new Date().toISOString(),
  layout_mode: 'auto',
  tipo_contenido: ['protocolo'],
  clasificacion_ges: null,
  has_local_protocol: true,
  content_blocks,
  related_topics: [],
  related_tools: [],
  protocol_code: CODE,
  protocol_edition: 'Primera',
  protocol_date: 'Noviembre 2026',
  protocol_validity: 'Noviembre 2031',
  protocol_authors: [
    { name: 'Dr. Ignacio San Martín Reyes', role: 'Elaborador — Jefe Servicio Médico-Quirúrgico HCSFB' },
    { name: 'Dr. Vicente Aguilera N.', role: 'Elaborador — Jefe (s) Servicio Médico-Quirúrgico HCSFB' },
    { name: 'Dra. Micaela Fasani Montagna', role: 'Revisora — Subdirectora Médica HCSFB' },
    { name: 'Dr. Álvaro Lagos Llanos', role: 'Aprobador — Director HCSFB (Res. Exenta N.º 2818, 04-12-2026)' },
    { name: 'Nut. Carmen Gloria Gutiérrez V.', role: 'Visto bueno — Calidad y Seguridad del Paciente' },
  ],
  protocol_objective: 'Estandarizar los criterios de ubicación física, vigilancia y manejo de pacientes hospitalizados en el servicio médico-quirúrgico del HCSF de Bulnes con patología psiquiátrica descompensada o riesgo conductual, para disminuir eventos adversos mientras se estabiliza su condición y se define la conducta, incluida la derivación a hospitalización psiquiátrica en el HCHM.',
};

// Vínculo de vuelta desde protocolos relacionados
const BACKLINKS = ['gcl110', 'h165'];

async function addBacklinks(topicId) {
  for (const key of BACKLINKS) {
    const { data, error } = await supabase.from('topics').select('id,content_blocks').eq('id', REF[key].id).single();
    if (error) throw error;
    const blocks = data.content_blocks || [];
    const blockId = `ref-${key}-to-173`;
    if (blocks.some((b) => b.id === blockId)) { console.log(`  backlink ya existe en ${REF[key].label.split(' —')[0]}`); continue; }
    const refTab = blocks.find((b) => b.type === 'reference' && b.tab)?.tab || blocks.find((b) => b.tab)?.tab;
    const block = {
      id: blockId, type: 'reference', title: 'Ver también', reference_type: 'topic', reference_id: topicId,
      reference_label: `${CODE} — ${TOPIC_NAME}`,
      ...(refTab ? { tab: refTab } : {}),
    };
    if (!APPLY) { console.log(`  [dry] backlink en ${REF[key].label.split(' —')[0]} → pestaña ${refTab || '(sin pestañas)'}`); continue; }
    const { error: upErr } = await supabase.from('topics').update({ content_blocks: [...blocks, block] }).eq('id', REF[key].id);
    if (upErr) throw upErr;
    console.log(`  backlink agregado en ${REF[key].label.split(' —')[0]} (${refTab || 'sin pestaña'})`);
  }
}

async function main() {
  const { data: existing, error: findError } = await supabase
    .from('topics').select('id,name,protocol_file_url').eq('protocol_code', CODE).maybeSingle();
  if (findError) throw findError;

  const dist = {};
  for (const b of content_blocks) dist[b.tab] = (dist[b.tab] || 0) + 1;
  console.log(JSON.stringify({ mode: APPLY ? 'apply' : 'dry-run', existing, blocks: content_blocks.length, porPestana: dist, pdf: PDF_PATH || '(sin PDF)' }, null, 2));

  if (!APPLY) { await addBacklinks(existing?.id || '<nuevo>'); console.log('\nDry-run. Agrega --apply para escribir.'); return; }

  let protocol_file_url = existing?.protocol_file_url || null;
  if (PDF_PATH) {
    const bytes = await readFile(PDF_PATH);
    const { error } = await supabase.storage.from('files').upload(STORAGE_PATH, bytes, { contentType: 'application/pdf', upsert: true });
    if (error) throw error;
    protocol_file_url = supabase.storage.from('files').getPublicUrl(STORAGE_PATH).data.publicUrl;
  }
  const payload = { ...topicPayload, protocol_file_url };

  let topicId;
  if (existing?.id) {
    const upd = { ...payload }; delete upd.id;
    const { data, error } = await supabase.from('topics').update(upd).eq('id', existing.id).select('id,name').single();
    if (error) throw error;
    topicId = data.id; console.log('actualizado', data);
  } else {
    const { data, error } = await supabase.from('topics').insert(payload).select('id,name').single();
    if (error) throw error;
    topicId = data.id; console.log('insertado', data);
  }
  await addBacklinks(topicId);
}

main().catch((e) => { console.error(e); process.exit(1); });
