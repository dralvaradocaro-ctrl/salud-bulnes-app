import { useEffect, useId, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { conPuertaAcceso } from '@/components/PuertaAcceso';
import { leerMedicoDocumento, medicoCompleto } from '@/lib/medicoDocumento';
import { hoyChile } from '@/lib/recetaCatalogo';
import { formatRut, validateRut } from '@/lib/rut-ges';
import { INSTITUCIONES } from '@/lib/certificadoPdf';
import { usePacienteGeneral } from '@/lib/PacienteGeneral';
import { ACCIONES_RECHAZO, CONOCIMIENTO_RECHAZO, ALERTA_RECHAZO, TITULO_RECHAZO, MOTIVOS_INSULINA, PASOS_RECHAZO, AVISO_RECHAZO, MEMORIA_DAPA, textoConstancia, farmacosRechazo, validarRechazo, buildRechazoInsulinaPdf } from '@/lib/rechazoInsulina';
import { toast } from 'sonner';

const estilo = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2';
const panel = 'space-y-4 rounded-2xl border border-slate-200 bg-white p-5';
function Campo({ label, value, onChange, opciones, multiline, ...props }) {
  const Tag = opciones ? 'select' : multiline ? 'textarea' : 'input';
  return <label className="block text-sm font-medium text-slate-700">{label}{opciones ? <select {...props} value={value} onChange={e => onChange(e.target.value)} className={estilo}><option value="">Seleccionar</option>{opciones.map(v => <option key={v}>{v}</option>)}</select> : <Tag {...props} value={value} onChange={e => onChange(e.target.value)} className={estilo} />}</label>;
}
function Check({ checked, onChange, children }) {
  return <label className="flex items-start gap-3 text-sm leading-relaxed"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-blue-700" checked={checked} onChange={e => onChange(e.target.checked)} /><span>{children}</span></label>;
}
function Bloque({ titulo, resumen, completo, children }) {
  const [editar, setEditar] = useState(false);
  const [finalizado, setFinalizado] = useState(false);
  const id = useId();
  const cabecera = useRef(null);
  const reducirMovimiento = useReducedMotion();
  const transicion = { duration: reducirMovimiento ? 0 : 0.28, ease: [0.25, 0.1, 0.25, 1] };
  const abierto = editar || !completo || !finalizado;
  const cerrar = () => { setEditar(false); setFinalizado(true); };
  useEffect(() => {
    if (completo) {
      setEditar(false);
      setFinalizado(true);
      const seccion = cabecera.current?.closest('section');
      if (seccion?.contains(document.activeElement)) cabecera.current?.focus();
    }
  }, [completo]);
  return <section className="rounded-2xl border border-slate-200 bg-white p-5" onBlur={e => {
    if (completo && !e.currentTarget.contains(e.relatedTarget)) cerrar();
  }}>
    <h2><button ref={cabecera} type="button" aria-expanded={abierto} aria-controls={id} aria-label={`${abierto ? "Colapsar" : "Editar"} ${titulo}`} className="flex w-full items-center justify-between gap-3 text-left" onClick={() => abierto ? cerrar() : setEditar(true)}>
      <span className="font-semibold">{titulo}</span><ChevronDown aria-hidden="true" className={`h-5 w-5 shrink-0 text-slate-500 transition-transform duration-300 motion-reduce:transition-none ${abierto ? "rotate-180" : ""}`} />
    </button></h2>
    <motion.div initial={false} animate={{ height: abierto ? 0 : 'auto', opacity: abierto ? 0 : 1 }} transition={transicion} className="overflow-hidden" aria-hidden={abierto}>
      <p className="pt-4 text-sm text-slate-600">{resumen}</p>
    </motion.div>
    <motion.div id={id} initial={false} animate={{ height: abierto ? 'auto' : 0, opacity: abierto ? 1 : 0 }} transition={transicion} className="overflow-hidden" aria-hidden={!abierto} {...(!abierto ? { inert: '' } : {})}>
      <div className="space-y-4 pt-4">
        {children}
        <div className="flex justify-end"><Button type="button" variant="outline" size="sm" disabled={!completo} onClick={cerrar}>Listo</Button></div>
      </div>
    </motion.div>
  </section>;
}
function RechazoInsulina() {
  const general = usePacienteGeneral();
  const inicial = () => ({
    paciente: general?.paciente?.nombre || '', rut: general?.paciente?.rut || '', fecha: hoyChile(), fechaHba1c: '', hba1c: '',
    motivo: '', otroMotivo: '', medico: leerMedicoDocumento(), confirmado: false, ordenCargada: false,
    metformina: false, metforminaMg: '850', metforminaPauta: '', vilda: false, vildaPauta: '', dapa: false, dapaTipo: '', dapaPauta: '',
  });
  const [d, setD] = useState(inicial);
  const [version, setVersion] = useState(0);
  const [generando, setGenerando] = useState(false);
  const cambiar = key => value => setD(prev => ({ ...prev, [key]: value }));
  const errores = validarRechazo(d);
  const usuarioCompleto = Boolean(d.paciente.trim() && validateRut(d.rut) && d.fecha && d.fechaHba1c && d.fechaHba1c <= d.fecha && Number(d.hba1c) > 0 && Number(d.hba1c) <= 30 && d.motivo && d.confirmado);
  const farmacosCompletos = farmacosRechazo(d).length > 0
    && (!d.metformina || !!d.metforminaPauta.trim())
    && (!d.vilda || !!d.vildaPauta.trim())
    && (!d.dapa || (!!d.dapaPauta.trim() && !!d.dapaTipo && !(d.dapaTipo === 'inicio' && Number(d.hba1c) >= 10)));
  const descargar = async () => {
    setGenerando(true);
    try { (await buildRechazoInsulinaPdf(d)).save(`Rechazo_insulinoterapia_${d.rut}_${d.fecha}.pdf`); }
    catch (e) { toast.error(e.message); }
    finally { setGenerando(false); }
  };
  return <div className="min-h-screen bg-slate-50 pb-12 text-slate-900">
    <header className="border-b bg-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 p-4">
      <div><Link className="text-sm text-blue-700 hover:underline" to="/Templates">Documentos clínicos</Link><h1 className="text-xl font-bold">Rechazo de insulinoterapia</h1><p className="text-sm text-slate-500">Policlínico · PSCV Bulnes</p></div>
      <Button variant="outline" onClick={() => { if (window.confirm('¿Borrar los datos de este documento?')) { setD({ ...inicial(), paciente: '', rut: '' }); setVersion(v => v + 1); } }}>Nuevo documento</Button>
    </div></header>
    <main className="mx-auto grid max-w-7xl gap-6 p-4 py-6 lg:grid-cols-2">
      <div key={version} className="space-y-5">
        <Bloque titulo="Usuario y evaluación médica" completo={usuarioCompleto} resumen={`${d.paciente} · ${d.rut} · HbA1c ${d.hba1c} %`}><div className="grid gap-3 sm:grid-cols-2">
          <Campo label="Nombre del usuario *" value={d.paciente} onChange={cambiar('paciente')} />
          <Campo label="RUT *" value={d.rut} onChange={v => cambiar('rut')(formatRut(v))} />
          <Campo label="Fecha de atención *" type="date" value={d.fecha} onChange={cambiar('fecha')} />
          <Campo label="Fecha de HbA1c *" type="date" max={d.fecha} value={d.fechaHba1c} onChange={cambiar('fechaHba1c')} />
          <Campo label="HbA1c (%) *" type="number" step="0.1" min="0.1" max="30" value={d.hba1c} onChange={cambiar('hba1c')} />
        </div><Campo label="Motivo de indicación de insulina *" opciones={MOTIVOS_INSULINA} value={d.motivo} onChange={cambiar('motivo')} />
        <Campo label="Antecedentes adicionales (opcional)" multiline rows={2} value={d.otroMotivo} onChange={cambiar('otroMotivo')} />
        <Check checked={d.confirmado} onChange={cambiar('confirmado')}>Confirmo que se realizó la educación descrita, se explicaron beneficios, riesgos y alternativas, y el usuario manifestó rechazo actual a la insulina.</Check></Bloque>
        <Bloque titulo="Derivación y seguimiento" completo={d.ordenCargada} resumen={`Enfermería · QF · Farmacia · Control en 3 meses${d.ordenCargada ? " · Orden cargada" : ""}`}>
          <p className="text-sm text-slate-600">Los cuatro pasos y las casillas de los fármacos indicados se imprimen vacíos para completarlos a mano. Aquí solo se prepara la indicación médica.</p>
          <ol className="space-y-3 text-sm">{PASOS_RECHAZO.map((p, i) => <li key={p}><span aria-hidden="true">☐ </span><strong>{i + 1}. {ACCIONES_RECHAZO[i]}</strong><p className="ml-5">{p}</p></li>)}</ol>
          <Check checked={d.ordenCargada} onChange={cambiar('ordenCargada')}>Confirmo que la orden de laboratorio está cargada en sistema.</Check>
        </Bloque>
        <Bloque titulo="Alternativa indicada por el médico" completo={farmacosCompletos} resumen={farmacosRechazo(d).join(" ")}>
          <p className="text-sm text-slate-600">Selecciona los fármacos y escribe la pauta prescrita. Verifica función renal, contraindicaciones y ajustes individuales.</p>
          <Check checked={d.metformina} onChange={cambiar('metformina')}>Metformina</Check>
          {d.metformina && <div className="grid gap-3 sm:grid-cols-2"><Campo label="Concentración (mg)" opciones={['850', '1000']} value={d.metforminaMg} onChange={cambiar('metforminaMg')} /><Campo label="Dosis y frecuencia *" placeholder="Escribir pauta prescrita" value={d.metforminaPauta} onChange={cambiar('metforminaPauta')} /></div>}
          <Check checked={d.vilda} onChange={cambiar('vilda')}>Vildagliptina 50 mg</Check>
          {d.vilda && <Campo label="Dosis y frecuencia *" opciones={['50 mg cada 24 horas', '50 mg cada 12 horas']} value={d.vildaPauta} onChange={cambiar('vildaPauta')} />}
          <Check checked={d.dapa} onChange={cambiar('dapa')}>Dapagliflozina 10 mg</Check>
          {d.dapa && <div className="grid gap-3 sm:grid-cols-2"><Campo label="Tipo de indicación *" opciones={['inicio', 'continuidad']} value={d.dapaTipo} onChange={cambiar('dapaTipo')} /><Campo label="Dosis y frecuencia *" value={d.dapaPauta} onChange={cambiar('dapaPauta')} placeholder="Escribir pauta prescrita" /></div>}
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"><strong>Ayuda memoria</strong><p className="mt-1">{MEMORIA_DAPA}</p><p className="mt-2">Vildagliptina: según el flujo, con VFGe &lt;50 mL/min corresponde 50 mg/día. Metformina: ajustar con VFGe 30–44; el flujo no la incluye con VFGe &lt;30.</p></div>
        </Bloque>
        <Bloque titulo="Médico que suscribe" completo={medicoCompleto(d.medico)} resumen={`${d.medico.nombre} · ${d.medico.rut}`}>{[['nombre', 'Nombre'], ['rut', 'RUT'], ['titulo', 'Título']].map(([key, label]) => <Campo key={key} label={label + ' *'} value={d.medico[key]} onChange={v => cambiar('medico')({ ...d.medico, [key]: key === 'rut' ? formatRut(v) : v })} />)}<p className="text-sm text-slate-500">El PDF incluye espacio para firma y timbre manuales.</p></Bloque>
      </div>
      <aside className="min-w-0 space-y-4">
        <section aria-label="Vista previa del documento" className="space-y-5 break-words rounded-lg border bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3 border-b-2 border-teal-800 pb-4"><img alt="Logo Hospital de Bulnes" src={INSTITUCIONES.bulnes.logo} className="h-16 w-16 object-contain" /><div className="text-sm font-semibold">{INSTITUCIONES.bulnes.nombre}<p className="mt-1 text-xs text-slate-500">POLICLÍNICO · PSCV</p></div></div>
          <h2 className="text-center text-lg font-bold">{TITULO_RECHAZO}</h2><p className="text-sm leading-relaxed">{textoConstancia(d)}</p>
          <h3 className="font-semibold">Plan de derivación y seguimiento</h3>
          {PASOS_RECHAZO.map((p, i) => <div key={p} className="text-sm leading-relaxed"><p className="font-bold">☐ {i + 1}. {ACCIONES_RECHAZO[i]}</p><p className="ml-5">{p}</p>{i === 2 && <ul className="ml-6 mt-2 space-y-1">{farmacosRechazo(d).map(f => <li key={f} className="font-bold">☐ {f}</li>)}</ul>}{i === 3 && d.ordenCargada && <p className="mt-2 font-medium">Orden de laboratorio cargada en sistema.</p>}</div>)}
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm"><strong>Importante</strong><p className="mt-1">{AVISO_RECHAZO}</p></div>
          <p className="text-sm">{ALERTA_RECHAZO}</p>
          <div className="pt-6 text-center text-sm"><p className="font-semibold">{d.medico.nombre}</p><p>{d.medico.titulo} · RUT {d.medico.rut}</p><p className="mt-5 border-t pt-2">Firma y timbre del médico</p></div>
          <div className="space-y-3 border-t pt-5 text-sm"><h3 className="font-bold">TOMÉ CONOCIMIENTO · USUARIO</h3><p>{CONOCIMIENTO_RECHAZO}</p><div className="grid grid-cols-2 gap-4 pt-8"><p className="border-t border-slate-400 pt-2">Firma del usuario</p><p className="border-t border-slate-400 pt-2">Fecha</p></div><p>Nombre: {d.paciente || '________________'} · RUT: {d.rut || '________________'}</p></div>
        </section>
        <div className={panel}><Button disabled={!!errores.length || generando} onClick={descargar}>{generando ? 'Generando…' : 'Descargar PDF'}</Button>{errores.length > 0 && <ul className="list-disc space-y-1 pl-4 text-sm text-slate-600">{errores.map(e => <li key={e}>{e}</li>)}</ul>}</div>
      </aside>
    </main>
  </div>;
}
export default conPuertaAcceso(RechazoInsulina, { storageKey: 'acceso_medico', descripcion: 'Ingresa el código de acceso para generar el documento clínico.' });
