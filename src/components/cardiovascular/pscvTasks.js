// Lógica de tareas del PSCV: tareas predeterminadas, fecha detectada en el texto y orden por urgencia.

export const DEFAULT_TASKS = [
  { key: 'default:fondo-ojo-tamizaje', title: 'Revisión de fondos de ojo · tamizaje', details: 'DM2 sin RD: primer tamizaje ≤12 meses desde la indicación y luego cada 2 años. Revisar resultados (planilla/Teleprocesos), informar los normales y confirmar/derivar los alterados (Ord. 2G N°05/2026).', category: 'retina', recurrence: 'monthly' },
  { key: 'default:fondo-ojo-seguimiento', title: 'Revisión de fondos de ojo · seguimiento (RD confirmada)', details: 'RD confirmada: FO de control según periodicidad del especialista, por MLE sin garantía. Si progresa a severa/proliferativa o edema macular, derivar por SIGGES (DM2 → oftalmología) y MLE GES (Ord. 2G N°05/2026; acta Ord. 5 N°46).', category: 'retina', recurrence: 'monthly' },
];

// Tareas que se repiten: al marcarlas hechas se crea la siguiente con la nueva fecha.
export const RECURRENCES = { weekly: 'Semanal', monthly: 'Mensual', bimonthly: 'Bimestral', quarterly: 'Trimestral', semiannual: 'Semestral', yearly: 'Anual' };

