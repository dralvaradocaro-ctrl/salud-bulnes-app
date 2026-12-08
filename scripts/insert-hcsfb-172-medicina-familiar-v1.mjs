/**
 * Crea/actualiza el protocolo HCSFB 172 — Derivación a la consulta de especialidad
 * de Medicina Familiar.
 *
 * Fuente: "172.Protocolo de derivación a la consulta de especialidad de medi Familiar.pdf"
 * (Res. Exenta N.º 2653, 02-12-2026; vigente desde septiembre 2026 hasta septiembre 2031).
 *
 * Uso:
 *   node --env-file=.env scripts/insert-hcsfb-172-medicina-familiar-v1.mjs <ruta-pdf>
 *   node --env-file=.env scripts/insert-hcsfb-172-medicina-familiar-v1.mjs <ruta-pdf> --apply
 */
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { readFile } from 'fs/promises';

const CATEGORY_ID = '696ea6ff245ef362de4f431e'; // Policlínico
const CODE = 'HCSFB 172';
const TOPIC_NAME = 'Derivación a la Consulta de Especialidad de Medicina Familiar';
const STORAGE_PATH = 'protocolos/policlinico/hcsfb-172-derivacion-medicina-familiar.pdf';
const PDF_PATH = process.argv.slice(2).find((a) => !a.startsWith('--'));
const APPLY = process.argv.includes('--apply');

const supabase = createClient(
  process.env.VITE_SUPABASE_URL || 'https://gcuevpxondfepbowvyqa.supabase.co',
  process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_eCS95aS_Aw3SAJnoZvLO1g_erOAjCkh'
);

const FLOW_CHART = `flowchart TD
    U(["Médico/a de urgencia detecta<br/>caso en persona inscrita"]):::inicio --> S["Selector de demanda agenda<br/>hora de morbilidad<br/>si lo considera pertinente"]
    M(["Profesional médico detecta<br/>caso que cumple criterios"]):::inicio --> SIC["Emite SIC a<br/>Medicina Familiar"]
    S --> SIC
    F(["Médico/a de familia detecta<br/>caso en otra prestación"]):::inicio --> AUTO["Genera la SIC<br/>(autointerconsulta)"]
    N(["Profesional no médico<br/>pesquisa un caso"]):::inicio --> AC["Análisis de caso<br/>(equipo de sector)"]
    AC --> CC{"¿Cumple<br/>criterios?"}
    CC -->|Sí| SOL["Solicita a SOME agendar<br/>y genera la SIC<br/>(autointerconsulta)"]
    CC -->|No| SEC(["Continúa manejo en el<br/>equipo de sector"]):::fin
    SIC --> CONT["Médico/a contralor/a evalúa<br/>la pertinencia de la SIC"]
    CONT --> PER{"¿Solicitud<br/>pertinente?"}
    PER -->|No| DEV["Devuelve la SIC con<br/>observación en RAYEN"]:::alerta
    DEV -.->|corrige| SIC
    PER -->|Sí| AG["SOME agenda el cupo<br/>de especialidad"]:::some
    AUTO --> AG
    SOL --> AG
    AG --> DOM{"¿Dependencia severa<br/>o cuidados paliativos?"}
    DOM -->|No| BOX["Cupo en box"]:::some
    DOM -->|Sí| VD["SOME coordina con el equipo<br/>del programa y agenda en bloque<br/>de domicilio según calendario de visitas"]:::some
    BOX --> AT["Atención por especialista<br/>en Medicina Familiar"]:::atencion
    VD --> AT
    AT --> REG["Registro en RAYEN<br/>(consulta nueva o consulta médica<br/>medicina familiar) + plan de cuidado"]
    REG --> SEG{"¿Requiere<br/>seguimiento?"}
    SEG -->|Sí| CTL["Controles en agenda<br/>de especialidad"]:::atencion
    SEG -->|No| CR(["Contrarreferencia al equipo de sector<br/>(seguimiento compartido con la jefatura de sector)"]):::fin
    CTL --> CR
    classDef inicio fill:#eef2ff,stroke:#818cf8,color:#312e81
    classDef some fill:#e0f2fe,stroke:#38bdf8,color:#0c4a6e
    classDef atencion fill:#dcfce7,stroke:#22c55e,color:#14532d
    classDef alerta fill:#fee2e2,stroke:#f87171,color:#7f1d1d
    classDef fin fill:#f1f5f9,stroke:#94a3b8,color:#0f172a`;

