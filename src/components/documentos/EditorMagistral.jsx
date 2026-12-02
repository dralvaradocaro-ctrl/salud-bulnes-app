import { FileText } from 'lucide-react';
import { textoMedicamento } from '@/lib/recetaCatalogo';
import { VIAS_RECETA, DURACIONES_RECETA } from '@/lib/recetaCatalogo';

const estilo = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100';

function Campo({ label, value, onChange, multiline, opciones, id, ...props }) {
  const Tag = multiline ? 'textarea' : 'input';
  return <label className="block text-sm font-medium text-slate-700">
    {label}
    <Tag {...props} id={id} className={estilo} value={value || ''} onChange={e => onChange(e.target.value)} list={opciones ? `${id}-opciones` : undefined} />
    {opciones && <datalist id={`${id}-opciones`}>{opciones.map(opcion => <option key={opcion} value={opcion} />)}</datalist>}
  </label>;
}

export default function EditorMagistral({ item, onChange }) {
  const capsulas = /cápsulas?/i.test(item.presentacion);
  const editar = campo => valor => onChange({ [campo]: valor });
  const cantidadRapida = n => {
    const cantidad = `${n} cápsulas`;
    // Conservar cualquier vehículo personalizado escrito por el profesional.
    const vehiculoAutomatico = !item.vehiculo || /^En cápsulas c\.s\.p\. \d+ cápsulas?$/.test(item.vehiculo);
    onChange({ cantidad, ...(vehiculoAutomatico ? { vehiculo: `En cápsulas c.s.p. ${cantidad}` } : {}) });
  };
  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-2">
      <Campo label="Nombre de la preparación" value={item.nombre} onChange={editar('nombre')} />
      <Campo label="Presentación" value={item.presentacion} onChange={editar('presentacion')} placeholder="Ej.: crema, solución o cápsulas" />
    </div>
    <Campo
      label={capsulas ? 'Composición por cápsula *' : 'Composición y concentraciones *'}
      multiline rows={4} value={item.formula} onChange={editar('formula')}
      placeholder={'Escribe un componente por línea, con su concentración'}
    />
    <div className="grid gap-3 sm:grid-cols-2">
      <Campo label="Vehículo / base y c.s.p. *" value={item.vehiculo} onChange={editar('vehiculo')} placeholder={capsulas ? 'En cápsulas c.s.p. 30 cápsulas' : 'Ej.: crema base c.s.p. 100 g'} />
      <div>
        <Campo label="Cantidad final a preparar *" value={item.cantidad} onChange={editar('cantidad')} placeholder={capsulas ? 'Ej.: 30 cápsulas' : 'Ej.: 100 g o 60 mL'} />
        {capsulas && <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Cantidad de cápsulas a preparar">
          {['30', '40', '60', '90'].map(n => <button key={n} type="button" aria-pressed={item.cantidad === `${n} cápsulas`} onClick={() => cantidadRapida(n)} className={`rounded-full border px-2.5 py-1 text-xs ${item.cantidad === `${n} cápsulas` ? 'border-violet-600 bg-violet-600 text-white' : 'border-slate-200 text-slate-600 hover:border-violet-400'}`}>{n} cápsulas</button>)}
        </div>}
      </div>
    </div>
    <fieldset className="rounded-lg border border-slate-200 p-3">
      <legend className="px-1 text-sm font-semibold text-slate-700">Indicaciones para el paciente</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo label="Dosis / aplicación *" value={item.dosis} onChange={editar('dosis')} placeholder={capsulas ? 'Ej.: 1 cápsula' : 'Escribe la dosis o cantidad a aplicar'} />
        <Campo id={`magistral-via-${item.id}`} label="Vía *" value={item.via} onChange={editar('via')} opciones={VIAS_RECETA} />
        <Campo id={`magistral-frecuencia-${item.id}`} label="Frecuencia *" value={item.frecuencia} onChange={editar('frecuencia')} opciones={['Una vez al día', 'Cada 12 horas', 'Cada 8 horas', 'Cada 48 horas']} placeholder="Selecciona o escribe una pauta" />
        <Campo id={`magistral-duracion-${item.id}`} label="Duración *" value={item.duracion} onChange={editar('duracion')} opciones={DURACIONES_RECETA} placeholder="Selecciona o escribe la duración" />
      </div>
      <div className="mt-3"><Campo label="Instrucciones adicionales / autorización de repetición" multiline rows={2} value={item.indicaciones} onChange={editar('indicaciones')} /></div>
    </fieldset>
    <details className="rounded-lg border border-dashed border-slate-300 px-3 py-2.5">
      <summary className="cursor-pointer text-sm font-medium text-slate-600"><FileText className="mr-1.5 inline h-4 w-4" />Ver texto de la preparación</summary>
      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{textoMedicamento(item)}</p>
    </details>
  </div>;
}