export const isoDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const addDays = (base, days) => { const d = new Date(base); d.setDate(d.getDate() + days); return d; };
const addMonths = (base, months) => {
  const d = new Date(base.getFullYear(), base.getMonth() + months, 1);
  d.setDate(Math.min(base.getDate(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d;
};

// Próxima fecha de una tarea recurrente: desde su fecha (o desde hoy si no tenía), nunca en el pasado.
export function nextOccurrence(date, recurrence, now = new Date()) {
  // Se cuenta siempre desde la fecha original para no arrastrar el ajuste de fin de mes (31 → 28 → 28…).
  const step = { weekly: (d, k) => addDays(d, 7 * k), monthly: (d, k) => addMonths(d, k), bimonthly: (d, k) => addMonths(d, 2 * k), quarterly: (d, k) => addMonths(d, 3 * k), semiannual: (d, k) => addMonths(d, 6 * k), yearly: (d, k) => addMonths(d, 12 * k) }[recurrence];
  if (!step) return '';
  const [y, m, d] = String(date || '').split('-').map(Number);
  const base = date ? new Date(y, m - 1, d) : now;
  let k = 1;
  while (isoDate(step(base, k)) <= isoDate(now)) k += 1;
  return isoDate(step(base, k));
}

// "Revisar nómina DM2 30/11" → { title: 'Revisar nómina DM2', date: '2026-11-30' }. También "hoy", "mañana",
// "en 5 días" y "dd/mm/aaaa". Una fecha dd/mm ya pasada este año se entiende del próximo.
export function parseQuickTask(text, now = new Date()) {
  let title = String(text || '').trim();
  let date = '';
  let recurrence = '';
  [[/\b(?:cada\s+semana|semanal(?:mente)?)\b/i, 'weekly'], [/\b(?:cada\s+2\s+meses|bimestral(?:mente)?)\b/i, 'bimonthly'], [/\b(?:cada\s+3\s+meses|trimestral(?:mente)?)\b/i, 'quarterly'], [/\b(?:cada\s+6\s+meses|semestral(?:mente)?)\b/i, 'semiannual'], [/\b(?:cada\s+mes|mensual(?:mente)?)\b/i, 'monthly'], [/\b(?:cada\s+a[ñn]o|anual(?:mente)?)\b/i, 'yearly']].forEach(([regex, value]) => {
    if (recurrence || !regex.test(title)) return;
    recurrence = value;
    title = title.replace(regex, '').replace(/\s{2,}/g, ' ').replace(/[\s,·-]+$/, '').trim();
  });
  const take = (regex, toDate) => {
    const match = title.match(regex);
    if (!match || date) return;
    const value = toDate(match);
    if (!value) return;
    date = isoDate(value);
    title = (title.slice(0, match.index) + title.slice(match.index + match[0].length)).replace(/\s{2,}/g, ' ').replace(/[\s,·-]+$/, '').trim();
  };
  take(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/, ([, d, m, y]) => {
    const year = y ? Number(y.length === 2 ? `20${y}` : y) : now.getFullYear();
    let value = new Date(year, Number(m) - 1, Number(d));
    if (value.getMonth() !== Number(m) - 1) return null;
    if (!y && isoDate(value) < isoDate(now)) value = new Date(year + 1, Number(m) - 1, Number(d));
    return value;
  });
  take(/\b(?:para\s+)?pasado\s+mañana\b/i, () => addDays(now, 2));
  take(/\b(?:para\s+)?mañana\b/i, () => addDays(now, 1));
  take(/\b(?:para\s+)?hoy\b/i, () => now);
  take(/\ben\s+(\d{1,3})\s+d[ií]as?\b/i, ([, n]) => addDays(now, Number(n)));
  return { title, date, recurrence };
}

const DAY = 24 * 60 * 60 * 1000;
export function daysUntil(date, now = new Date()) {
  if (!date) return null;
  const [y, m, d] = date.split('-').map(Number);
  return Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / DAY);
}

// Vencidas primero, luego por fecha; las sin fecha al final.
export function sortPending(tasks, now = new Date()) {
  return [...tasks].sort((a, b) => {
    const da = daysUntil(a.item_date, now);
    const db = daysUntil(b.item_date, now);
    if (da === null && db === null) return String(a.created_at || '').localeCompare(String(b.created_at || ''));
    if (da === null) return 1;
    if (db === null) return -1;
    return da - db;
  });
}

export function dueLabel(date, now = new Date()) {
  const days = daysUntil(date, now);
  if (days === null) return null;
  if (days < 0) return { text: days === -1 ? 'Venció ayer' : `Vencida hace ${-days} días`, tone: 'overdue' };
  if (days === 0) return { text: 'Hoy', tone: 'soon' };
  if (days === 1) return { text: 'Mañana', tone: 'soon' };
  if (days <= 7) return { text: `En ${days} días`, tone: 'soon' };
  const [y, m, d] = date.split('-').map(Number);
  return { text: new Date(y, m - 1, d).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', ...(y !== now.getFullYear() && { year: 'numeric' }) }), tone: 'later' };
}

// Campos estructurados guardados como JSON en `details` (reuniones y notas). Texto plano antiguo se respeta.
export function readJson(details, fallback) {
  try { const value = JSON.parse(details || ''); return value && typeof value === 'object' ? { ...fallback, ...value } : { ...fallback, text: details || '' }; } catch { return { ...fallback, text: details || '' }; }
}

// Resumen del panel: lo que requiere atención, calculado de los registros (sin IA, al instante).
export function buildInsights(items, now = new Date()) {
  const live = items.filter(item => !item.archived);
  const tasks = live.filter(item => item.kind === 'task');
  const pending = sortPending(tasks.filter(item => !item.done), now);
  const meetings = live.filter(item => item.kind === 'meeting');
  const ageDays = item => Math.floor((now - new Date(item.updated_at || item.created_at || now)) / DAY);
  const meetingInfo = item => readJson(item.details, { notes: '', agreements: [], attendees: [] });
  const out = [];
  const overdue = pending.filter(item => daysUntil(item.item_date, now) < 0);
  if (overdue.length) out.push({ id: 'overdue', tone: 'red', text: overdue.length === 1 ? `1 tarea vencida: ${overdue[0].title}` : `${overdue.length} tareas vencidas`, items: overdue });
  const today = pending.filter(item => daysUntil(item.item_date, now) === 0);
  if (today.length) out.push({ id: 'today', tone: 'amber', text: today.length === 1 ? `Vence hoy: ${today[0].title}` : `${today.length} tareas vencen hoy`, items: today });
  const upcomingMeetings = meetings.filter(item => { const d = daysUntil(item.item_date, now); return d !== null && d >= 0 && d <= 7; });
  if (upcomingMeetings.length) out.push({ id: 'meetings-soon', tone: 'violet', text: upcomingMeetings.length === 1 ? `Reunión ${dueLabel(upcomingMeetings[0].item_date, now).text.toLowerCase()}: ${upcomingMeetings[0].title}` : `${upcomingMeetings.length} reuniones esta semana`, items: upcomingMeetings });
  const noMinutes = meetings.filter(item => daysUntil(item.item_date, now) < 0 && !meetingInfo(item).notes?.trim() && !meetingInfo(item).agreements?.length);
  if (noMinutes.length) out.push({ id: 'no-minutes', tone: 'violet', text: noMinutes.length === 1 ? `Reunión sin acta: ${noMinutes[0].title}` : `${noMinutes.length} reuniones pasadas sin acta`, items: noMinutes });
  const loose = meetings.flatMap(item => (meetingInfo(item).agreements || []).filter(a => !a.taskId).map(() => item));
  if (loose.length) out.push({ id: 'agreements', tone: 'violet', text: `${loose.length} ${loose.length === 1 ? 'acuerdo sin pasar' : 'acuerdos sin pasar'} a tareas`, items: [...new Set(loose)] });
  const stale = pending.filter(item => !item.item_date && ageDays(item) >= 21);
  if (stale.length) out.push({ id: 'stale', tone: 'slate', text: stale.length === 1 ? `Sin movimiento hace 3 semanas: ${stale[0].title}` : `${stale.length} tareas sin fecha ni movimiento hace 3+ semanas`, items: stale });
  const focus = pending.slice(0, 3);
  return { alerts: out, focus, allClear: !out.length };
}