const content_blocks = [
  // ─── Protocolo ───────────────────────────────────────────────
  {
    id: 'h172-objetivo', type: 'text', tab: 'Protocolo', order: 10, title: 'Objetivo y alcance',
    content: [
      'Establecer un **procedimiento único y conocido** por todo el equipo del Hospital de Bulnes para derivar de manera pertinente a la consulta de especialidad en Medicina Familiar: **qué casos se derivan, con qué información y por qué vía**, evitando derivaciones sin criterio y asegurando la continuidad y la coordinación del cuidado.',
      '',
      '**Aplica a** todo el equipo profesional que detecte personas o familias que puedan beneficiarse de una evaluación por Medicina Familiar: médicos/as, enfermeros/as, matrones/as, psicólogos/as, trabajadores/as sociales, nutricionistas, kinesiólogos/as, odontólogos/as y demás integrantes del equipo de salud.',
      '',
      '**Cubre** el proceso desde la detección del caso hasta la contrarreferencia al equipo de sector.',
    ].join('\n'),
  },
  {
    id: 'h172-alerta-condicion', type: 'alert', tab: 'Protocolo', order: 20, color: 'blue',
    title: 'La consulta se suma al equipo de sector, no lo reemplaza',
    content: 'Condición general: persona de la población inscrita/validada del Hospital de Bulnes. Se deriva cuando el caso requiere el aporte propio de la medicina familiar y no ha podido resolverse en el equipo de sector ni en los programas que correspondan, indicando con claridad qué se espera de la evaluación.',
  },
  {
    id: 'h172-proceso', type: 'flowchart', tab: 'Protocolo', order: 30, color: 'blue',
    title: 'Recorrido de una derivación',
    description: 'Todas las vías terminan en una SIC a Medicina Familiar agendada por SOME.',
    details: [
      'Detección del caso: profesional médico, profesional no médico (análisis de caso del sector), médico/a de familia en otra prestación o pesquisa desde urgencia.',
      'Se emite la SIC a la especialidad Medicina Familiar del Hospital de Bulnes en RAYEN, con el contenido mínimo exigido.',
      'El/la médico contralor/a evalúa la pertinencia; si no es pertinente, devuelve la SIC con observación en RAYEN.',
      'SOME agenda el cupo de especialidad: en box, o en bloque de domicilio si la persona es de dependencia severa o cuidados paliativos.',
      'Atención por especialista en Medicina Familiar, con plan de cuidado integrado al plan del equipo.',
      'Registro en RAYEN (consulta nueva o consulta médica medicina familiar) y plan de cuidado en la ficha.',
      'Si requiere seguimiento: controles en agenda de especialidad por autointerconsulta.',
      'Cierre: contrarreferencia al equipo de sector, con seguimiento compartido con la jefatura de sector.',
    ],
  },
  {
    id: 'h172-diferencia', type: 'criteria', tab: 'Protocolo', order: 40, color: 'green',
    title: 'Qué aporta la Medicina Familiar',
    items: [
      'Acompaña a la persona a lo largo de su curso de vida, dentro de su familia y su comunidad: el foco no es un órgano ni una enfermedad, sino la persona en su totalidad.',
      'Mira a la vez lo biológico, lo psicológico y lo social, y toma a la familia como unidad de atención.',
      'Aporta especialmente donde el contexto pesa tanto como la enfermedad: lo que enferma a la persona, o lo que sostiene su salud, está en su familia y su red de apoyo.',
      'Se incorpora dentro del Modelo de Atención Integral de Salud Familiar y Comunitaria (MAIS) y es distinta de las atenciones de medicina general.',
    ],
  },

  // ─── Criterios ───────────────────────────────────────────────
  {
    id: 'h172-inclusion', type: 'criteria', tab: 'Criterios', order: 10, color: 'green',
    title: 'Criterios de inclusión',
    description: 'Persona inscrita/validada en el Hospital de Bulnes y caso no resuelto en el equipo de sector ni en los programas.',
    items: [
      '━━━ A) COMPLEJIDAD CLÍNICA ━━━',
      'Polifarmacia (≥ 5 medicamentos), en especial polifarmacia excesiva (≥ 10), que podría beneficiarse de un plan de desprescripción y un seguimiento clínico más estrecho, con posterior contrarreferencia a su equipo o programa.',
      '━━━ B) COMPLEJIDAD PSICOSOCIAL (LA PERSONA Y SU CONTEXTO) ━━━',
      'La situación psicológica o social de la propia persona compromete su salud o su tratamiento: patología psiquiátrica descompensada o sin seguimiento, aislamiento o precariedad que dificultan el plan, o consulta repetida con trasfondo emocional que el manejo habitual no ha resuelto.',
      'Policonsulta (definición MAIS): > 7 consultas espontáneas en un año en el establecimiento, o en urgencia > 10 atenciones en 2 meses en adultos y > 3 atenciones en un mes en niños. Se deriva cuando el problema agudo ya se resolvió o se descartó, las consultas siguen y el equipo identifica detrás un problema psicosocial, familiar, de salud mental o de polifarmacia.',
      'No cumple el criterio de policonsulta la consulta repetida por una condición aguda en evolución o por un problema que todavía está en estudio.',
      '━━━ C) ATENCIÓN A LA FAMILIA ━━━',
      'Crisis del ciclo vital, normativa o no normativa, que está afectando la salud de algún integrante y supera lo que el equipo de sector puede contener.',
      'Persona cuidadora de alguien en situación de dependencia, con sobrecarga intensa objetivada (por ejemplo, Zarit abreviado) y cuya propia salud se está deteriorando.',
      'Necesidad de coordinar el cuidado de un integrante con enfermedad grave o compleja, o de evaluar a la familia en conjunto con herramientas sistémicas (genograma, evaluación del riesgo familiar) para ajustar el plan de salud.',
      'Persona en dependencia severa o en cuidados paliativos inscrita en el Hospital de Bulnes, cuando se espera un cambio concreto en el manejo (situación social aguda, sobrecarga de quien cuida o decisión de cuidado pendiente con la familia). Si el plan ya está definido y no hay conducta que modificar, no corresponde derivar.',
      'Las personas de dependencia severa o cuidados paliativos de otras comunas (Quillón, Santa Clara u otras) no se incluyen.',
      '━━━ D) VIOLENCIA Y VULNERACIÓN DE DERECHOS ━━━',
      'Se deriva el seguimiento de salud de los integrantes afectados (condiciones que se descompensaron, apoyo a la persona afectada y coordinación del componente de salud con el equipo), una vez activada la red de protección.',
      'La denuncia debe estar realizada, conforme a la normativa vigente y al protocolo interno de denuncia del establecimiento.',
    ],
  },
  {
    id: 'h172-alerta-denuncia', type: 'alert', tab: 'Criterios', order: 20, color: 'red',
    title: 'Sospecha de vulneración: primero la denuncia',
    content: 'El deber de denunciar recae en el/la profesional que pesquisa la sospecha, aunque además derive el caso. No se acepta una derivación con sospecha de vulneración si la denuncia no consta realizada. El resguardo de la persona y las acciones legales quedan a cargo de la red de protección.',
  },
  {
    id: 'h172-exclusion', type: 'criteria', tab: 'Criterios', order: 30, color: 'red',
    title: 'Criterios de exclusión o de no pertinencia',
    items: [
      'Corresponde a prestaciones propias de un programa o estrategia ya establecidos (ECICEP, PSCV, PROSAM, sala ERA/IRA): esos controles se atienden en la agenda regular, salvo que el motivo cumpla los criterios de inclusión. Si se beneficia del/de la médico de familia sin cumplirlos, se solicita por orden de atención interna.',
      'La persona no pertenece a la población inscrita/validada del establecimiento.',
      'Corresponde a otra especialidad o dispositivo (urgencia u otra derivación de nivel secundario).',
      'La solicitud llega sin diagnóstico, sin anamnesis o sin señalar qué situación se busca intervenir.',
      'Es solo un trámite administrativo (certificados, licencias, informes) sin evaluación clínica pendiente.',
    ],
  },

  // ─── Derivación ──────────────────────────────────────────────
  {
    id: 'h172-vias', type: 'flowchart', tab: 'Derivación', order: 10, color: 'blue',
    title: 'Vías de ingreso',
    description: 'Todas terminan en una SIC a Medicina Familiar y se agendan por SOME.',
    details: [
      'a) Profesional médico: el/la médico que detecta un caso que cumple criterios emite la SIC a Medicina Familiar en RAYEN. Ingresa a la lista de espera de SOME y el/la médico contralor/a evalúa su pertinencia.',
      'b) Profesional no médico: presenta el caso en el análisis de caso del equipo de sector. Si cumple criterios, se solicita a SOME que agende a la persona y el/la médico de familia genera la SIC (autointerconsulta). El/la médico de familia participa en las reuniones de cada sector; si no puede asistir, la jefatura de sector le presenta el caso después, idealmente por correo electrónico.',
      'c) Autoderivación en otra prestación: cuando el/la médico de familia detecta un caso que cumple criterios mientras atiende en otro cupo, genera la SIC a Medicina Familiar (autointerconsulta).',
    ],
  },
  {
    id: 'h172-pertinencia', type: 'criteria', tab: 'Derivación', order: 20, color: 'amber',
    title: 'Si el/la contralor/a la marca no pertinente',
    items: [
      'Por falta de información: se comunica a quien la emitió y se pide a SOME agendar el caso como sobrecupo de esa persona para que genere la SIC corregida.',
      'Porque el caso no cumple criterios: se informa a la persona derivada y el caso se cierra.',
    ],
  },
  {
    id: 'h172-especiales', type: 'criteria', tab: 'Derivación', order: 30, color: 'purple',
    title: 'Situaciones especiales',
    items: [
      '━━━ PESQUISA DESDE URGENCIA ━━━',
      'Por la alta demanda de urgencia, el/la médico que identifica un caso en una persona inscrita no emite la SIC: orienta a la persona a acudir al selector de demanda.',
      'Si el/la médico del selector lo considera pertinente, agenda una hora de morbilidad para que el/la médico tratante evalúe el caso y emita la SIC (sigue la vía a).',
      '━━━ ATENCIÓN EN DOMICILIO ━━━',
      'Personas del programa de dependencia severa o de cuidados paliativos: también por SIC, indicando al inicio a qué programa pertenecen.',
      'SOME identifica estas SIC y coordina la visita con el equipo del programa, que entrega un calendario de días y horarios de visita; SOME ajusta el bloque de domicilio de la agenda de especialidad a ese calendario.',
      'El/la médico de familia asiste con el equipo del programa y registra la consulta de especialidad (consulta nueva o consulta médica medicina familiar) y la visita domiciliaria integral.',
      '━━━ ORDEN DE ATENCIÓN INTERNA ━━━',
      'Atenciones de programas y estrategias (ECICEP, PSCV, PROSAM, sala ERA/IRA) que se benefician del/de la médico de familia sin cumplir los criterios: se solicitan por orden de atención interna en RAYEN y se atienden con el rendimiento de una atención de medicina general.',
      'Se registra la actividad del programa; si se aplican herramientas propias de la medicina familiar y se registra el plan de cuidado, se agrega control médico medicina familiar en actividades para la gestión.',
    ],
  },
  {
    id: 'h172-contenido-sic', type: 'checklist', tab: 'Derivación', order: 40,
    title: 'Contenido mínimo de la SIC',
    sections: [
      {
        label: 'Obligatorio',
        items: [
          'Si pertenece al programa de dependencia severa o de cuidados paliativos: indicarlo al inicio de la SIC, para que sea lo primero que se lea',
          'Datos de la persona',
          'Diagnóstico principal (idealmente un código Z) y diagnóstico secundario (condición de salud de base)',
          'Anamnesis: resumen de los diagnósticos actuales y condición de salud relevante',
          'Motivo claro y conciso de la derivación',
        ],
      },
      {
        label: 'En lo posible',
        items: [
          'Contexto familiar: con quién vive, red de apoyo, etapa del ciclo vital o crisis familiar presente',
          'Contexto psicosocial: situación laboral o económica, determinantes sociales, vinculación con los servicios de salud',
          'Riesgo familiar u otros antecedentes relevantes, si los hay',
        ],
      },
    ],
  },

  // ─── Códigos Z ───────────────────────────────────────────────
  {
    id: 'h172-z-como', type: 'alert', tab: 'Códigos Z', order: 10, color: 'blue',
    title: 'Cómo registrar los diagnósticos en la SIC',
    content: 'Diagnóstico principal: idealmente un código Z del CIE-10 que dé cuenta de la situación que se busca intervenir. Segundo diagnóstico: la condición de salud de base, sin marcar la casilla GES, para que siga su curso por el programa que corresponde. Ejemplo: depresión afectada por un duelo → principal Z63.4 (duelo) y secundario la depresión de base. A veces el propio código Z es el motivo de fondo, como la sobrecarga de quien cuida (Z63.6).',
  },
  {
    id: 'h172-z-codigos', type: 'criteria', tab: 'Códigos Z', order: 20, color: 'purple',
    title: 'Diagnósticos sugeridos para la derivación',
    items: [
      '━━━ FAMILIA ━━━',
      'Z63.0 Problemas en la relación con la pareja',
      'Z63.4 Fallecimiento de un familiar (duelo)',
      'Z63.5 Ruptura familiar por separación o divorcio',
      'Z63.6 Familiar dependiente que necesita cuidado en casa',
      'Z63.7 Otros hechos estresantes que afectan a la familia',
      'Z60.0 Problemas de adaptación a las transiciones del ciclo vital',
      '━━━ COMPLEJIDAD PSICOSOCIAL ━━━',
      'Z60.2 Vivir solo (aislamiento)',
      'Z60.4 Exclusión y rechazo social',
      'Z59.0 Falta de vivienda',
      'Z59.1 Vivienda inadecuada',
      'Z59.5 Pobreza extrema',
      'Z59.6 Bajos ingresos',
      'Z56 Empleo y desempleo',
      'Z55 Educación (deserción o bajo rendimiento)',
      'Z73.0 Agotamiento (burnout)',
      'Z71.1 Temor a estar enfermo sin que se le haga un diagnóstico',
      '━━━ CAMBIO DE CONDUCTA Y CONSEJERÍA ━━━',
      'Z72 Estilo de vida (tabaco, alcohol, sedentarismo, dieta)',
      'Z71.4 Consejería por consumo de alcohol',
      'Z71.5 Consejería por consumo de drogas',
      'Z71.6 Consejería por consumo de tabaco',
      'Z71 Consejería y orientación en general',
      '━━━ VIOLENCIA Y VULNERACIÓN (CON LA DENUNCIA REALIZADA) ━━━',
      'Z61 Problemas relacionados con hechos negativos en la niñez',
      'Z91.4 Historia personal de trauma psicológico',
      'Z91.5 Historia personal de autolesión',
      '━━━ COMPLEJIDAD CLÍNICA / FARMACOLÓGICA ━━━',
      'Z79 Uso prolongado (actual) de medicamentos (polifarmacia y desprescripción)',
      'Z91.1 Incumplimiento del tratamiento médico',
    ],
  },

  // ─── Consulta ────────────────────────────────────────────────
  {
    id: 'h172-canasta', type: 'criteria', tab: 'Consulta', order: 10, color: 'green',
    title: 'Canasta de la consulta',
    description: 'La consulta puede resolverse en una o varias de estas acciones.',
    items: [
      'Evaluación integral y plan de cuidado, con enfoque familiar cuando corresponda.',
      'Coordinación y gestión del caso complejo (entre programas, especialidades y niveles), con plan compartido con el equipo de sector.',
      'Intervención y consejería familiar con enfoque sistémico, apoyada en instrumentos de evaluación familiar (genograma, ecomapa, APGAR familiar, FACES III y etapa del ciclo vital familiar). Incluye duelo y crisis normativas y no normativas.',
      'Consejería de cambio de conducta compleja, cuando la consejería habitual del equipo no basta porque hay un componente familiar, psicosocial o de salud mental que dificulta el cambio.',
    ],
  },
  {
    id: 'h172-agenda', type: 'alert', tab: 'Consulta', order: 20, color: 'amber',
    title: 'Agenda y cupos',
    content: 'La consulta de especialidad se atiende en agenda programada, con un mínimo del 20% de las horas clínicas del/de la especialista en medicina familiar, según lo definido por el Servicio de Salud Ñuble (Ord. 5 N° 509, 2021, y Ord. 5 N° 644, 2022).',
  },
  {
    id: 'h172-contrarreferencia', type: 'flowchart', tab: 'Consulta', order: 30, color: 'green',
    title: 'Contrarreferencia',
    details: [
      'La intervención se integra en un solo plan de cuidado compartido con el equipo de sector, que reúne todos los problemas de la persona aunque se atienda en distintos programas; las tareas se reparten entre los integrantes del equipo.',
      'El plan se construye sobre problemas priorizados junto a la persona y su familia, como en la estrategia ECICEP, y se abordan de forma progresiva.',
      'Mientras dura la intervención, la persona mantiene sus controles habituales y el/la médico de familia intercambia novedades con la jefatura de sector o el referente del programa más involucrado.',
      'Cumplidos los objetivos de la especialidad, se cierra la intervención y se registra la contrarreferencia en la ficha (evaluación, plan de cuidado y puntos que quedan abiertos); se informa a la jefatura de sector para que el equipo siga esos puntos.',
      'Si la persona se descompensa o la situación cambia, el equipo puede volver a derivar. Los controles de especialidad se agendan por autointerconsulta.',
    ],
  },
  {
    id: 'h172-registro', type: 'table', tab: 'Consulta', order: 40, color: 'blue',
    title: 'Registro en RAYEN',
    description: 'En todos los casos debe quedar un plan de cuidado registrado en la ficha clínica.',
    headers: ['Situación', 'Se registra', 'REM'],
    rows: [
      ['Consulta de especialidad ingresada por SIC y aceptada por el/la contralor/a (incluye domicilio por SIC)', 'Ingreso: **consulta nueva medicina familiar**. Controles: **consulta médica medicina familiar**.', 'Tributa REM A 07'],
      ['Atención por otro motivo (control de programa o estrategia, p. ej. climaterio o ECICEP, o visita domiciliaria no derivada por SIC) en que se aplican herramientas de medicina familiar', 'La actividad que corresponde a esa atención + **control médico medicina familiar** (actividad para la gestión).', 'No tributa REM (Ord. 5 N° 644, 2022)'],
      ['Caso con eje familiar', 'Además, plan de cuidado integral con enfoque familiar sistémico en el formulario de intervención familiar de la ficha familiar.', '—'],
    ],
  },

  // ─── Equipo ──────────────────────────────────────────────────
  {
    id: 'h172-responsables', type: 'criteria', tab: 'Equipo', order: 10, color: 'blue',
    title: 'Responsables',
    items: [
      'Dirección: aprueba el protocolo y facilita los recursos para su implementación.',
      'Subdirección Médica: supervisa su difusión y cumplimiento.',
      'Departamento de Calidad y Seguridad del Paciente: control documental y revisión del protocolo.',
      'Jefaturas de sector: conducen el análisis de caso, presentan los casos al/a la médico de familia cuando no asiste y reciben la contrarreferencia.',
      'Equipo de sector: pesquisa y deriva los casos según los criterios, y retoma el cuidado tras la contrarreferencia.',
      'Médicos/as de urgencia y del selector de demanda: orientan y evalúan los casos pesquisados en urgencia.',
      'Médico contralor/a: evalúa la pertinencia de las solicitudes y devuelve las que no corresponden.',
      'SOME: gestiona la lista de espera y el agendamiento, incluida la coordinación de las atenciones en domicilio.',
      'Equipos de dependencia severa y de cuidados paliativos: coordinan con SOME el agendamiento de sus personas derivadas y acompañan la atención en domicilio.',
      'Especialista en medicina familiar: realiza la atención, aporta un plan de cuidado integrado al plan del equipo y contrarrefiere al equipo de sector al cerrar la intervención.',
      'Estadística: extrae los datos del REM para el seguimiento de los indicadores.',
    ],
  },
  {
    id: 'h172-indicadores', type: 'table', tab: 'Equipo', order: 20, color: 'purple',
    title: 'Indicadores',
    description: 'El umbral del 20% lo fija el SSÑ; los demás son provisionales y se revisan con la línea base de los primeros 6 meses. Si suben las devoluciones se refuerzan los criterios y el contenido mínimo de la SIC; si baja la ocupación, se difunde el protocolo. El registro lo lleva el/la médico de familia, con apoyo de estadística.',
    headers: ['Indicador', 'Fórmula', 'Fuente', 'Periodicidad', 'Umbral'],
    rows: [
      ['SIC devueltas por no pertinencia', 'N° de SIC devueltas por el/la contralor/a ÷ N° total de SIC recibidas × 100', 'IRIS/RAYEN', 'Mensual', '≤ 20% (provisional)'],
      ['Ocupación de cupos de especialidad', 'N° de cupos de consulta de especialidad utilizados ÷ N° de cupos ofertados × 100', 'Agenda RAYEN', 'Mensual', '≥ 80% (provisional)'],
      ['Horas clínicas en consulta de especialidad', 'N° de horas programadas en consulta de especialidad de Medicina Familiar ÷ N° total de horas clínicas del/de la médico de familia × 100', 'Programación de agenda (RAYEN)', 'Trimestral', '≥ 20% (norma SSÑ)'],
    ],
  },
  {
    id: 'h172-glosario', type: 'criteria', tab: 'Equipo', order: 30, color: 'slate',
    title: 'Definiciones',
    items: [
      'Equipo de sector: equipo de salud a cargo de una población definida, responsable del cuidado longitudinal de las personas y familias.',
      'Análisis de caso: momento de la reunión mensual del equipo de sector en que un integrante presenta un caso que se beneficia del aporte del resto del equipo; puede resultar en una derivación a Medicina Familiar o en la evaluación por otro/a profesional del sector.',
      'SIC (Solicitud de Interconsulta): derivación formal registrada en RAYEN que ingresa a lista de espera gestionada por SOME.',
      'Orden de atención interna: solicitud en RAYEN para que una persona sea atendida en la agenda regular de otro/a profesional, sin generar SIC ni lista de espera.',
      'Pertinencia: correspondencia entre el motivo de derivación y los criterios de inclusión de la especialidad.',
      'Contrarreferencia: respuesta del/de la especialista al equipo derivador con la evaluación, el plan de cuidado y las indicaciones de seguimiento.',
      'Enfoque familiar sistémico: mirada que considera a la familia como una unidad cuyas relaciones influyen en la salud de sus integrantes.',
      'Genograma: representación gráfica de la estructura y las relaciones de una familia a lo largo de generaciones.',
      'Determinantes sociales de la salud: circunstancias en que las personas nacen, crecen, viven, trabajan y envejecen, y los sistemas que influyen en esas condiciones (OMS).',
      'Policonsultante: > 7 consultas espontáneas en un año en un mismo centro; en urgencia, > 10 atenciones en 2 meses en adultos y > 3 en un mes en niños (instrumento de certificación MAIS).',
      'Polifarmacia: uso simultáneo de 5 o más medicamentos. Polifarmacia excesiva: 10 o más.',
      'Desprescripción: retiro planificado y supervisado de medicamentos cuyo riesgo supera al beneficio.',
      'Prevención cuaternaria: acciones para evitar el sobrediagnóstico y el sobretratamiento y proteger a la persona de intervenciones innecesarias.',
    ],
  },
  {
    id: 'h172-referencias', type: 'criteria', tab: 'Equipo', order: 40, color: 'slate',
    title: 'Documentación de referencia',
    items: [
      'Orientaciones para la implementación del Modelo de Atención Integral de Salud Familiar y Comunitaria, MINSAL (2013).',
      'Orientación técnica: instrumento para la evaluación y certificación del desarrollo en el MAIS en establecimientos de atención primaria, MINSAL (2024).',
      'Competencias Mínimas para el Especialista en Medicina Familiar, MINSAL, Subsecretaría de Redes Asistenciales, DIVAP (2015).',
      'Ord. 5 N° 509 (2021) y Ord. 5 N° 644 (2022) del Servicio de Salud Ñuble, sobre la consulta de especialidad por médico de familia.',
      'Ley 20.066 (violencia intrafamiliar), Ley 21.013 (maltrato a menores, personas mayores y personas con discapacidad) y Ley 21.675 (violencia contra las mujeres).',
      'Artículo 175 del Código Procesal Penal, sobre el deber de denuncia de los profesionales de salud.',
      'OMS. Subsanar las desigualdades en una generación. Comisión sobre Determinantes Sociales de la Salud (2008).',
    ],
  },

  // ─── Flujograma ──────────────────────────────────────────────
  {
    id: 'h172-mermaid', type: 'mermaid', tab: 'Flujograma', order: 10,
    title: 'Flujograma de derivación a Medicina Familiar',
    description: 'Tres vías de ingreso, pesquisa desde urgencia y atención en domicilio, desde la detección del caso hasta la contrarreferencia.',
    content: FLOW_CHART,
  },
];

