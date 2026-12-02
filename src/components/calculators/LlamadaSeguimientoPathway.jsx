import { useCallback, useState } from 'react';
import { ArrowDown, Calculator, CheckCircle2, ClipboardList, Copy, Home, Phone, RotateCcw, ShieldAlert, Stethoscope, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import BarthelAbreviadoCalculator from './BarthelAbreviadoCalculator';
import { PAUTA_ACV_ITEMS } from './PautaTelefonicaACVCalculator';

// Camino guiado de la llamada post alta, calcado de los flujogramas operativos
// (Anexos 4 y 5 del protocolo local ACV/IAM, HCSF Bulnes, nov 2026). Cada
// respuesta ilumina la rama que corresponde y atenúa las demás.

const TONOS = {
  teal: { head: 'bg-teal-800', ring: 'border-teal-700' },
  amber: { head: 'bg-amber-600', ring: 'border-amber-500' },
  red: { head: 'bg-red-700', ring: 'border-red-600' },
  green: { head: 'bg-emerald-700', ring: 'border-emerald-600' },
};

function Paso({ icon: Icono, titulo, plazo, activo = true, tono = 'teal', children }) {
  const t = TONOS[tono];
  return (
    <section className={`overflow-hidden rounded-xl border bg-white transition-opacity duration-200 ${activo ? `${t.ring} shadow-sm` : 'border-slate-200 opacity-45'}`}>
      <header className={`flex items-center gap-2 px-4 py-2 text-white ${activo ? t.head : 'bg-slate-400'}`}>
        {Icono && <Icono className="h-4 w-4 shrink-0" />}
        <h4 className="flex-1 text-sm font-semibold">{titulo}</h4>
        {plazo && <span className="shrink-0 rounded bg-white px-2 py-0.5 text-[11px] font-bold text-slate-800">{plazo}</span>}
      </header>
      {children && <div className="space-y-3 px-4 py-3 text-sm text-slate-700">{children}</div>}
    </section>
  );
}

function Flecha({ texto }) {
  return (
    <div className="flex flex-col items-center py-1 text-slate-400" aria-hidden="true">
      <ArrowDown className="h-4 w-4" />
      {texto && <span className="text-[11px] italic text-slate-500">{texto}</span>}
    </div>
  );
}

function Rama({ titulo, criterio, accion, activa, tono }) {
  const t = TONOS[tono];
  return (
    <div className={`rounded-xl border-2 p-3 text-center transition-all duration-200 ${activa ? `${t.ring} bg-white shadow-md` : 'border-slate-200 bg-slate-50 opacity-45'}`}>
      <p className={`text-xs font-bold uppercase tracking-wide ${activa ? 'text-slate-900' : 'text-slate-500'}`}>{titulo}</p>
      <p className="mt-1 text-xs text-slate-600">{criterio}</p>
      <p className={`mt-2 rounded-md px-2 py-1 text-xs font-semibold ${activa ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-600'}`}>{accion}</p>
    </div>
  );
}

function Opciones({ valor, opciones, onChange, etiqueta }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={etiqueta}>
      {opciones.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={valor === v} onClick={() => onChange(valor === v ? null : v)}
          className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${valor === v ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-teal-500'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Contacto({ contesta, setContesta, intentos, setIntentos }) {
  return (
    <>
      <p className="font-medium text-slate-900">¿El usuario o su cuidador contesta?</p>
      <Opciones etiqueta="Resultado del llamado" valor={contesta} onChange={setContesta} opciones={[['si', 'Contesta'], ['no', 'No contesta']]} />
      {contesta === 'no' && (
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Intento registrado</p>
          <Opciones etiqueta="Número de intento" valor={intentos} onChange={v => setIntentos(v || 1)} opciones={[[1, '1.º'], [2, '2.º'], [3, '3.º']]} />
          {intentos < 3
            ? <p className="text-sm">Registrar el intento en la planilla y volver a llamar.</p>
            : <p className="flex gap-2 font-semibold text-red-800"><ShieldAlert className="h-4 w-4 shrink-0" />3 intentos fallidos: referir a equipo PSCV para rescate del usuario.</p>}
        </div>
      )}
    </>
  );
}

function Resumen({ texto }) {
  if (!texto) return null;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); toast.success('Resumen copiado'); }
    catch { toast.error('No se pudo copiar; selecciona el texto manualmente.'); }
  };
  return (
    <div className="mt-3 rounded-xl border border-slate-300 bg-white p-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Resumen para RAYEN / planilla</p>
        <button type="button" onClick={copiar} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-700"><Copy className="h-3.5 w-3.5" />Copiar</button>
      </div>
      <p className="select-all whitespace-pre-line text-sm leading-relaxed text-slate-700">{texto}</p>
    </div>
  );
}

