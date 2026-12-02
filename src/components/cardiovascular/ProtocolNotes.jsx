import { useEffect, useRef, useState } from 'react';
import { ChevronDown, MessageSquareQuote, Pencil, Pin, StickyNote, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { readJson } from './pscvTasks';

const EMPTY_NOTE = { quote: '', text: '', pinned: false };
const NOTE_HIGHLIGHT = 'pscv-note';
const NOTE_FOCUS = 'pscv-note-focus';
const fold = value => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ');
export const noteData = item => readJson(item?.details, EMPTY_NOTE);

// Un solo resaltado CSS para todas las secciones abiertas (los nombres de ::highlight deben ser fijos).
const painted = new Map();
function repaint() {
  const ranges = [...painted.values()].flat();
  if (ranges.length) CSS.highlights.set(NOTE_HIGHLIGHT, new Highlight(...ranges)); else CSS.highlights.delete(NOTE_HIGHLIGHT);
}

// Busca en el documento el texto citado por una nota (dentro de un mismo nodo de texto) y devuelve su Range.
function findQuote(root, quote) {
  const needle = fold(quote).trim().slice(0, 80);
  if (!root || needle.length < 3) return null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue;
    const folded = Array.from(text, ch => (/\s/.test(ch) ? ' ' : fold(ch)[0] || ch)).join('');
    const at = folded.indexOf(needle);
    if (at >= 0) { const range = new Range(); range.setStart(node, at); range.setEnd(node, Math.min(text.length, at + needle.length)); return range; }
  }
  return null;
}

