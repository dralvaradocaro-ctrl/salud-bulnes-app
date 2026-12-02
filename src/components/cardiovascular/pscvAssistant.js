import { invokeLLM } from '@/lib/gemini';
import { RECURRENCES, isoDate, parseQuickTask } from './pscvTasks';

const KINDS = ['task', 'event', 'meeting'];
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

// Deja la propuesta en un formato válido para el panel (la IA puede inventar campos o formatos).
export function normalizeProposal(raw, fallbackTitle = '') {
  const kind = KINDS.includes(raw?.kind) ? raw.kind : 'task';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw?.date || '') ? raw.date : '';
  const time = /^\d{2}:\d{2}$/.test(raw?.time || '') ? raw.time : '';
  const recurrence = kind === 'task' && RECURRENCES[raw?.recurrence] ? raw.recurrence : '';
  const title = String(raw?.title || fallbackTitle).trim().slice(0, 200);
  return { kind, title, date: kind === 'task' ? date : date || isoDate(new Date()), time: kind === 'task' ? '' : time, recurrence, details: String(raw?.details || '').trim().slice(0, 2000) };
}

// Sin IA (o si falla): todo es tarea, con la fecha y la repetición que se reconozcan en el texto.
export function localProposal(text, now = new Date()) {
  const { title, date, recurrence } = parseQuickTask(text, now);
  const isMeeting = /^\s*reuni[oó]n\b/i.test(text);
  return normalizeProposal({ kind: isMeeting && date ? 'meeting' : 'task', title, date, recurrence });
}

// Interpreta una frase libre ("reunión el jueves 10:00 con el equipo HTA", "fondos de ojo cada mes") como una
// tarea, actividad o reunión. Solo texto de coordinación: el panel advierte no escribir datos de pacientes.
export async function interpretRequest(text, now = new Date()) {
  const prompt = `Eres el asistente del panel de gestión del Programa de Salud Cardiovascular de un hospital en Chile.
Hoy es ${WEEKDAYS[now.getDay()]} ${isoDate(now)}. Convierte la frase del usuario en UN registro del panel.
Tipos: "task" (algo por hacer, puede tener fecha de término y repetirse), "event" (actividad del programa en una fecha: operativo, capacitación, campaña), "meeting" (reunión del equipo).
Responde SOLO JSON: {"kind":"task|event|meeting","title":"título breve y claro en español, sin la fecha","date":"AAAA-MM-DD o vacío","time":"HH:MM o vacío","recurrence":"weekly|monthly|bimonthly|quarterly|semiannual|yearly o vacío (solo tareas)","details":"detalle útil o vacío"}.
Reglas: fechas relativas ("el jueves", "fin de mes", "la próxima semana") calcúlalas desde hoy y nunca en el pasado. Si no hay fecha clara en una tarea, déjala vacía.
Frase: """${String(text).slice(0, 500)}"""`;
  const raw = await invokeLLM({ prompt, response_json_schema: { type: 'object' } });
  return normalizeProposal(raw, text);
}