const barthelAItem7 = b => (b === 20 ? 3 : b >= 12 ? 2 : 1);

function Reiniciar({ onClick }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 text-xs text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline">
      <RotateCcw className="h-3.5 w-3.5" />Reiniciar llamada
    </button>
  );
}

export function LlamadaACVPathway() {
  const [contesta, setContesta] = useState(null);
  const [intentos, setIntentos] = useState(1);
  const [scores, setScores] = useState({});
  const [barthel, setBarthel] = useState(null);
  const [barthelTemp, setBarthelTemp] = useState(null);
  const [barthelAbierto, setBarthelAbierto] = useState(false);
  const [caidas, setCaidas] = useState(false);
  const [dependenciaPrevia, setDependenciaPrevia] = useState(false);
  const [escenario, setEscenario] = useState(null);
  const onBarthel = useCallback(v => setBarthelTemp(v), []);

  const reiniciar = () => {
    setContesta(null); setIntentos(1); setScores({}); setBarthel(null); setBarthelTemp(null);
    setCaidas(false); setDependenciaPrevia(false); setEscenario(null);
  };
  const usarBarthel = () => {
    setBarthel(barthelTemp);
    setScores(s => ({ ...s, avd: barthelAItem7(barthelTemp) }));
    setBarthelAbierto(false);
  };

  const respondidos = PAUTA_ACV_ITEMS.filter(i => scores[i.id] !== undefined).length;
  const completa = contesta === 'si' && respondidos === PAUTA_ACV_ITEMS.length;
  const total = PAUTA_ACV_ITEMS.reduce((sum, i) => sum + (scores[i.id] || 0), 0);
  const padds = dependenciaPrevia || (barthel !== null && barthel < 9);
  const rama = !completa ? null
    : total < 7 ? 'prioritaria'
      : total <= 13 || scores.domicilio < 2 || scores.avd < 2 || caidas || padds ? 'visita'
        : 'ambulatorio';
  const conVisita = rama === 'visita' || rama === 'prioritaria';
  const brechas = completa ? [
    scores.receta === 1 && 'Sin receta vigente → médico asesor PSCV o médico de policlínico (extensión transitoria).',
    scores.especialidad <= 2 && 'Sin hora con Neurología → registrar en ficha e informar a oficina GES.',
    scores.adherencia === 1 && 'Mala adherencia → químico farmacéutico, vía encargado de sector.',
    scores.rehabilitacion <= 2 && 'Sin rehabilitación agendada → encargado de rehabilitación ACV.',
    caidas && 'Caídas desde el egreso → visita domiciliaria.',
    padds && 'Dependencia severa (Barthel < 9 o previa) → enfermera de postrados (PADDS).',
  ].filter(Boolean) : [];
  const continua = rama === 'ambulatorio' || (conVisita && escenario);
  const RAMAS = { ambulatorio: 'seguimiento ambulatorio sin visita', visita: 'requiere visita domiciliaria (≤ 10 días hábiles)', prioritaria: 'situación prioritaria: visita + aviso a médico y referente' };
  const ESCENARIOS = { asiste: 'puede asistir a control ECICEP', padds: 'dependencia severa, derivado a PADDS', vdi: 'no asiste ni cumple PADDS, VDI precoz' };
  const resumen = contesta === 'no'
    ? `Llamada seguimiento ACV: no contesta (intento ${intentos}/3).${intentos >= 3 ? ' Se refiere a equipo PSCV para rescate.' : ''}`
    : completa ? [
      `Llamada seguimiento ACV: contesta. Pauta telefónica ${total}/21 (${PAUTA_ACV_ITEMS.map((i, n) => `ítem ${n + 1}: ${scores[i.id]}`).join(', ')}).`,
      barthel !== null ? `Barthel abreviado ${barthel}/20.` : null,
      caidas ? 'Caídas desde el egreso.' : null,
      dependenciaPrevia ? 'Dependencia severa previa.' : null,
      `Conducta: ${RAMAS[rama]}.`,
      brechas.length ? `Brechas: ${brechas.join(' ')}` : null,
      escenario ? `Post visita: ${ESCENARIOS[escenario]}.` : null,
    ].filter(Boolean).join('\n') : '';

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">Llamada de seguimiento ACV</h3>
          <p className="text-xs text-slate-500">Responde cada paso; el camino se ilumina según el algoritmo del protocolo.</p>
        </div>
        <Reiniciar onClick={reiniciar} />
      </div>

      <Paso icon={Phone} titulo="Primer contacto telefónico" plazo="≤ 5 días hábiles">
        <Contacto contesta={contesta} setContesta={setContesta} intentos={intentos} setIntentos={setIntentos} />
      </Paso>
      <Flecha />

      <Paso icon={ClipboardList} titulo={`Pauta telefónica · ${contesta === 'si' ? `${respondidos}/7 ítems · ${total}/21 pts` : '7 ítems, 21 puntos'}`} activo={contesta === 'si'}>
        {contesta === 'si' ? <>
          <div className="divide-y divide-slate-100">
            {PAUTA_ACV_ITEMS.map(item => (
              <div key={item.id} className="py-2.5 first:pt-0">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                  {item.id === 'avd' && (
                    <button type="button" onClick={() => setBarthelAbierto(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100">
                      <Calculator className="h-3.5 w-3.5" />{barthel !== null ? `Barthel ${barthel}/20 · editar` : 'Calcular Barthel'}
                    </button>
                  )}
                </div>
                <div className="grid gap-1.5 sm:grid-cols-3">
                  {item.options.map(o => {
                    const sel = scores[item.id] === o.value;
                    return (
                      <button key={o.value} type="button" aria-pressed={sel} title={o.detail}
                        onClick={() => { setScores(s => ({ ...s, [item.id]: o.value })); if (item.id === 'avd') setBarthel(null); }}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${sel ? 'border-teal-600 bg-teal-50 font-semibold text-slate-900' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}>
                        <span>{o.label}</span><span className="shrink-0 font-bold text-slate-400">{o.value}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3">
            {[[caidas, setCaidas, 'Caídas desde el egreso'], [dependenciaPrevia, setDependenciaPrevia, 'Dependencia severa previa']].map(([v, set, label]) => (
              <label key={label} className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-teal-700" checked={v} onChange={e => set(e.target.checked)} />{label}</label>
            ))}
          </div>
        </> : <p className="text-xs">Se aplica cuando el usuario o su cuidador contesta.</p>}
      </Paso>
      <Flecha />

      <div className="grid gap-2 sm:grid-cols-3">
        <Rama tono="green" activa={rama === 'ambulatorio'} titulo="Seguimiento ambulatorio" criterio="14–21 pts e ítems 6 y 7 ≥ 2" accion="Sin VD · gestionar pendientes" />
        <Rama tono="amber" activa={rama === 'visita'} titulo="Requiere visita domiciliaria" criterio="7–13 pts, ítem 6 o 7 < 2, caídas o PADDS" accion="VD ≤ 10 días hábiles" />
        <Rama tono="red" activa={rama === 'prioritaria'} titulo="Situación prioritaria" criterio="< 7 puntos" accion="VD + aviso a médico y referente" />
      </div>

      {brechas.length > 0 && (
        <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-amber-900">Brechas pesquisadas → derivar</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-amber-950">{brechas.map(b => <li key={b}>{b}</li>)}</ul>
        </div>
      )}

      {rama === 'ambulatorio' ? <Flecha texto="Sin VD → directo a control ECICEP" /> : <Flecha />}

      <Paso icon={Home} titulo="Primera visita domiciliaria (si corresponde)" plazo="≤ 10 días hábiles" activo={conVisita} tono="amber">
        {conVisita ? <>
          <p className="text-xs">Clínica · funcionalidad · fármacos · rehabilitación · ¿puede asistir? · criterios PADDS. Registro RAYEN: «Visita domiciliaria de procedimiento persona con dependencia leve o moderada».</p>
          <p className="font-medium text-slate-900">Escenario después de la visita</p>
          <Opciones etiqueta="Escenario posterior a la visita" valor={escenario} onChange={setEscenario} opciones={[['asiste', 'Puede asistir'], ['padds', 'Dependencia severa'], ['vdi', 'No asiste ni cumple PADDS']]} />
        </> : <p className="text-xs">{rama === 'ambulatorio' ? 'No requiere visita: basta el contacto telefónico.' : 'Se define con el resultado de la pauta.'}</p>}
      </Paso>
      <Flecha />

      <div className="grid gap-2 sm:grid-cols-3">
        <Rama tono="teal" activa={rama === 'ambulatorio' || escenario === 'asiste'} titulo="Puede asistir presencialmente" criterio="Incluye seguimiento ambulatorio" accion="ECICEP gestiona lab + ECG y agenda" />
        <Rama tono="teal" activa={escenario === 'padds'} titulo="Dependencia severa / postrados" criterio="Barthel ≤ 35 (hospital) o < 9 abreviado" accion="Derivar a referente PADDS" />
        <Rama tono="teal" activa={escenario === 'vdi'} titulo="No asiste ni cumple PADDS" criterio="No llega a control antes de 30 días" accion="VDI precoz (ideal con médico)" />
      </div>
      <Flecha />

      <Paso icon={Stethoscope} titulo="Control con Neurología" plazo="GES ≤ 10 días" activo={!!continua}>
        <p className="text-xs">Ajuste terapéutico · estudio etiológico · nueva receta ≥ 30 días. Si no puede ir al HHM: avisar para control en Bulnes o telemático.</p>
      </Paso>
      <Flecha />
      <Paso icon={UserPlus} titulo="Ingreso / reingreso ECICEP" plazo="≤ 30 días del alta" activo={!!continua}>
        <p className="text-xs">Control médico APS o VDI · la hora se da solo con laboratorio + ECG tomados · inasistente → médico asesor y referente ECICEP reagendan con SOME.</p>
      </Paso>
      <Flecha />
      <Paso icon={CheckCircle2} titulo="Cierre del flujo" activo={!!continua} tono="green">
        <p className="text-xs">Receta vigente · Neurología · estudio etiológico · ECICEP realizado, o VDI / PADDS.</p>
      </Paso>

      <Resumen texto={resumen} />
      <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-center text-xs font-medium text-slate-600">
        Registrar el contacto en la planilla consolidada y en RAYEN («Rescate inasistentes»). La visita domiciliaria no es obligatoria.
      </p>

      <Dialog open={barthelAbierto} onOpenChange={setBarthelAbierto}>
        <DialogContent overlayClassName="z-[80]" className="z-[80] max-h-[90vh] max-w-2xl overflow-y-auto p-0">
          <DialogHeader className="px-5 pt-5">
            <DialogTitle>Barthel abreviado</DialogTitle>
            <DialogDescription>Registra lo que el usuario hace actualmente. El resultado llena el ítem 7 de la pauta.</DialogDescription>
          </DialogHeader>
          <div className="px-3"><BarthelAbreviadoCalculator onScoreChange={onBarthel} /></div>
          <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t bg-white px-5 py-3">
            <button type="button" onClick={() => setBarthelAbierto(false)} className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">Cancelar</button>
            <button type="button" disabled={barthelTemp === null} onClick={usarBarthel} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40">
              {barthelTemp === null ? 'Completa los 10 ítems' : `Usar Barthel ${barthelTemp}/20 → ítem 7 = ${barthelAItem7(barthelTemp)} pts`}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function LlamadaIAMPathway() {
  const [contesta, setContesta] = useState(null);
  const [intentos, setIntentos] = useState(1);
  const [hora, setHora] = useState(null);
  const [receta, setReceta] = useState(null);
  const [cupo, setCupo] = useState(null);
  const reiniciar = () => { setContesta(null); setIntentos(1); setHora(null); setReceta(null); setCupo(null); };
  const ok = contesta === 'si';
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">Llamada de seguimiento IAM</h3>
          <p className="text-xs text-slate-500">Responde cada paso; el camino sigue el flujograma operativo IAM.</p>
        </div>
        <Reiniciar onClick={reiniciar} />
      </div>

      <Paso icon={Phone} titulo="Primer contacto telefónico" plazo="≤ 7 días">
        <p className="text-xs">Estado general · evolución desde el alta.</p>
        <Contacto contesta={contesta} setContesta={setContesta} intentos={intentos} setIntentos={setIntentos} />
        {ok && <div className="space-y-3 border-t border-slate-100 pt-3">
          <div><p className="mb-1.5 font-medium text-slate-900">¿Tiene hora con Cardiología?</p><Opciones etiqueta="Hora con Cardiología" valor={hora} onChange={setHora} opciones={[['si', 'Sí'], ['no', 'No']]} /></div>
          {hora === 'no' && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Registrar en ficha e informar a oficina GES.</p>}
          <div><p className="mb-1.5 font-medium text-slate-900">¿Receta vigente?</p><Opciones etiqueta="Receta vigente" valor={receta} onChange={setReceta} opciones={[['si', 'Sí'], ['no', 'No']]} /></div>
          {receta === 'no' && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Avisar a médico asesor PSCV o médico de policlínico para extensión transitoria.</p>}
        </div>}
      </Paso>
      <Flecha />
      <Paso icon={ClipboardList} titulo="Preparación control ECICEP" plazo="En el mismo contacto" activo={ok}>
        <p className="text-xs">Agendar laboratorio + ECG · educar sobre la asistencia · agendar ingreso / reingreso ECICEP.</p>
        {ok && <div><p className="mb-1.5 font-medium text-slate-900">¿Hay cupo ECICEP dentro de plazo?</p><Opciones etiqueta="Cupo ECICEP" valor={cupo} onChange={setCupo} opciones={[['si', 'Sí'], ['no', 'No']]} /></div>}
        {cupo === 'no' && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Agendar control cardiovascular; no excluye el ingreso a ECICEP.</p>}
      </Paso>
      <Flecha />
      <Paso icon={Stethoscope} titulo="Control con Cardiología" plazo="GES ≤ 30 días" activo={ok}>
        <p className="text-xs">Telemático o presencial · ajuste terapéutico · estudios → contrarreferencia a APS.</p>
      </Paso>
      <Flecha />
      <Paso icon={UserPlus} titulo="Ingreso / reingreso ECICEP" plazo="≤ 72 h post Cardiología" activo={ok}>
        <p className="text-xs">Máximo 30 días desde el alta · hora solo con laboratorio + ECG tomados · inasistente → médico asesor y referente ECICEP reagendan con SOME.</p>
      </Paso>
      <Flecha />
      <Paso icon={CheckCircle2} titulo="Cierre del flujo" activo={ok} tono="green">
        <p className="text-xs">Receta vigente · control Cardiología · ingreso / reingreso ECICEP realizado.</p>
      </Paso>
      <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-center text-xs font-medium text-slate-600">
        Registrar en la planilla consolidada IAM y en RAYEN («Rescate inasistencias»). No se completan formularios.
      </p>
    </div>
  );
}