const topicPayload = {
  id: randomUUID(),
  name: TOPIC_NAME,
  title: null,
  category_id: CATEGORY_ID,
  subcategory: 'Derivaciones',
  status: 'published',
  description: 'Criterios de inclusión y exclusión, vías de ingreso por SIC, contenido mínimo de la solicitud, códigos Z sugeridos, contrarreferencia y registro de la consulta de especialidad de Medicina Familiar.',
  order: 172,
  tags: ['medicina familiar', 'derivación', 'SIC', 'interconsulta', 'MAIS', 'equipo de sector', 'policonsultante', 'polifarmacia', 'códigos Z', 'contrarreferencia'],
  authors: {
    elaboradores: ['Dr. Diego Figueroa Villagrán'],
    revisores: ['Dra. Micaela Fasani Montagna', 'Alejandra Burdiles Orellana'],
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
  protocol_date: 'Septiembre 2026',
  protocol_validity: 'Septiembre 2031',
  protocol_authors: [
    { name: 'Dr. Diego Figueroa Villagrán', role: 'Elaborador — Médico de Familia HCSFB' },
    { name: 'Dra. Micaela Fasani Montagna', role: 'Revisora — Subdirectora Médica HCSFB' },
    { name: 'Alejandra Burdiles Orellana', role: 'Revisora — Jefa de SOME HCSFB' },
    { name: 'Dr. Álvaro Lagos Llanos', role: 'Aprobador — Director HCSFB (Res. Exenta N.º 2653, 02-12-2026)' },
    { name: 'María Teresa Medina B.', role: 'Visto bueno — Depto. Calidad y Seguridad del Paciente' },
  ],
  protocol_objective: 'Establecer un procedimiento único y conocido por todo el equipo del Hospital de Bulnes para derivar de manera pertinente a la consulta de especialidad en Medicina Familiar.',
};

async function main() {
  const { data: existing, error: findError } = await supabase
    .from('topics').select('id,name,protocol_file_url').eq('protocol_code', CODE).maybeSingle();
  if (findError) throw findError;

  const dist = {};
  for (const b of content_blocks) dist[b.tab] = (dist[b.tab] || 0) + 1;
  console.log(JSON.stringify({ mode: APPLY ? 'apply' : 'dry-run', existing, blocks: content_blocks.length, porPestana: dist, pdf: PDF_PATH || '(sin PDF)' }, null, 2));
  if (!APPLY) { console.log('\nDry-run. Agrega --apply para escribir.'); return; }

  let protocol_file_url = existing?.protocol_file_url || null;
  if (PDF_PATH) {
    const bytes = await readFile(PDF_PATH);
    const { error } = await supabase.storage.from('files').upload(STORAGE_PATH, bytes, { contentType: 'application/pdf', upsert: true });
    if (error) throw error;
    protocol_file_url = supabase.storage.from('files').getPublicUrl(STORAGE_PATH).data.publicUrl;
  }
  const payload = { ...topicPayload, protocol_file_url };

  if (existing?.id) {
    const upd = { ...payload }; delete upd.id;
    const { data, error } = await supabase.from('topics').update(upd).eq('id', existing.id).select('id,name').single();
    if (error) throw error;
    console.log('actualizado', data);
  } else {
    const { data, error } = await supabase.from('topics').insert(payload).select('id,name').single();
    if (error) throw error;
    console.log('insertado', data);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
