import { IA_SOLO_BUSCADOR } from '@/lib/featureFlags';
import { loadPage } from '@/lib/loadPage';
import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { HeartPulse, Plus, ExternalLink, Pencil, CalendarDays, ListChecks, Users, Pill, BookOpen, RefreshCw, Presentation, CircleCheck, AlertTriangle, Clock, Sparkles, ChevronLeft, ChevronRight, HardDrive, Repeat, Wand2, Loader2, Target, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/lib/supabase';
import { legacyClinicalBlocks } from '@/lib/protocolContent';
import { filterLocallyAvailableMedications } from '@/lib/localArsenal';
import { resources, rosterGroups, safeResourceUrl, calendarDays, normalize } from './resources';
import { DEFAULT_TASKS, RECURRENCES, buildInsights, daysUntil, dueLabel, isoDate, nextOccurrence, parseQuickTask, sortPending } from './pscvTasks';
import { interpretRequest, localProposal } from './pscvAssistant';
import { ProtocolNotesSection } from './ProtocolNotes';
import MeetingPage, { meetingData } from './MeetingPage';
import AdvisorDuties from './AdvisorDuties';
import { dutyRef } from './pscvDuties';
import useWorkspace from './useWorkspace';
import { smoothScrollTo } from '@/components/topic/SideSectionIndex';

const ProtocolView = lazy(() => loadPage(() => import('@/components/topic/ResponsiveTopicLayout')));
const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const field = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm';
const today = () => isoDate(new Date());
const blank = (kind, extra = {}) => ({ kind, title: '', details: '', item_date: '', item_time: '', category: '', url: '', reference_id: '', recurrence: '', done: false, archived: false, ...extra });
const ALERT_TONE = { red: 'border-red-200 bg-red-50 text-red-800', amber: 'border-amber-200 bg-amber-50 text-amber-900', violet: 'border-violet-200 bg-violet-50 text-violet-900', slate: 'border-slate-200 bg-slate-50 text-slate-700' };
const KIND_LABEL = { task: 'Tarea', event: 'Actividad', meeting: 'Reunión' };
const DUE_TONE = { overdue: 'bg-red-50 text-red-700 ring-red-200', soon: 'bg-amber-50 text-amber-800 ring-amber-200', later: 'bg-slate-50 text-slate-600 ring-slate-200' };

function Panel({ id, title, icon: Icon, children, action, className = '' }) {
  return <section id={`pscv-${id}`} className={`min-w-0 scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
    <div className="mb-4 flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 font-bold text-slate-900"><Icon className="h-5 w-5 text-teal-700" />{title}</h3>{action}</div>{children}
  </section>;
}
function OutLink({ url, children }) {
  const safe = safeResourceUrl(url);
  return safe ? <a href={safe} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-teal-800 underline">{children}<ExternalLink className="h-3 w-3" /></a> : <span className="text-sm text-slate-500">Enlace no válido</span>;
}
function ProtocolPreview({ resource, linked, onAttach, canEdit }) {
  const query = useQuery({
    queryKey: ['pscv-protocol', resource.id], enabled: !!resource.id,
    queryFn: async () => {
      const { data, error } = await supabase.from('topics').select('*').eq('id', resource.id).single();
      if (error) throw error;
      return data;
    },
  });
  const topic = query.data;
  const blocks = topic?.content_blocks?.length ? topic.content_blocks : legacyClinicalBlocks(topic || {});
  return <div>
    {resource.id && <div className="mb-2 flex justify-end"><Link to={`/TopicDetail?id=${resource.id}`} className="text-xs text-teal-700 underline">Abrir ficha completa</Link></div>}
    {resource.id ? query.isPending ? <p className="text-sm">Cargando contenido de la base…</p> : query.isError ? <p role="alert" className="text-sm">No se pudo cargar el protocolo. <button className="underline" onClick={() => query.refetch()}>Reintentar</button></p> : blocks.length ? <Suspense fallback={<p className="text-sm">Cargando vista…</p>}><ProtocolView key={resource.key} blocks={blocks} /></Suspense> : <p className="text-sm text-slate-500">La ficha no contiene bloques para esta vista. Consulta la ficha completa.</p> : <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{linked.length ? 'Documentos incorporados por el equipo; revisar versión y vigencia en la fuente.' : 'Documento local pendiente de incorporación.'}<div className="mt-3 space-y-2">{linked.map(item => <div key={item.id}><OutLink url={item.url}>{item.title}</OutLink><p>{item.details}</p></div>)}</div><Button className="mt-3" variant="outline" disabled={!canEdit} onClick={() => onAttach(resource.key)}>Incorporar documento</Button></div>}
  </div>;
}
function Stat({ icon: Icon, value, label, tone = '' }) {
  return <div className="rounded-xl bg-white/10 p-3"><div className="flex items-center gap-2"><Icon className={`h-4 w-4 ${tone || 'text-teal-200'}`} /><strong className="text-2xl">{value}</strong></div><p className="text-xs text-teal-100">{label}</p></div>;
}

export default function CardiovascularWorkspace() {
  const workspace = useWorkspace();
  const [openProtocols, setOpenProtocols] = useState([]);
  const [selectedDay, setSelectedDay] = useState(today());
  const [ask, setAsk] = useState('');
  const [proposal, setProposal] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [activeSection, setActiveSection] = useState('tasks');
  const [editor, setEditor] = useState(null);
  const [meetingId, setMeetingId] = useState(null);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [loginMessage, setLoginMessage] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const [quickTask, setQuickTask] = useState('');
  const [quickDate, setQuickDate] = useState('');
  const [rosterFilter, setRosterFilter] = useState('Todos');
  const [drugSearch, setDrugSearch] = useState('');
  const [drugMode, setDrugMode] = useState('program');
  const [showArchived, setShowArchived] = useState(false);
  const canEdit = workspace.canEdit;
  const records = workspace.items.filter(item => item.archived === showArchived);
  const tasks = records.filter(item => item.kind === 'task');
  const meetings = records.filter(item => item.kind === 'meeting').sort((a, b) => `${b.item_date}${b.item_time || ''}`.localeCompare(`${a.item_date}${a.item_time || ''}`));
  const events = records.filter(item => item.kind === 'event').sort((a, b) => `${a.item_date}${a.item_time || ''}`.localeCompare(`${b.item_date}${b.item_time || ''}`));
  const rosters = records.filter(item => item.kind === 'roster');
  const notes = records.filter(item => item.kind === 'note');
  const pending = sortPending(tasks.filter(item => !item.done));
  const done = tasks.filter(item => item.done).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  const overdue = pending.filter(item => daysUntil(item.item_date) < 0);
  const thisWeek = pending.filter(item => { const d = daysUntil(item.item_date); return d !== null && d >= 0 && d <= 7; });
  const doneThisMonth = done.filter(item => String(item.updated_at || '').startsWith(today().slice(0, 7)));
  const nextMeeting = [...meetings].reverse().find(item => item.item_date >= today());
  // Lo que viene en 14 días: tareas con fecha, actividades y reuniones juntas.
  const upcoming = [...pending.filter(item => item.item_date), ...events, ...meetings]
    .filter(item => { const d = daysUntil(item.item_date); return d !== null && d >= 0 && d <= 14; })
    .sort((a, b) => `${a.item_date}${a.item_time || ''}`.localeCompare(`${b.item_date}${b.item_time || ''}`));
  const openMeeting = workspace.items.find(item => item.id === meetingId);
  const insights = useMemo(() => buildInsights(workspace.items), [workspace.items]);

  // Tareas predeterminadas del programa: se crean una vez para el equipo si no existen (aunque estén archivadas).
  const seeded = useRef('');
  useEffect(() => {
    if (!canEdit || seeded.current === workspace.mode || !workspace.data) return;
    seeded.current = workspace.mode;
    const missing = DEFAULT_TASKS.filter(task => !workspace.items.some(item => item.kind === 'task' && item.reference_id === task.key));
    missing.reduce((chain, task) => chain.then(() => workspace.save(blank('task', { title: task.title, details: task.details, category: task.category, reference_id: task.key, recurrence: task.recurrence, item_date: nextOccurrence('', task.recurrence) || null, item_time: null })).catch(() => {})), Promise.resolve());
  }, [canEdit, workspace.mode, workspace.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const medications = useQuery({
    queryKey: ['pscv-arsenal'], queryFn: async () => {
      const { data, error } = await supabase.from('medications').select('id,name,active_ingredient,presentation,category,restrictions,is_active').eq('is_active', true).order('name');
      if (error) throw error;
      return filterLocallyAvailableMedications(data);
    },
  });
  const selectedDrugs = workspace.items.filter(item => item.kind === 'medication' && !item.archived);
  const drugs = (medications.data || []).filter(med => (drugMode === 'catalog' || selectedDrugs.some(item => item.reference_id === med.id)) && normalize(`${med.name} ${med.active_ingredient} ${med.category}`).includes(normalize(drugSearch)));
  const quickPreview = useMemo(() => (quickDate ? null : parseQuickTask(quickTask)), [quickTask, quickDate]);
  const openEditor = item => { setError(''); setEditor(item); };
  const add = (kind, extra = {}) => openEditor(blank(kind, extra));
  const update = async (item, patch) => {
    setError('');
    try { await workspace.save({ id: item.id, version: item.version, ...patch }); } catch (err) { setError(err.message); }
  };
  const saveRecord = async payload => {
    setError('');
    try { return await workspace.save(payload); } catch (err) { setError(err.message); return null; }
  };
  const addQuickTask = async event => {
    event.preventDefault();
    const parsed = parseQuickTask(quickTask);
    const title = (quickDate ? quickTask.trim() : parsed.title).slice(0, 200);
    if (!title) return;
    if (await saveRecord(blank('task', { title, recurrence: parsed.recurrence, item_date: quickDate || parsed.date || null, item_time: null }))) { setQuickTask(''); setQuickDate(''); }
  };
  // Al completar una tarea recurrente se crea la siguiente con su nueva fecha.
  const toggleDone = async (item, checked) => {
    await update(item, { done: checked });
    if (checked && item.recurrence) {
      const { id, version, created_at, updated_at, created_by, updated_by, ...copy } = item; // eslint-disable-line no-unused-vars
      await saveRecord({ ...copy, done: false, item_date: nextOccurrence(item.item_date, item.recurrence) });
    }
  };
  const interpret = async event => {
    event.preventDefault();
    const text = ask.trim();
    if (!text) return;
    setThinking(true); setError('');
    if (IA_SOLO_BUSCADOR) { setProposal({ ...localProposal(text), source: 'local' }); return; }
    try { setProposal({ ...(await interpretRequest(text)), source: 'ia' }); } catch { setProposal({ ...localProposal(text), source: 'local' }); }
    setThinking(false);
  };
  const confirmProposal = async () => {
    const p = proposal;
    if (!p.title.trim()) return;
    const id = await saveRecord(blank(p.kind, { title: p.title.trim(), details: p.kind === 'meeting' ? JSON.stringify({ ...meetingData(null), agenda: p.details }) : p.details, item_date: p.date || (p.kind === 'task' ? null : today()), item_time: p.time || null, recurrence: p.kind === 'task' ? p.recurrence : '' }));
    if (!id) return;
    setProposal(null); setAsk('');
    if (p.date) { setSelectedDay(p.date); setYear(Number(p.date.slice(0, 4))); setMonth(Number(p.date.slice(5, 7)) - 1); }
    if (p.kind === 'meeting') setMeetingId(id);
  };
  const openAlert = alert => {
    const first = alert.items[0];
    if (alert.items.length === 1 || first.kind === 'meeting') openItem(first); else goTo('tasks');
  };
  const newMeeting = async () => {
    const id = await saveRecord(blank('meeting', { title: `Reunión PSCV ${new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}`, item_date: today(), item_time: null, details: JSON.stringify(meetingData(null)) }));
    if (id) setMeetingId(id);
  };
  const openItem = item => (item.kind === 'meeting' ? setMeetingId(item.id) : openEditor(item));
  const saveEditor = async event => {
    event.preventDefault(); setError('');
    if (['roster', 'resource'].includes(editor.kind) && !safeResourceUrl(editor.url)) { setError('Introduce un enlace HTTPS válido.'); return; }
    const payload = Object.fromEntries(['id', 'version', 'kind', 'title', 'details', 'item_date', 'item_time', 'category', 'url', 'reference_id', 'recurrence', 'done', 'archived'].filter(key => editor[key] !== undefined).map(key => [key, ['item_date', 'item_time'].includes(key) ? editor[key] || null : typeof editor[key] === 'string' ? editor[key].trim() : editor[key]]));
    if (!payload.title) { setError('El título es obligatorio.'); return; }
    try { await workspace.save(payload); setEditor(null); } catch (err) { setError(err.message); }
  };
  const login = async event => {
    event.preventDefault(); setLoginBusy(true); setLoginMessage('');
    const { error: authError } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: window.location.href } });
    setLoginMessage(authError ? 'No se pudo enviar el acceso. Confirma tu cuenta con administración.' : 'Revisa tu correo para acceder. Debes pertenecer al equipo PSCV.'); setLoginBusy(false);
  };
  // Navegación superior: desplazamiento suave y marca la sección visible.
  const SECTIONS = [['tasks', 'Tareas', ListChecks], ['funciones', 'Funciones', ClipboardList], ['meetings', 'Reuniones', Presentation], ['clinical', 'Protocolos', BookOpen], ['calendar', 'Agenda', CalendarDays], ['rosters', 'Nóminas', Users], ['arsenal', 'Arsenal', Pill]];
  const navRef = useRef(null);
  const goTo = id => {
    const target = document.getElementById(`pscv-${id}`);
    if (!target) return;
    setActiveSection(id);
    const offset = (navRef.current?.getBoundingClientRect().height || 0) + 16;
    const top = target.getBoundingClientRect().top + window.scrollY - offset;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) window.scrollTo(0, top); else smoothScrollTo(top);
  };
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActiveSection(visible[0].target.id.replace('pscv-', ''));
    }, { rootMargin: '-20% 0px -65% 0px' });
    SECTIONS.forEach(([id]) => { const el = document.getElementById(`pscv-${id}`); if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, [workspace.mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleProtocol = key => setOpenProtocols(open => (open.includes(key) ? open.filter(k => k !== key) : [...open, key]));
  const editButton = item => <button type="button" disabled={!canEdit || workspace.saving} onClick={() => openEditor(item)} className="rounded-lg p-2 text-slate-400 opacity-60 transition hover:bg-slate-100 hover:text-slate-700 hover:opacity-100 disabled:opacity-30" aria-label={`Editar ${item.title}`}><Pencil className="h-4 w-4" /></button>;
  const addButton = (kind, extra) => <Button size="sm" variant="outline" disabled={!canEdit || showArchived} onClick={() => add(kind, extra)}><Plus className="mr-1 h-4 w-4" />Añadir</Button>;
  const taskRow = item => {
    const due = !item.done && dueLabel(item.item_date);
    return <li key={item.id} className="group flex items-start gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-slate-300">
      <input type="checkbox" className="mt-1 h-4 w-4 accent-teal-700" checked={item.done} disabled={!canEdit || workspace.saving || showArchived} aria-label={`Completar ${item.title}`} onChange={e => toggleDone(item, e.target.checked)} />
      <div className="min-w-0 flex-1">
        <p className={item.done ? 'text-slate-400 line-through' : 'font-medium text-slate-900'}>{item.title}</p>
        {item.details && <p className="line-clamp-2 whitespace-pre-wrap text-xs text-slate-500">{item.details}</p>}
        <div className="mt-1 flex flex-wrap gap-1.5">
          {due && <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${DUE_TONE[due.tone]}`}>{due.text}</span>}
          {item.recurrence && <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] text-sky-700 ring-1 ring-sky-100"><Repeat className="h-3 w-3" />{RECURRENCES[item.recurrence]}</span>}
          {item.reference_id?.startsWith('default:') && <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] text-teal-700 ring-1 ring-teal-100">Predeterminada</span>}
          {item.category?.startsWith('reunion:') && <button type="button" onClick={() => setMeetingId(item.category.slice(8))} className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] text-violet-700 ring-1 ring-violet-100 hover:bg-violet-100">De reunión</button>}
        </div>
      </div>
      {editButton(item)}
    </li>;
  };

  return <div className="space-y-5">
    <header className="rounded-2xl bg-teal-900 p-6 text-white">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-widest text-teal-200">Policlínico / Gestiones</p><h1 className="mt-2 flex items-center gap-2 text-2xl font-bold"><HeartPulse className="shrink-0" />Programa de Salud Cardiovascular</h1><p className="mt-2 text-sm text-teal-100">Lo que falta, lo que se hizo y lo que viene, en un solo panel.</p></div></div>
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={AlertTriangle} tone={overdue.length ? 'text-red-300' : ''} value={canEdit ? overdue.length : '—'} label="Vencidas" />
        <Stat icon={Clock} value={canEdit ? thisWeek.length : '—'} label="Para esta semana" />
        <Stat icon={CircleCheck} value={canEdit ? doneThisMonth.length : '—'} label="Hechas este mes" />
        <Stat icon={Presentation} value={canEdit ? (nextMeeting ? new Date(`${nextMeeting.item_date}T12:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }) : '—') : '—'} label="Próxima reunión" />
      </div>
    </header>

    <div className="rounded-xl border bg-white p-4 text-sm">
      {workspace.mode === 'local' && <div className="mb-3 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-amber-900"><HardDrive className="mt-0.5 h-4 w-4 shrink-0" /><p><strong>Modo local:</strong> lo que registres se guarda solo en este navegador y equipo. El espacio compartido del equipo se activará cuando se configure la base de datos; entonces podrás acceder con tu correo.</p></div>}
      {workspace.mode === 'local' && !workspace.session ? <details className="text-xs text-slate-500"><summary className="cursor-pointer">Acceder al espacio compartido</summary><form onSubmit={login} className="mt-2 flex flex-wrap items-center gap-3"><Input className="w-64" type="email" required aria-label="Correo del equipo" placeholder="Correo del equipo" value={email} onChange={e => setEmail(e.target.value)} /><Button size="sm" disabled={loginBusy}>Enviar acceso por correo</Button><p role="status">{loginMessage}</p></form></details> : workspace.mode === 'local' ? <label className="flex items-center gap-2"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} />Ver archivados</label> : !workspace.authReady ? <p>Comprobando acceso del equipo…</p> : !workspace.session ? <form onSubmit={login} className="flex flex-wrap items-center gap-3"><span>Accede para ver y editar el trabajo compartido.</span><Input className="w-64" type="email" required aria-label="Correo del equipo" placeholder="Correo del equipo" value={email} onChange={e => setEmail(e.target.value)} /><Button disabled={loginBusy}>Enviar acceso por correo</Button><p role="status">{loginMessage}</p></form> : workspace.member.isError || workspace.isError ? <p role="alert">No se pudo conectar el espacio compartido. Comprueba la configuración y los permisos de PSCV. Los cambios no se guardan localmente.</p> : workspace.member.isPending ? <p>Comprobando permisos…</p> : !workspace.member.data ? <p>Tu cuenta no tiene acceso al equipo PSCV. Solicita su incorporación a administración.</p> : workspace.isPending ? <p>Cargando agenda y gestiones compartidas…</p> : <div className="flex flex-wrap items-center gap-3"><span className="font-medium text-teal-700">Espacio compartido · actualización cada 15 segundos</span><Button size="sm" variant="ghost" onClick={workspace.refresh}><RefreshCw className="mr-1 h-4 w-4" />Actualizar</Button><label className="ml-auto flex items-center gap-2"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} />Ver archivados</label></div>}
      {workspace.session && <div className="mt-2 flex items-center gap-3 text-xs text-slate-500"><span>{workspace.session.user.email}</span><button className="underline" onClick={async () => { const { error: logoutError } = await supabase.auth.signOut({ scope: 'local' }); if (logoutError) setError('No se pudo cerrar la sesión. Intenta nuevamente.'); }}>Cerrar sesión PSCV</button></div>}
    </div>
    {error && !editor && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

    <section aria-label="Resumen" className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div>
        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500"><Sparkles className="h-3.5 w-3.5 text-teal-600" />Hoy en el programa</p>
        {insights.allClear ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Todo al día: sin tareas vencidas, reuniones sin acta ni acuerdos pendientes.</p>
          : <ul className="space-y-1.5">{insights.alerts.map(alert => <li key={alert.id}><button type="button" onClick={() => openAlert(alert)} className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition hover:brightness-95 ${ALERT_TONE[alert.tone]}`}>{alert.tone === 'red' ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0 opacity-60" />}<span className="min-w-0 flex-1 truncate">{alert.text}</span></button></li>)}</ul>}
        {insights.focus.length > 0 && <div className="mt-3"><p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-500"><Target className="h-3.5 w-3.5" />Foco sugerido</p><ul className="space-y-1">{insights.focus.map(item => <li key={item.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-teal-700" checked={false} disabled={!canEdit} aria-label={`Completar ${item.title}`} onChange={() => toggleDone(item, true)} /><span className="min-w-0 flex-1 truncate">{item.title}</span>{item.item_date && <span className="shrink-0 text-xs text-slate-400">{dueLabel(item.item_date)?.text}</span>}</li>)}</ul></div>}
      </div>
      <div className="rounded-xl bg-slate-50 p-3">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500"><Wand2 className="h-3.5 w-3.5 text-violet-600" />Escribe lo que necesitas</p>
        <form onSubmit={interpret} className="flex gap-2">
          <Input disabled={!canEdit || showArchived || thinking} value={ask} onChange={e => { setAsk(e.target.value); setProposal(null); }} placeholder="Ej: reunión con equipo HTA el jueves 10:00 · revisar nómina ERC cada mes" aria-label="Escribe lo que necesitas" className="bg-white" />
          <Button disabled={!canEdit || showArchived || thinking || !ask.trim()} className="shrink-0 bg-violet-700 hover:bg-violet-800">{thinking ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Crear'}</Button>
        </form>
        <p className="mt-1 text-[11px] text-slate-400">Solo coordinación del programa: no escribas nombres, RUT ni datos de pacientes.</p>
        {proposal && <div className="mt-3 space-y-2 rounded-lg border border-violet-200 bg-white p-3 text-sm animate-in fade-in slide-in-from-top-1 duration-300">
          <p className="text-xs text-slate-500">{proposal.source === 'ia' ? 'Así lo entendí, revisa y confirma:' : 'Sin conexión con la IA; lo interpreté así:'}</p>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Tipo" className="rounded-md border px-2 py-1 text-sm" value={proposal.kind} onChange={e => setProposal({ ...proposal, kind: e.target.value, recurrence: e.target.value === 'task' ? proposal.recurrence : '', date: proposal.date || (e.target.value === 'task' ? '' : today()) })}>{Object.entries(KIND_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            <Input aria-label="Título" className="h-8 min-w-[12rem] flex-1" value={proposal.title} onChange={e => setProposal({ ...proposal, title: e.target.value })} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Input type="date" aria-label="Fecha" className="h-8 w-40" value={proposal.date} onChange={e => setProposal({ ...proposal, date: e.target.value })} />
            {proposal.kind !== 'task' && <Input type="time" aria-label="Hora" className="h-8 w-28" value={proposal.time} onChange={e => setProposal({ ...proposal, time: e.target.value })} />}
            {proposal.kind === 'task' && <select aria-label="Se repite" className="rounded-md border px-2 py-1 text-sm" value={proposal.recurrence} onChange={e => setProposal({ ...proposal, recurrence: e.target.value })}><option value="">No se repite</option>{Object.entries(RECURRENCES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}
          </div>
          {proposal.details && <p className="text-xs text-slate-500">{proposal.details}</p>}
          <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => setProposal(null)}>Descartar</Button><Button size="sm" onClick={confirmProposal} disabled={!proposal.title.trim() || (proposal.kind !== 'task' && !proposal.date)} className="bg-violet-700 hover:bg-violet-800">Crear {KIND_LABEL[proposal.kind].toLowerCase()}</Button></div>
        </div>}
      </div>
    </section>

    <nav ref={navRef} aria-label="Secciones del panel" className="sticky top-2 z-30 -mx-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white/85 p-1.5 shadow-sm backdrop-blur [scrollbar-width:none]">
      <div className="flex min-w-max gap-1">{SECTIONS.map(([id, label, Icon]) => <button key={id} type="button" onClick={() => goTo(id)} aria-current={activeSection === id ? 'true' : undefined}
        className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition-colors duration-300 ease-out ${activeSection === id ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
        <Icon className="h-4 w-4" />{label}{id === 'tasks' && pending.length > 0 && <span className={`rounded-full px-1.5 text-[11px] ${activeSection === id ? 'bg-white/20' : overdue.length ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'}`}>{pending.length}</span>}
      </button>)}</div>
    </nav>

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-5">
      <Panel id="tasks" title="Tareas" icon={ListChecks}>
        <form onSubmit={addQuickTask} className="mb-1 flex flex-wrap gap-2">
          <Input className="min-w-[14rem] flex-1" disabled={!canEdit || showArchived} value={quickTask} onChange={e => setQuickTask(e.target.value)} placeholder="Nueva tarea… (ej: Revisar nómina DM2 30/11)" aria-label="Nueva tarea" />
          <Input type="date" className="w-40" disabled={!canEdit || showArchived} value={quickDate} onChange={e => setQuickDate(e.target.value)} aria-label="Fecha de término (opcional)" title="Fecha de término (opcional)" />
          <Button disabled={!canEdit || showArchived || !quickTask.trim()} className="bg-teal-700 hover:bg-teal-800"><Plus className="mr-1 h-4 w-4" />Añadir</Button>
        </form>
        <p className="mb-4 h-4 text-xs text-slate-500">{quickPreview?.date || quickPreview?.recurrence ? <span className="inline-flex items-center gap-1 text-teal-700"><Sparkles className="h-3 w-3" />{quickPreview.date && `Fecha detectada: ${dueLabel(quickPreview.date)?.text} · ${quickPreview.date.split('-').reverse().join('/')}`}{quickPreview.date && quickPreview.recurrence && ' · '}{quickPreview.recurrence && `Se repite: ${RECURRENCES[quickPreview.recurrence].toLowerCase()}`}</span> : 'La fecha es opcional; también puedes escribirla en el texto (30/11, mañana, en 5 días, cada mes).'}</p>
        <div className="grid gap-4 md:grid-cols-2">
          <div><p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Por hacer · {pending.length}</p><ul className="max-h-[26rem] space-y-2 overflow-auto pr-1">{pending.map(taskRow)}</ul>{!pending.length && <p className="rounded-xl border border-dashed p-4 text-center text-sm text-slate-400">{canEdit ? 'Nada pendiente.' : 'Las tareas se mostrarán al acceder al espacio compartido.'}</p>}</div>
          <div><p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Hechas · {done.length}</p><ul className="max-h-[26rem] space-y-2 overflow-auto pr-1">{done.slice(0, 30).map(taskRow)}</ul>{!done.length && <p className="rounded-xl border border-dashed p-4 text-center text-sm text-slate-400">Aún no hay tareas completadas.</p>}</div>
        </div>
      </Panel>
        <Panel id="funciones" title="Funciones del médico asesor PSCV" icon={ClipboardList}>
          <AdvisorDuties items={workspace.items} canEdit={canEdit && !showArchived} onAddTask={duty => saveRecord(blank('task', { title: duty.title, details: duty.detail.slice(0, 2000), category: 'funciones', reference_id: dutyRef(duty), recurrence: duty.recurrence, item_date: nextOccurrence('', duty.recurrence) || null, item_time: null }))} />
        </Panel>
        <Panel id="meetings" title="Reuniones" icon={Presentation} action={<Button size="sm" variant="outline" disabled={!canEdit || showArchived} onClick={newMeeting}><Plus className="mr-1 h-4 w-4" />Nueva</Button>}>
          <ul className="max-h-72 space-y-2 overflow-auto">{meetings.map(item => { const data = meetingData(item); const present = data.attendees.filter(a => a.present).length; return <li key={item.id}><button type="button" onClick={() => setMeetingId(item.id)} className="w-full rounded-xl border p-3 text-left transition hover:border-violet-300 hover:bg-violet-50/40">
            <p className="text-xs text-violet-700">{new Date(`${item.item_date}T12:00`).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}{item.item_time ? ` · ${item.item_time.slice(0, 5)}` : ''}</p>
            <p className="font-medium text-slate-900">{item.title}</p>
            <p className="mt-0.5 text-xs text-slate-500">{[data.attendees.length && `${present}/${data.attendees.length} asistentes`, data.agreements.length && `${data.agreements.length} acuerdos`, data.place].filter(Boolean).join(' · ') || 'Sin acta todavía'}</p>
          </button></li>; })}</ul>
          {!meetings.length && <p className="text-sm text-slate-400">Registra cada reunión con su acta, asistencia, acuerdos, PDF y fotos.</p>}
        </Panel>
    <Panel id="clinical" title="Flujos y protocolos del programa" icon={BookOpen} action={<span className="text-xs text-slate-400">Selecciona texto para anotarlo</span>}>
      <div className="space-y-2">{resources.map(resource => {
        const linked = records.filter(item => item.kind === 'resource' && item.category === resource.key);
        return <ProtocolNotesSection key={resource.key} resource={resource} open={openProtocols.includes(resource.key)} onToggle={() => toggleProtocol(resource.key)} notes={notes.filter(item => item.category === resource.key)} canEdit={canEdit && !showArchived} onSaveNote={async payload => !!(await saveRecord(payload))}>
          <ProtocolPreview resource={resource} linked={linked} onAttach={category => add('resource', { category })} canEdit={canEdit && !showArchived} />
          {linked.map(item => <div key={item.id} className="mt-2 flex justify-between rounded-lg border p-2"><OutLink url={item.url}>{item.title}</OutLink>{editButton(item)}</div>)}
        </ProtocolNotesSection>;
      })}</div>
    </Panel>
    <div className="grid gap-5 2xl:grid-cols-2">
      <Panel id="rosters" title="Nóminas de usuarios" icon={Users} action={addButton('roster', { category: 'DM2' })}>
        <p className="mb-3 text-xs text-slate-500">Accesos a nóminas institucionales. Los datos de pacientes permanecen en su sistema de origen y conservan sus permisos.</p><select aria-label="Filtrar nóminas" className={`${field} mb-3`} value={rosterFilter} onChange={e => setRosterFilter(e.target.value)}>{['Todos', ...rosterGroups].map(group => <option key={group}>{group}</option>)}</select>
        <div className="max-h-64 space-y-2 overflow-auto">{rosters.filter(item => rosterFilter === 'Todos' || item.category === rosterFilter).map(item => <div key={item.id} className="flex items-center justify-between rounded-xl border p-3"><div><p className="text-xs text-slate-500">{item.category}</p><OutLink url={item.url}>{item.title}</OutLink><p className="text-xs text-slate-500">{item.details}</p></div>{editButton(item)}</div>)}</div>{!rosters.length && <p className="text-sm text-slate-500">Añade enlaces por programa, examen pendiente o grupo de seguimiento.</p>}
      </Panel>

      <Panel id="arsenal" title="Arsenal farmacológico del programa" icon={Pill}>
        <p className="mb-3 text-sm text-slate-500">El equipo selecciona los medicamentos del programa desde el catálogo institucional. La inclusión no confirma stock ni reemplaza las restricciones de uso.</p>
        <div className="mb-4 flex flex-wrap gap-2"><Button variant={drugMode === 'program' ? 'default' : 'outline'} onClick={() => setDrugMode('program')}>Selección PSCV</Button><Button variant={drugMode === 'catalog' ? 'default' : 'outline'} onClick={() => setDrugMode('catalog')}>Explorar catálogo</Button><Input className="max-w-sm" placeholder="Buscar medicamento o principio activo" aria-label="Buscar en arsenal" value={drugSearch} onChange={e => setDrugSearch(e.target.value)} /><Link to="/PrescripcionInteligente/arsenal" className="self-center text-sm text-teal-700 underline">Arsenal completo</Link></div>
        {medications.isPending ? <p>Cargando catálogo…</p> : medications.isError ? <p role="alert">No se pudo consultar el arsenal. <button className="underline" onClick={() => medications.refetch()}>Reintentar</button></p> : <div className="grid max-h-96 gap-3 overflow-auto md:grid-cols-2">{drugs.map(med => { const chosen = selectedDrugs.find(item => item.reference_id === med.id); return <article key={med.id} className="rounded-xl border p-3"><h4 className="font-semibold">{med.name}</h4><p className="text-sm text-slate-600">{med.active_ingredient} · {med.presentation}</p><p className="mt-1 text-xs text-slate-500">{med.restrictions}</p><Button className="mt-3" size="sm" variant="outline" disabled={!canEdit || workspace.saving} onClick={() => chosen ? update(chosen, { archived: true }) : saveRecord(blank('medication', { title: med.name, reference_id: med.id, item_date: null, item_time: null }))}>{chosen ? 'Quitar de selección PSCV' : 'Añadir a selección PSCV'}</Button></article>; })}</div>}
        {!medications.isPending && !medications.isError && !drugs.length && <p className="text-sm text-slate-500">{drugMode === 'program' ? 'No hay medicamentos seleccionados que coincidan. Explora el catálogo para incorporarlos al programa.' : 'Sin coincidencias con la búsqueda.'}</p>}
      </Panel>
    </div>
      </div>

      <aside className="space-y-5 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto xl:pb-2 [scrollbar-width:thin]">
        <section id="pscv-calendar" className="scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {(() => {
            const dated = [...events, ...meetings, ...tasks.filter(item => item.item_date)];
            const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
            const dots = date => [...new Set(dated.filter(item => item.item_date === date).map(item => item.kind))];
            const dayItems = dated.filter(item => item.item_date === selectedDay).sort((x, y) => String(x.item_time || '').localeCompare(String(y.item_time || '')));
            const shift = delta => { const d = new Date(year, month + delta, 1); setYear(d.getFullYear()); setMonth(d.getMonth()); };
            const dot = { meeting: 'bg-violet-500', task: 'bg-amber-500', event: 'bg-teal-500' };
            return <>
              <div className="mb-3 flex items-center gap-1">
                <h3 className="flex flex-1 items-center gap-2 font-bold text-slate-900"><CalendarDays className="h-5 w-5 text-teal-700" />{months[month]} {year}</h3>
                <button type="button" aria-label="Mes anterior" onClick={() => shift(-1)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><ChevronLeft className="h-4 w-4" /></button>
                <button type="button" onClick={() => { setYear(new Date().getFullYear()); setMonth(new Date().getMonth()); setSelectedDay(today()); }} className="rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100">Hoy</button>
                <button type="button" aria-label="Mes siguiente" onClick={() => shift(1)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><ChevronRight className="h-4 w-4" /></button>
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center">
                {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((day, i) => <div key={i} className="pb-1 text-[11px] font-medium text-slate-400">{day}</div>)}
                {calendarDays(year, month).map((date, index) => date ? <button key={date} type="button" onClick={() => setSelectedDay(date)} aria-pressed={selectedDay === date} aria-label={date}
                  className={`flex h-10 flex-col items-center justify-center rounded-lg text-sm transition-colors duration-200 ${selectedDay === date ? 'bg-teal-700 font-semibold text-white' : date === today() ? 'bg-teal-50 font-semibold text-teal-800' : 'text-slate-700 hover:bg-slate-100'}`}>
                  {Number(date.slice(-2))}
                  <span className="mt-0.5 flex h-1.5 gap-0.5">{dots(date).map(kind => <span key={kind} className={`h-1.5 w-1.5 rounded-full ${selectedDay === date ? 'bg-white' : dot[kind]}`} />)}</span>
                </button> : <div key={`empty-${index}`} />)}
              </div>
              <div className="mt-2 flex justify-center gap-3 text-[11px] text-slate-500"><span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-teal-500" />Actividad</span><span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" />Tarea</span><span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-violet-500" />Reunión</span></div>
              <div className="mt-4 border-t pt-3">
                <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold capitalize text-slate-800">{new Date(`${selectedDay}T12:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })}</p><Button size="sm" variant="ghost" className="h-7 text-xs" disabled={!canEdit || showArchived} onClick={() => add('event', { item_date: selectedDay })}><Plus className="mr-1 h-3.5 w-3.5" />Actividad</Button></div>
                <ul className="space-y-1.5">{dayItems.map(item => <li key={item.id}><button type="button" onClick={() => openItem(item)} className="flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-sm hover:bg-slate-50"><span className={`h-2 w-2 shrink-0 rounded-full ${dot[item.kind]}`} /><span className="w-10 shrink-0 text-xs text-slate-500">{item.item_time?.slice(0, 5) || ''}</span><span className={`min-w-0 flex-1 truncate ${item.kind === 'task' && item.done ? 'text-slate-400 line-through' : ''}`}>{item.title}</span></button></li>)}</ul>
                {!dayItems.length && <p className="text-xs text-slate-400">Nada agendado este día.</p>}
              </div>
              <p className="mt-3 text-[11px] text-slate-400">{dated.filter(item => item.item_date?.startsWith(monthKey)).length} registros en {months[month].toLowerCase()}</p>
            </>;
          })()}
        </section>
        <section id="pscv-upcoming" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-900"><Clock className="h-5 w-5 text-teal-700" />Próximos 14 días</h3>
          <ul className="max-h-64 space-y-1.5 overflow-auto">{upcoming.map(item => <li key={item.id}><button type="button" onClick={() => openItem(item)} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-50">
            <span className={`h-2 w-2 shrink-0 rounded-full ${item.kind === 'meeting' ? 'bg-violet-500' : item.kind === 'task' ? 'bg-amber-500' : 'bg-teal-500'}`} />
            <span className="w-16 shrink-0 text-xs text-slate-500">{dueLabel(item.item_date)?.text}</span>
            <span className="min-w-0 flex-1 truncate">{item.title}</span>
          </button></li>)}</ul>
          {!upcoming.length && <p className="text-sm text-slate-400">Sin tareas, actividades ni reuniones en las próximas dos semanas.</p>}
        </section>
      </aside>
    </div>

    <Dialog open={!!editor} onOpenChange={open => { if (!open && !workspace.saving) setEditor(null); }}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogTitle>{editor?.id ? 'Editar' : 'Añadir'} {({ task: 'tarea', event: 'actividad', roster: 'nómina', resource: 'documento' })[editor?.kind]}</DialogTitle><DialogDescription>Información de coordinación del programa. No ingreses nombres, RUT ni datos clínicos de pacientes.</DialogDescription>{editor && <form onSubmit={saveEditor} className="space-y-3"><label className="block text-sm">Título<Input required maxLength={200} value={editor.title} onChange={e => setEditor({ ...editor, title: e.target.value })} /></label><label className="block text-sm">Detalles / responsable<textarea className={field} rows={3} maxLength={2000} value={editor.details} onChange={e => setEditor({ ...editor, details: e.target.value })} /></label>{['task', 'event'].includes(editor.kind) && <div className="flex gap-3"><label className="flex-1 text-sm">{editor.kind === 'task' ? 'Fecha de término (opcional)' : 'Fecha'}<Input type="date" required={editor.kind === 'event'} value={editor.item_date || ''} onChange={e => setEditor({ ...editor, item_date: e.target.value })} /></label>{editor.kind === 'event' && <label className="text-sm">Hora (opcional)<Input type="time" value={editor.item_time || ''} onChange={e => setEditor({ ...editor, item_time: e.target.value })} /></label>}{editor.kind === 'task' && <label className="text-sm">Se repite<select className={field} value={editor.recurrence || ''} onChange={e => setEditor({ ...editor, recurrence: e.target.value })}><option value="">No</option>{Object.entries(RECURRENCES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}</div>}{editor.kind === 'roster' && <label className="block text-sm">Grupo<select className={field} value={editor.category} onChange={e => setEditor({ ...editor, category: e.target.value })}>{rosterGroups.map(group => <option key={group}>{group}</option>)}</select></label>}{['roster', 'resource'].includes(editor.kind) && <label className="block text-sm">Enlace institucional HTTPS<Input required type="url" value={editor.url} onChange={e => setEditor({ ...editor, url: e.target.value })} placeholder="https://…" /></label>}{error && <p role="alert" className="text-sm text-red-700">{error}</p>}<div className="flex flex-wrap gap-2"><Button disabled={!canEdit || workspace.saving}>{workspace.saving ? 'Guardando…' : 'Guardar para el equipo'}</Button>{editor.id && <Button type="button" variant="outline" disabled={!canEdit || workspace.saving} onClick={async () => { setError(''); try { await workspace.save({ id: editor.id, version: editor.version, archived: !editor.archived }); setEditor(null); } catch (err) { setError(err.message); } }}>{editor.archived ? 'Restaurar' : 'Archivar'}</Button>}<Button type="button" variant="ghost" disabled={workspace.saving} onClick={() => setEditor(null)}>Cancelar</Button></div></form>}</DialogContent></Dialog>
    {openMeeting && <MeetingPage key={openMeeting.id} meeting={openMeeting} files={workspace.files} canEdit={canEdit && !openMeeting.archived} onSave={workspace.save} onCreateTask={async task => saveRecord(blank('task', { ...task, item_date: null, item_time: null }))} onClose={() => setMeetingId(null)} />}
  </div>;
}
