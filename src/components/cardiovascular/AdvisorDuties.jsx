import { useState } from 'react';
import { Check, ChevronDown, Eye, Plus, Repeat, Stethoscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ADVISOR_DUTIES, DUTY_GROUPS, DUTY_SOURCES, FO_FLOW, dutyRef } from './pscvDuties';
import { RECURRENCES } from './pscvTasks';

const TONE = { ok: 'border-emerald-200 bg-emerald-50 text-emerald-900', refer: 'border-sky-200 bg-sky-50 text-sky-900', act: 'border-violet-200 bg-violet-50 text-violet-900' };

function FlowNode({ node }) {
  return <li className="relative pl-4 before:absolute before:left-0 before:top-3 before:h-px before:w-3 before:bg-slate-300">
    <div className={`inline-block rounded-lg border px-2 py-1 text-xs ${node.tone ? TONE[node.tone] : 'border-slate-200 bg-white font-semibold text-slate-800'}`}>
      {node.text}{node.note && <span className="mt-0.5 block font-normal text-slate-500">{node.note}</span>}
    </div>
    {node.children?.length > 0 && <ul className="ml-3 mt-1.5 space-y-1.5 border-l border-slate-200">{node.children.map((child, i) => <FlowNode key={i} node={child} />)}</ul>}
  </li>;
}

// Funciones del médico asesor PSCV según los protocolos troncales, con su fuente. Las periódicas se pueden
// convertir en tareas recurrentes del panel (una por función; no se duplican).
export default function AdvisorDuties({ items, canEdit, onAddTask }) {
  const [openKey, setOpenKey] = useState(null);
  const [flowOpen, setFlowOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const linked = key => items.some(item => item.kind === 'task' && !item.archived && item.reference_id === dutyRef({ key }));
  const missing = ADVISOR_DUTIES.filter(duty => duty.recurrence && !linked(duty.key));
  const addAll = async () => {
    setBusy(true);
    for (const duty of missing) await onAddTask(duty); // eslint-disable-line no-await-in-loop
    setBusy(false);
  };

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
      <span className="flex-1">Extraídas de: {Object.values(DUTY_SOURCES).join(' · ')}.</span>
      {canEdit && missing.length > 0 && <Button size="sm" onClick={addAll} disabled={busy} className="h-8 gap-1 bg-teal-700 text-xs hover:bg-teal-800"><Repeat className="h-3.5 w-3.5" />Crear {missing.length} tareas recurrentes</Button>}
      {missing.length === 0 && <span className="inline-flex items-center gap-1 font-medium text-emerald-700"><Check className="h-3.5 w-3.5" />Todas las periódicas están en tareas</span>}
    </div>

    {DUTY_GROUPS.map(group => {
      const duties = ADVISOR_DUTIES.filter(duty => duty.group === group.id);
      return <section key={group.id}>
        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">{group.title}</p>
        <ul className="space-y-1.5">{duties.map(duty => {
          const open = openKey === duty.key;
          const done = duty.recurrence && linked(duty.key);
          return <li key={duty.key} className="rounded-xl border border-slate-200">
            <div className="flex items-center gap-2 px-3 py-2">
              <button type="button" onClick={() => setOpenKey(open ? null : duty.key)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
                <span className="min-w-0 flex-1 text-sm font-medium text-slate-900">{duty.title}</span>
              </button>
              {duty.recurrence && (done
                ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"><Check className="h-3 w-3" />{RECURRENCES[duty.recurrence]}</span>
                : canEdit && <Button size="sm" variant="ghost" onClick={() => onAddTask(duty)} className="h-7 shrink-0 gap-1 px-2 text-xs text-teal-700"><Plus className="h-3.5 w-3.5" />Tarea</Button>)}
            </div>
            <div className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <div className="min-h-0 overflow-hidden">
                <div className="border-t border-slate-100 px-3 py-2 text-xs leading-relaxed text-slate-600">
                  <p>{duty.detail}</p>
                  <div className="mt-2 flex flex-wrap gap-1">{duty.sources.map(([doc, where]) => <span key={doc + where} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">{DUTY_SOURCES[doc]} · {where}</span>)}</div>
                  {duty.key === 'retinopatia' && <button type="button" onClick={() => setFlowOpen(true)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 underline"><Eye className="h-3.5 w-3.5" />Ver flujo de resultado FO</button>}
                </div>
              </div>
            </div>
          </li>;
        })}</ul>
      </section>;
    })}

    <section className="rounded-xl border border-slate-200">
      <button type="button" onClick={() => setFlowOpen(open => !open)} aria-expanded={flowOpen} className="flex w-full items-center gap-2 px-3 py-2.5 text-left">
        <Stethoscope className="h-4 w-4 text-teal-700" />
        <span className="flex-1 text-sm font-semibold text-slate-900">Flujo de resultado de fondo de ojo</span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-300 ${flowOpen ? 'rotate-180' : ''}`} />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${flowOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="min-h-0 overflow-hidden">
          <div className="border-t border-slate-100 p-3">
            <ul className="space-y-2">{FO_FLOW.branches.map((branch, i) => <FlowNode key={i} node={branch} />)}</ul>
            <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-500"><span className="rounded border border-emerald-200 bg-emerald-50 px-1.5">Continúa en APS</span><span className="rounded border border-sky-200 bg-sky-50 px-1.5">Deriva a nivel secundario</span><span className="rounded border border-violet-200 bg-violet-50 px-1.5">Acción del establecimiento</span><span>Fuente: {DUTY_SOURCES[FO_FLOW.source]}</span></div>
          </div>
        </div>
      </div>
    </section>
  </div>;
}
