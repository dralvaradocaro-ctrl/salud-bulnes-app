import { hasProtocolBody } from './protocolContent';
/**
 * Estado del protocolo de un topic GES.
 *
 *  - 'flujo'     → flujo local (tipo_contenido incluye 'flujo_local'): flujograma operativo, no un
 *                  protocolo formal. Se cuenta aparte aunque tenga la marca de protocolo local.
 *  - 'local'     → marca local y cuerpo clínico presente (incluye campos legacy). El indicador no valida aprobación clínica.
 *  - 'checklist' → solo tiene pauta de cotejo (bloque type:'checklist' en content_blocks)
 *                  y no tiene protocolo local.
 *  - 'none'      → ni protocolo local ni pauta de cotejo cargada.
 */
export type TopicProtocolStatus = 'local' | 'flujo' | 'checklist' | 'none';

interface TopicLike {
  has_local_protocol?: boolean | null;
  content_blocks?: unknown;
  tags?: unknown;
  tipo_contenido?: unknown;
  protocol_code?: string | null;
  clinical_summary?: unknown;
  diagnostic_orientation?: unknown;
  complementary_studies?: unknown;
  initial_treatment?: unknown;
  protocol_flowchart?: unknown;
  protocol_medications?: unknown;
}

const hasChecklistBlock = (content_blocks: unknown): boolean => {
  if (!Array.isArray(content_blocks)) return false;
  return content_blocks.some(
    (b) => b && typeof b === 'object' && (b as { type?: unknown }).type === 'checklist',
  );
};

export function isLocalFlow(topic: TopicLike | null | undefined): boolean {
  return !!topic && Array.isArray(topic.tipo_contenido) && topic.tipo_contenido.includes('flujo_local');
}

export function getTopicProtocolStatus(topic: TopicLike | null | undefined): TopicProtocolStatus {
  if (!topic) return 'none';
  if (isLocalFlow(topic)) return 'flujo';
  if (topic.has_local_protocol === true && hasProtocolBody(topic)) return 'local';
  if (hasChecklistBlock(topic.content_blocks)) return 'checklist';
  return 'none';
}

const normalizeLabel = (value: unknown): string =>
  typeof value === 'string'
    ? value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
    : '';

export function hasSsnProtocolBadge(topic: TopicLike | null | undefined): boolean {
  if (!topic) return false;
  const labels = [
    normalizeLabel(topic.protocol_code),
    ...(Array.isArray(topic.tags) ? topic.tags.map(normalizeLabel) : []),
  ];
  return labels.some((label) =>
    label === 'protocolo ssn' ||
    label === 'protocolo ssnuble' ||
    label === 'servicio de salud nuble' ||
    label === 'ssn'
  );
}

// Documentos normativos nacionales del MINSAL (orientaciones técnicas,
// ordinarios, resoluciones exentas). No son protocolos locales del HCSFB,
// por lo que llevan una insignia propia en lugar de "Protocolo Local".
export function hasMinsalOrdinarioBadge(topic: TopicLike | null | undefined): boolean {
  if (!topic) return false;
  const labels = Array.isArray(topic.tags) ? topic.tags.map(normalizeLabel) : [];
  return labels.some((label) =>
    label === 'ordinario minsal' ||
    label === 'ordinario ministerial'
  );
}

export function hasSsnOrdinarioBadge(topic: TopicLike | null | undefined): boolean {
  if (!topic) return false;
  const labels = [
    normalizeLabel(topic.protocol_code),
    ...(Array.isArray(topic.tags) ? topic.tags.map(normalizeLabel) : []),
  ];
  return labels.some((label) =>
    label === 'ordinario ssn' ||
    label === 'ordinario ssnuble' ||
    label === 'ordinario servicio de salud nuble' ||
    label === 'ordinario red asistencial' ||
    label.includes('ord. 5 n 783') ||
    label.includes('ord 5 n 783')
  );
}

// Protocolos y ordinarios del Servicio de Salud Ñuble llevan una sola insignia.
// Es independiente de 'flujo': un mismo tema puede aterrizar localmente (flujo local)
// un documento SSÑ y mostrar ambas.
export const SSN_BADGE_LABEL = 'Documento SSÑ';
export function hasSsnBadge(topic: TopicLike | null | undefined): boolean {
  return hasSsnProtocolBadge(topic) || hasSsnOrdinarioBadge(topic);
}

export const TOPIC_STATUS_LABELS: Record<TopicProtocolStatus, string> = {
  local: 'Protocolo local con contenido',
  flujo: 'Flujo local',
  checklist: 'Pauta de cotejo',
  none: 'Sin protocolo',
};
