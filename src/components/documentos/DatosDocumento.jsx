import { useId, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Stethoscope, UserRound, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatRut } from '@/lib/rut-ges';
import { medicoCompleto, puedeUsarFirma, guardarMedicoDocumento } from '@/lib/medicoDocumento';

function ContenidoPlegable({ abierto, id, onFocusCapture, children }) {
  const reducirMovimiento = useReducedMotion();
  return <AnimatePresence initial={false}>{abierto && <motion.div key={id} id={id} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reducirMovimiento ? 0 : 0.24, ease: [0.25, 0.1, 0.25, 1] }} className="overflow-hidden" onFocusCapture={onFocusCapture}><div className="space-y-4 border-t p-4">{children}</div></motion.div>}</AnimatePresence>;
}

export function DatosPaciente({ completo, children }) {
  const [expandido, setExpandido] = useState(null);
  const id = useId();
  const abierto = expandido ?? !completo;
  return <section className="rounded-2xl border border-slate-200 bg-white shadow-sm" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget) && completo) setExpandido(null); }}>
    <button type="button" className="flex w-full items-center gap-3 p-4 text-left" aria-expanded={abierto} aria-controls={id} onClick={() => setExpandido(!abierto)}><UserRound className="h-10 w-10 shrink-0 rounded-xl bg-slate-100 p-2 text-slate-600" /><span className="flex-1 font-semibold">Datos del paciente</span><span className="text-xs text-blue-700">{abierto ? 'Colapsar' : 'Editar'}</span><ChevronDown className={`h-4 w-4 transition-transform duration-200 motion-reduce:transition-none ${abierto ? 'rotate-180' : ''}`} /></button>
    <ContenidoPlegable abierto={abierto} id={id} onFocusCapture={() => setExpandido(true)}>{children}<div className="flex justify-end"><Button size="sm" variant="outline" disabled={!completo} onClick={() => setExpandido(false)}>Listo</Button></div></ContenidoPlegable>
  </section>;
}

export function DatosMedico({ medico, onChange, firma, onFirma }) {
  const [expandido, setExpandido] = useState(null);
  const id = useId();
  const completo = medicoCompleto(medico);
  const disponible = puedeUsarFirma(medico);
  const abierto = expandido ?? !completo;
  const editar = (campo, valor) => {
    const actualizado = { ...medico, [campo]: valor };
    onChange(actualizado);
    guardarMedicoDocumento(actualizado);
    if (!puedeUsarFirma(actualizado)) onFirma(false);
  };
  return <section className="rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget) && completo) setExpandido(null); }}>
    <div className="flex flex-wrap items-center gap-3 p-4"><button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={abierto} aria-controls={id} onClick={() => setExpandido(!abierto)}><Stethoscope className="h-10 w-10 shrink-0 rounded-xl bg-blue-50 p-2 text-blue-700" /><span className="min-w-0 flex-1"><span className="block text-xs text-slate-500">Datos del médico</span><span className="block font-semibold">{medico.nombre || 'Completar médico'}</span><span className="block text-xs text-slate-500">{medico.titulo} · RUT {medico.rut}</span></span><span className="text-xs text-blue-700">{abierto ? 'Colapsar' : 'Editar'}</span><ChevronDown className={`h-4 w-4 transition-transform duration-200 motion-reduce:transition-none ${abierto ? 'rotate-180' : ''}`} /></button><label className="flex items-center gap-2 rounded-full border bg-slate-50 px-4 py-2 text-sm"><input type="checkbox" className="accent-blue-600" checked={firma && disponible} disabled={!disponible} onChange={e => onFirma(e.target.checked)} />Incluir firma</label></div>
    {!disponible && <p className="px-4 pb-3 text-xs text-slate-500">Este profesional requiere firma y timbre manuales.</p>}
    <ContenidoPlegable abierto={abierto} id={id} onFocusCapture={() => setExpandido(true)}><div className="grid gap-3 md:grid-cols-3">{[['nombre', 'Nombre del médico'], ['rut', 'RUT del médico'], ['titulo', 'Título / especialidad']].map(([campo, etiqueta]) => <label key={campo} className="block text-sm font-medium">{etiqueta} *<input className="mt-1 w-full rounded-lg border px-3 py-2" value={medico[campo]} onChange={e => editar(campo, campo === 'rut' ? formatRut(e.target.value) : e.target.value)} /></label>)}</div>{!completo && <p className="text-xs text-red-600">Completa nombre, RUT válido y título.</p>}<div className="flex justify-end"><Button size="sm" variant="outline" disabled={!completo} onClick={() => setExpandido(false)}>Listo</Button></div></ContenidoPlegable>
  </section>;
}