// Un protocolo del programa: plegado por defecto; al abrirlo, el documento a la izquierda y sus notas a la derecha,
// como los comentarios de un visor de PDF. Seleccionar texto ofrece "Anotar" y la cita queda destacada.
export function ProtocolNotesSection({ resource, open, onToggle, notes, canEdit, onSaveNote, children }) {
  const docRef = useRef(null);
  const [selection, setSelection] = useState(null); // { quote, top, left }
  const [draft, setDraft] = useState(null); // { id?, version?, quote, text, pinned }
  // Una vez abierto sigue montado, para que al plegarse se anime en vez de desaparecer.
  const [mounted, setMounted] = useState(open);
  useEffect(() => { if (open) setMounted(true); }, [open]);
  const supported = typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';
  const sorted = [...notes].sort((a, b) => Number(noteData(b).pinned) - Number(noteData(a).pinned) || String(b.updated_at).localeCompare(String(a.updated_at)));

  // Destaca en el documento las citas de las notas (se rehace cuando el contenido termina de cargar).
  useEffect(() => {
    if (!open || !supported) return undefined;
    const root = docRef.current;
    const paint = () => {
      painted.set(resource.key, notes.map(note => findQuote(root, noteData(note).quote)).filter(Boolean));
      repaint();
    };
    paint();
    let timer = 0;
    const observer = new MutationObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(paint, 250); });
    if (root) observer.observe(root, { subtree: true, childList: true, characterData: true });
    return () => { observer.disconnect(); window.clearTimeout(timer); painted.delete(resource.key); repaint(); };
  }, [open, notes, resource.key, supported]);

  const onMouseUp = () => {
    if (!canEdit) return;
    const sel = window.getSelection();
    const quote = sel?.toString().trim();
    if (!quote || quote.length < 3 || !docRef.current?.contains(sel.anchorNode)) { setSelection(null); return; }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    const box = docRef.current.getBoundingClientRect();
    setSelection({ quote: quote.slice(0, 400), top: rect.bottom - box.top + docRef.current.scrollTop + 6, left: Math.min(rect.left - box.left, box.width - 120) });
  };
  const focusQuote = note => {
    const range = findQuote(docRef.current, noteData(note).quote);
    if (!range) return;
    const scroller = docRef.current;
    scroller.scrollTo({ top: range.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 60, behavior: 'smooth' });
    if (supported) { CSS.highlights.set(NOTE_FOCUS, new Highlight(range)); window.setTimeout(() => CSS.highlights.delete(NOTE_FOCUS), 1800); }
  };
  const submit = async event => {
    event.preventDefault();
    if (!draft.text.trim() && !draft.quote) return;
    const { id, version, ...data } = draft;
    const ok = await onSaveNote({ ...(id && { id, version }), kind: 'note', category: resource.key, title: (data.text.trim() || data.quote).slice(0, 120), details: JSON.stringify({ quote: data.quote, text: data.text.trim(), pinned: !!data.pinned }) });
    if (ok) setDraft(null);
  };

  return <div className="overflow-hidden rounded-xl border border-slate-200">
    <button type="button" onClick={onToggle} aria-expanded={open} className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${open ? 'bg-teal-50/70' : 'bg-white hover:bg-slate-50'}`}>
      <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-slate-900">{resource.label}</span><span className="text-xs text-slate-500">{resource.group}{!resource.id ? ' · documento local' : ''}</span></span>
      {notes.length > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800"><StickyNote className="h-3 w-3" />{notes.length}</span>}
      <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
    </button>
    <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
      <div className="min-h-0 overflow-hidden">
        {mounted && <div className="grid gap-4 border-t p-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div ref={docRef} onMouseUp={onMouseUp} className="relative max-h-[34rem] min-w-0 overflow-auto rounded-xl border bg-white p-3">
            {children}
            {selection && <button type="button" style={{ top: selection.top, left: Math.max(0, selection.left) }} onMouseDown={e => e.preventDefault()} onClick={() => { setDraft({ ...EMPTY_NOTE, quote: selection.quote }); setSelection(null); window.getSelection()?.removeAllRanges(); }}
              className="absolute z-20 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg animate-in fade-in zoom-in-95 duration-150"><MessageSquareQuote className="h-3.5 w-3.5" />Anotar</button>}
          </div>
          <aside className="space-y-2">
            <div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Notas del equipo</p>{canEdit && !draft && <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setDraft({ ...EMPTY_NOTE })}>+ Nota</Button>}</div>
            {draft && <form onSubmit={submit} className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-2">
              {draft.quote && <blockquote className="border-l-2 border-amber-400 pl-2 text-xs italic text-slate-600">“{draft.quote}”</blockquote>}
              <textarea autoFocus rows={3} maxLength={4000} className="w-full rounded-md border border-amber-200 bg-white p-2 text-sm" placeholder="Nota local: criterio, contacto, excepción…" value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })} />
              <div className="flex items-center gap-2"><label className="flex items-center gap-1 text-xs text-slate-600"><input type="checkbox" checked={draft.pinned} onChange={e => setDraft({ ...draft, pinned: e.target.checked })} />Fijar</label><Button type="button" size="sm" variant="ghost" className="ml-auto h-7 text-xs" onClick={() => setDraft(null)}>Cancelar</Button><Button size="sm" className="h-7 text-xs">Guardar</Button></div>
            </form>}
            {!draft && !notes.length && <p className="text-xs text-slate-400">{canEdit ? 'Selecciona texto del documento para anotarlo, o crea una nota libre.' : 'Sin notas.'}</p>}
            <ul className="max-h-[30rem] space-y-2 overflow-auto">{sorted.map(note => { const data = noteData(note); return <li key={note.id} className={`group rounded-lg border p-2 text-sm ${data.pinned ? 'border-amber-300 bg-amber-50' : 'bg-white'}`}>
              {data.quote && <button type="button" onClick={() => focusQuote(note)} title="Ver en el documento" className="mb-1 block w-full border-l-2 border-amber-400 pl-2 text-left text-xs italic text-slate-500 hover:text-slate-800">“{data.quote.length > 140 ? `${data.quote.slice(0, 140)}…` : data.quote}”</button>}
              {data.text && <p className="whitespace-pre-wrap text-slate-800">{data.text}</p>}
              <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">{data.pinned && <Pin className="h-3 w-3 text-amber-600" />}<span>{new Date(note.updated_at || note.created_at).toLocaleDateString('es-CL')}</span>
                {canEdit && <span className="ml-auto flex opacity-0 transition group-hover:opacity-100"><button type="button" aria-label="Editar nota" onClick={() => setDraft({ id: note.id, version: note.version, ...data })} className="rounded p-1 hover:text-slate-700"><Pencil className="h-3 w-3" /></button><button type="button" aria-label="Archivar nota" onClick={() => window.confirm('¿Archivar esta nota?') && onSaveNote({ id: note.id, version: note.version, archived: true })} className="rounded p-1 hover:text-red-600"><Trash2 className="h-3 w-3" /></button></span>}
              </div>
            </li>; })}</ul>
          </aside>
        </div>}
      </div>
    </div>
  </div>;
}
