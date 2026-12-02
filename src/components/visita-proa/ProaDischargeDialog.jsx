import { useEffect, useMemo, useState } from 'react';
import { BedDouble, LogOut, ShieldPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ALL_BEDS } from '@/components/agenda-diaria/bedCatalog';

// Mismas causas y misma conducta antimicrobiana que el egreso de Vista Hospitalizados,
// para que el registro histórico quede igual venga de donde venga el egreso.
export const DISCHARGE_REASONS = ['Alta médica', 'Fallecimiento', 'Traslado a otro servicio', 'Traslado a otro establecimiento', 'Hospitalización domiciliaria', 'Otro'];
const SERVICE_OPTIONS = [
  { value: 'MQ1', label: 'MQ1' },
  { value: 'MQ2', label: 'MQ2' },
  { value: 'PED', label: 'Pediatría' },
  { value: 'GINE', label: 'Gineco-Obstetricia' },
];
const todayIso = () => new Date().toISOString().slice(0, 10);
const input = 'h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100';

const dayCount = (start, end) => {
  if (!start) return null;
  const from = new Date(`${String(start).slice(0, 10)}T00:00:00`);
  const until = new Date(`${String(end || todayIso()).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(until.getTime()) || until < from) return null;
  return Math.floor((until - from) / 86400000) + 1;
};
const doseText = item => [
  item.dosis || [item.dosis_cantidad, item.dosis_unidad].filter(Boolean).join(' '),
  item.intervalo_horas && `c/${item.intervalo_horas} h`,
  item.via,
].filter(Boolean).join(' · ');

function Field({ label, children }) {
  return <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>{children}</label>;
}

export default function ProaDischargeDialog({ open, onOpenChange, form, saving, onConfirm }) {
  const antibiotics = useMemo(() => (form?.antibioticos || []).map((item, index) => ({ item, index })).filter(({ item }) => item?.nombre), [form?.antibioticos]);
  const [scope, setScope] = useState('hospital');
  const [draft, setDraft] = useState({ fecha: todayIso(), motivo: '', destinoServicio: '', destinoCama: '', actions: {}, stops: {}, indicacion: '' });

  useEffect(() => {
    if (!open) return;
    const today = todayIso();
    setScope('hospital');
    setDraft({
      fecha: today, motivo: '', destinoServicio: '', destinoCama: '', indicacion: '',
      actions: Object.fromEntries(antibiotics.map(({ item, index }) => [index, item.termino && item.termino < today ? 'suspendido' : 'suspender'])),
      stops: Object.fromEntries(antibiotics.map(({ item, index }) => [index, item.termino || today])),
    });
  }, [open, antibiotics]);

  const set = patch => setDraft(old => ({ ...old, ...patch }));
  const destinationBeds = ALL_BEDS.filter(bed => bed.serviceShort === draft.destinoServicio);
  const isTransfer = draft.motivo === 'Traslado a otro servicio';
  const dateError = form?.fecha_ingreso && draft.fecha && draft.fecha < form.fecha_ingreso ? 'La fecha de egreso no puede ser anterior al ingreso.' : '';
  const continues = Object.values(draft.actions).includes('continuar');
  const canConfirm = scope === 'proa' || (draft.fecha && draft.motivo && !dateError && (!isTransfer || (draft.destinoServicio && draft.destinoCama)));

  const confirm = () => {
    if (!canConfirm || saving) return;
    if (scope === 'proa') { onConfirm({ scope: 'proa' }); return; }
    const antibioticStops = {};
    const continued = [];
    antibiotics.forEach(({ item, index }) => {
      const action = draft.actions[index];
      if (action === 'suspender' || action === 'suspendido') antibioticStops[index] = draft.stops[index] || item.termino || draft.fecha;
      if (action === 'continuar') continued.push([item.nombre, doseText(item).replaceAll(' · ', ' ')].filter(Boolean).join(' '));
    });
    onConfirm({
      scope: 'hospital',
      fecha: draft.fecha,
      details: {
        motivo: draft.motivo,
        destinoServicio: isTransfer ? draft.destinoServicio : '',
        destinoCama: isTransfer ? draft.destinoCama : '',
        antibioticStops,
        antibioticoAlta: continued.join('\n'),
        antibioticoAltaIndicacion: continues ? draft.indicacion : '',
      },
    });
  };

  const scopeOption = (value, Icon, title, text) => (
    <button
      type="button"
      onClick={() => setScope(value)}
      aria-pressed={scope === value}
      className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition-colors ${scope === value ? (value === 'hospital' ? 'border-red-500 bg-red-50' : 'border-teal-500 bg-teal-50') : 'border-slate-200 bg-white hover:border-slate-300'}`}
    >
      <Icon className={`mt-0.5 h-5 w-5 flex-none ${value === 'hospital' ? 'text-red-600' : 'text-teal-600'}`} aria-hidden="true" />
      <span><span className="block text-sm font-bold text-slate-900">{title}</span><span className="block text-xs text-slate-600">{text}</span></span>
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={value => { if (!saving) onOpenChange(value); }}>
      <DialogContent overlayClassName="z-[80]" className="z-[80] max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Egresar paciente{form?.paciente ? ` — ${form.paciente}` : ''}</DialogTitle>
          <DialogDescription>Se guarda primero la evolución actual y luego se aplica el egreso.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 sm:grid-cols-2">
          {scopeOption('hospital', BedDouble, 'Egreso hospitalario', 'Alta, traslado o fallecimiento. La ficha pasa a histórica y la cama queda libre en Vista Hospitalizados.')}
          {scopeOption('proa', ShieldPlus, 'Solo egreso de PROA', 'Termina el seguimiento PROA. El paciente sigue hospitalizado en su cama.')}
        </div>

        {scope === 'hospital' && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Fecha de egreso"><input type="date" className={input} value={draft.fecha} min={form?.fecha_ingreso || undefined} onChange={e => set({ fecha: e.target.value })} /></Field>
              <Field label="Causa de egreso">
                <select className={input} value={draft.motivo} onChange={e => set({ motivo: e.target.value })}>
                  <option value="">Seleccionar causa…</option>
                  {DISCHARGE_REASONS.map(reason => <option key={reason}>{reason}</option>)}
                </select>
              </Field>
            </div>
            {dateError && <p className="text-xs font-semibold text-red-700">{dateError}</p>}
            {isTransfer && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Servicio de destino">
                  <select className={input} value={draft.destinoServicio} onChange={e => set({ destinoServicio: e.target.value, destinoCama: '' })}>
                    <option value="">Seleccionar servicio…</option>
                    {SERVICE_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </Field>
                <Field label="Cama de destino">
                  <select className={input} value={draft.destinoCama} disabled={!draft.destinoServicio} onChange={e => set({ destinoCama: e.target.value })}>
                    <option value="">{draft.destinoServicio ? 'Seleccionar cama…' : 'Primero el servicio'}</option>
                    {destinationBeds.filter(bed => bed.code !== form?.cama).map(bed => <option key={bed.code} value={bed.code}>{bed.salaLabel} · Cama {bed.cell}</option>)}
                  </select>
                </Field>
              </div>
            )}

            <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
              <h3 className="mb-2 text-sm font-bold text-amber-950">Antibioterapia al egreso</h3>
              {antibiotics.length === 0 ? <p className="text-sm text-slate-600">Sin antibioterapia registrada.</p> : (
                <div className="space-y-2">
                  {antibiotics.map(({ item, index }) => {
                    const action = draft.actions[index] || 'suspender';
                    const days = dayCount(item.inicio, action === 'continuar' ? draft.fecha : draft.stops[index]);
                    return (
                      <div key={index} className="grid items-end gap-2 rounded-lg border border-amber-100 bg-white p-3 sm:grid-cols-[1fr_190px_150px]">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">{item.nombre}{days ? ` · ${days} ${days === 1 ? 'día' : 'días'}` : ''}</p>
                          <p className="text-xs text-slate-500">{[doseText(item), item.inicio && `desde ${item.inicio}`].filter(Boolean).join(' · ')}</p>
                        </div>
                        <Field label="Conducta">
                          <select className={input} value={action} onChange={e => setDraft(old => ({ ...old, actions: { ...old.actions, [index]: e.target.value }, stops: { ...old.stops, [index]: old.stops[index] || old.fecha } }))}>
                            <option value="suspender">Suspender al egreso</option>
                            <option value="continuar">Continuar al alta</option>
                            <option value="suspendido">Ya estaba suspendido</option>
                          </select>
                        </Field>
                        {action !== 'continuar' ? (
                          <Field label="Fecha de cese"><input type="date" className={input} min={item.inicio || undefined} value={draft.stops[index] || ''} onChange={e => setDraft(old => ({ ...old, stops: { ...old.stops, [index]: e.target.value } }))} /></Field>
                        ) : <span />}
                      </div>
                    );
                  })}
                  {continues && (
                    <Field label="Indicación antimicrobiana al alta">
                      <textarea className={`${input} h-auto min-h-[72px] py-2`} value={draft.indicacion} onChange={e => set({ indicacion: e.target.value })} placeholder="Duración restante, controles y otras indicaciones" />
                    </Field>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={confirm} disabled={!canConfirm || saving} className={scope === 'hospital' ? 'gap-2 bg-red-700 hover:bg-red-800' : 'gap-2 bg-teal-700 hover:bg-teal-800'}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {saving ? 'Egresando…' : scope === 'hospital' ? 'Guardar y egresar del hospital' : 'Guardar y egresar de PROA'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
