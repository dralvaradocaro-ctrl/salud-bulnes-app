import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, FileText, ImageIcon, ListPlus, Loader2, MapPin, Paperclip, Plus, Trash2, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { readJson } from './pscvTasks';

const EMPTY_MEETING = { place: '', agenda: '', notes: '', attendees: [], agreements: [] };
const field = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm';
const safeName = name => name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_').slice(-80);

export const meetingData = item => readJson(item?.details, EMPTY_MEETING);

// Archivos de una reunión: bucket privado (compartido) o IndexedDB (modo local), según `store`.
function useMeetingFiles(store, meetingId) {
  const [files, setFiles] = useState([]);
  const [state, setState] = useState('idle');
  const load = async () => {
    if (!meetingId) return;
    setState('loading');
    try { setFiles(await store.list(meetingId)); setState('ready'); } catch { setState('error'); }
  };
  useEffect(() => { load(); }, [store, meetingId]); // eslint-disable-line react-hooks/exhaustive-deps
  return { files, state, reload: load };
}

// "Subpágina" de una reunión: datos, asistencia, tabla, desarrollo, acuerdos (que pasan a tareas) y archivos.
export default function MeetingPage({ meeting, canEdit, files: store, onSave, onCreateTask, onClose }) {
  const [draft, setDraft] = useState(() => ({ title: meeting.title, item_date: meeting.item_date || '', item_time: meeting.item_time?.slice(0, 5) || '', ...meetingData(meeting) }));
  const [newAttendee, setNewAttendee] = useState('');
  const [newAgreement, setNewAgreement] = useState('');
  const [status, setStatus] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef(null);
  const { files, state: filesState, reload } = useMeetingFiles(store, meeting.id);
  const dirty = useRef(false);
  // Versión vigente de la reunión (cambia tras cada guardado) para no chocar con la propia edición anterior.
  const latest = useRef(meeting);
  latest.current = meeting;
  const set = patch => { dirty.current = true; setStatus(''); setDraft(old => ({ ...old, ...patch })); };

  const save = async (next = draft) => {
    const { title, item_date, item_time, ...rest } = next;
    if (!title.trim() || !item_date) { setStatus('La reunión necesita título y fecha.'); return false; }
    try {
      await onSave({ id: latest.current.id, version: latest.current.version, kind: 'meeting', title: title.trim(), item_date, item_time: item_time || null, details: JSON.stringify(rest) });
      dirty.current = false; setStatus('Guardado'); return true;
    } catch (err) { setStatus(err.message); return false; }
  };
  const close = async () => { if (dirty.current && canEdit && !(await save())) return; onClose(); };

  const addAttendee = event => {
    event.preventDefault();
    const names = newAttendee.split(/[,;\n]/).map(name => name.trim()).filter(Boolean);
    if (!names.length) return;
    set({ attendees: [...draft.attendees, ...names.map(name => ({ name, present: true }))] });
    setNewAttendee('');
  };
  const addAgreement = event => {
    event.preventDefault();
    if (!newAgreement.trim()) return;
    set({ agreements: [...draft.agreements, { text: newAgreement.trim(), taskId: '' }] });
    setNewAgreement('');
  };
  const agreementToTask = async index => {
    const agreement = draft.agreements[index];
    const taskId = await onCreateTask({ title: agreement.text.slice(0, 200), details: `Acuerdo de la reunión "${draft.title}" (${draft.item_date}).`, category: `reunion:${meeting.id}` });
    if (!taskId) return;
    const next = { ...draft, agreements: draft.agreements.map((item, i) => (i === index ? { ...item, taskId } : item)) };
    setDraft(next);
    await save(next);
  };
  const upload = async list => {
    const chosen = [...(list || [])];
    if (!chosen.length) return;
    setUploading(true); setStatus('');
    for (const file of chosen) {
      if (file.size > 20 * 1024 * 1024) { setStatus(`${file.name}: supera 20 MB.`); continue; }
      try { await store.upload(`${meeting.id}/${Date.now()}-${safeName(file.name)}`, file); } catch (err) { setStatus(`No se pudo subir ${file.name}. ${err.message || ''}`); }
    }
    setUploading(false);
    reload();
  };
  const remove = async path => {
    if (!window.confirm('¿Eliminar este archivo de la reunión?')) return;
    try { await store.remove(path); reload(); } catch (err) { setStatus(err.message || 'No se pudo eliminar.'); }
  };

  const present = draft.attendees.filter(a => a.present).length;
  return <Dialog open onOpenChange={open => { if (!open) close(); }}>
    <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto p-0">
      <div className="sticky top-0 z-10 border-b bg-white/95 px-6 py-4 backdrop-blur">
        <DialogTitle className="sr-only">Reunión</DialogTitle>
        <DialogDescription className="sr-only">Acta, asistencia, acuerdos y archivos de la reunión.</DialogDescription>
        <input aria-label="Título de la reunión" disabled={!canEdit} value={draft.title} onChange={e => set({ title: e.target.value })} className="w-full bg-transparent text-xl font-bold text-slate-900 outline-none" placeholder="Título de la reunión" />
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <label className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-violet-600" /><Input type="date" disabled={!canEdit} className="h-8 w-40" value={draft.item_date} onChange={e => set({ item_date: e.target.value })} /></label>
          <Input type="time" aria-label="Hora" disabled={!canEdit} className="h-8 w-28" value={draft.item_time} onChange={e => set({ item_time: e.target.value })} />
          <label className="flex flex-1 items-center gap-1.5"><MapPin className="h-4 w-4 text-violet-600" /><Input disabled={!canEdit} className="h-8" placeholder="Lugar o enlace" value={draft.place} onChange={e => set({ place: e.target.value })} /></label>
        </div>
      </div>

      <div className="grid gap-6 px-6 py-5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <label className="block"><span className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">Tabla / temas</span><textarea disabled={!canEdit} rows={3} className={field} value={draft.agenda} onChange={e => set({ agenda: e.target.value })} placeholder="1. Revisión de indicadores&#10;2. Fondos de ojo pendientes…" /></label>
          <label className="block"><span className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">Desarrollo</span><textarea disabled={!canEdit} rows={8} className={field} value={draft.notes} onChange={e => set({ notes: e.target.value })} placeholder="Qué se revisó y conversó…" /></label>
          <section>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Acuerdos</p>
            <ul className="space-y-2">{draft.agreements.map((agreement, index) => <li key={index} className="flex items-start gap-2 rounded-lg border p-2 text-sm">
              <span className="flex-1 whitespace-pre-wrap">{agreement.text}</span>
              {agreement.taskId
                ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700"><Check className="h-3 w-3" />En tareas</span>
                : <Button type="button" size="sm" variant="outline" disabled={!canEdit} onClick={() => agreementToTask(index)} className="h-7 shrink-0 gap-1 text-xs"><ListPlus className="h-3.5 w-3.5" />Crear tarea</Button>}
              <button type="button" disabled={!canEdit} aria-label="Quitar acuerdo" onClick={() => set({ agreements: draft.agreements.filter((_, i) => i !== index) })} className="rounded p-1 text-slate-400 hover:text-red-600"><X className="h-4 w-4" /></button>
            </li>)}</ul>
            {canEdit && <form onSubmit={addAgreement} className="mt-2 flex gap-2"><Input value={newAgreement} onChange={e => setNewAgreement(e.target.value)} placeholder="Nuevo acuerdo…" /><Button variant="outline" size="icon" aria-label="Añadir acuerdo"><Plus className="h-4 w-4" /></Button></form>}
          </section>
        </div>

        <div className="space-y-5">
          <section>
            <p className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500"><span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />Asistencia</span><span className="font-medium normal-case text-slate-400">{present}/{draft.attendees.length} presentes</span></p>
            <ul className="space-y-1">{draft.attendees.map((attendee, index) => <li key={index} className="flex items-center gap-2 text-sm">
              <input type="checkbox" disabled={!canEdit} checked={attendee.present} onChange={e => set({ attendees: draft.attendees.map((a, i) => (i === index ? { ...a, present: e.target.checked } : a)) })} aria-label={`${attendee.name} presente`} />
              <span className={`flex-1 ${attendee.present ? '' : 'text-slate-400 line-through'}`}>{attendee.name}</span>
              <button type="button" disabled={!canEdit} aria-label={`Quitar ${attendee.name}`} onClick={() => set({ attendees: draft.attendees.filter((_, i) => i !== index) })} className="rounded p-0.5 text-slate-300 hover:text-red-600"><X className="h-3.5 w-3.5" /></button>
            </li>)}</ul>
            {canEdit && <form onSubmit={addAttendee} className="mt-2 flex gap-2"><Input value={newAttendee} onChange={e => setNewAttendee(e.target.value)} placeholder="Nombre (o varios separados por coma)" /><Button variant="outline" size="icon" aria-label="Añadir asistente"><Plus className="h-4 w-4" /></Button></form>}
          </section>

          <section>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500"><Paperclip className="h-3.5 w-3.5" />Acta y registro gráfico</p>
            <div
              onDragOver={e => { e.preventDefault(); }}
              onDrop={e => { e.preventDefault(); if (canEdit) upload(e.dataTransfer.files); }}
              className="rounded-xl border border-dashed border-slate-300 p-3 text-center text-xs text-slate-500"
            >
              {uploading ? <span className="inline-flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" />Subiendo…</span> : <>Arrastra el PDF del acta o fotos, o <button type="button" disabled={!canEdit} onClick={() => fileInput.current?.click()} className="font-semibold text-violet-700 underline">elige archivos</button></>}
              <input ref={fileInput} type="file" multiple accept="application/pdf,image/*" className="hidden" onChange={e => { upload(e.target.files); e.target.value = ''; }} />
            </div>
            {filesState === 'error' && <p className="mt-2 text-xs text-red-700">No se pudieron listar los archivos.</p>}
            <div className="mt-3 grid grid-cols-3 gap-2">{files.filter(f => f.image).map(file => <div key={file.path} className="group relative overflow-hidden rounded-lg border">
              <a href={file.url} target="_blank" rel="noopener noreferrer"><img src={file.url} alt={file.name} className="aspect-square w-full object-cover" /></a>
              {canEdit && <button type="button" aria-label={`Eliminar ${file.name}`} onClick={() => remove(file.path)} className="absolute right-1 top-1 rounded bg-white/90 p-1 text-slate-500 opacity-0 transition group-hover:opacity-100 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>}
            </div>)}</div>
            <ul className="mt-2 space-y-1">{files.filter(f => !f.image).map(file => <li key={file.path} className="flex items-center gap-2 rounded-lg border p-2 text-sm">
              <FileText className="h-4 w-4 shrink-0 text-red-600" /><a href={file.url} target="_blank" rel="noopener noreferrer" className="flex-1 truncate text-slate-800 underline">{file.name}</a>
              {canEdit && <button type="button" aria-label={`Eliminar ${file.name}`} onClick={() => remove(file.path)} className="text-slate-400 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>}
            </li>)}</ul>
            {filesState === 'ready' && !files.length && <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400"><ImageIcon className="h-3.5 w-3.5" />Sin archivos todavía.</p>}
          </section>
        </div>
      </div>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t bg-white/95 px-6 py-3 backdrop-blur">
        {status && <p role="status" className={`mr-auto text-sm ${status === 'Guardado' ? 'text-emerald-700' : 'text-red-700'}`}>{status}</p>}
        {canEdit && meeting.id && <Button type="button" variant="ghost" className="mr-auto text-slate-500" onClick={async () => { if (!window.confirm('¿Archivar esta reunión?')) return; try { await onSave({ id: latest.current.id, version: latest.current.version, archived: true }); onClose(); } catch (err) { setStatus(err.message); } }}>Archivar</Button>}
        <Button type="button" variant="outline" onClick={close}>Cerrar</Button>
        {canEdit && <Button type="button" onClick={() => save()} className="bg-violet-700 hover:bg-violet-800">Guardar reunión</Button>}
      </div>
    </DialogContent>
  </Dialog>;
}
