import { useEffect, useId, useState } from 'react';
import { flushSync } from 'react-dom';
import { getMultiPrefill } from '@/lib/multiTemplatePrefill';
import { useAplicarPerfilPacienteGeneral } from '@/lib/PacienteGeneral';
import { calculateMdrd, requestTimestamp } from '@/lib/restrictedAntimicrobialForm';
import { SERVICIOS, camasDelServicio } from '@/lib/hospitalSuggestions';
import './solicitudActualizada.css';

const drugs = ['Ampicilina/Sulbactam', 'Ertapenem', 'Meropenem', 'Imipenem', 'Piperacilina/Tazobactam', 'Vancomicina EV', 'Vancomicina V.O.', 'Fosfomicina', 'Ceftazidima', '', '', ''];
const empty = () => ({ ...requestTimestamp(), filas: drugs.map(nombre => ({ nombre, dosis: '', dias: '' })), cultivos: [], origen: '', justificacion: '', requiere: '', sexo: '' });

function Field({ label, value, onChange, type = 'text', className = '', options }) {
  const listId = useId();
  return <label className={`ant-field ${className}`}><b>{label}</b><input aria-label={label} type={type} list={options ? listId : undefined} value={value ?? ''} onChange={e => onChange(e.target.value)} />{options && <datalist id={listId}>{options.map(option => <option key={option} value={option} />)}</datalist>}<span className="ant-print-value">{type === 'date' ? (value || '').split('-').reverse().join('/') : value}</span></label>;
}
function Choices({ title, options, value, onChange, multiple = false }) {
  return <div className="ant-choices"><b>{title}</b>{options.map(option => {
    const checked = multiple ? value.includes(option) : value === option;
    return <label key={option}>{option}<input type="checkbox" checked={checked} onChange={() => onChange(multiple ? (checked ? value.filter(v => v !== option) : [...value, option]) : (checked ? '' : option))} /><span className="ant-print-check">{checked ? '☒' : '☐'}</span></label>;
  })}</div>;
}
export default function SolicitudActualizada() {
  const [f, setF] = useState(empty);
  const [generated, setGenerated] = useState(false);
  const u = (key, value) => setF(prev => ({ ...prev, [key]: value }));
  const apply = p => setF(prev => ({ ...prev, paciente: p.patient_name || '', rut: p.patient_rut || '', edad: p.patient_edad || '', sexo: p.patient_sexo === 'Femenino' ? 'F' : p.patient_sexo === 'Masculino' ? 'M' : '', diagnostico: [p.diagnostico_principal || p.diagnostico, p.diagnostico_desglose].filter(Boolean).join(' · ') }));
  useEffect(() => { const p = getMultiPrefill(); if (p) apply(p); }, []);
  useAplicarPerfilPacienteGeneral(apply);
  const vfg = calculateMdrd(f.creatinina, f.edad, f.sexo);
  const field = (key, label, type = 'text') => <Field label={label} value={f[key]} type={type} onChange={v => u(key, v)} />;
  const generate = () => { setF(prev => ({ ...prev, ...requestTimestamp() })); setGenerated(true); };
  const print = () => { if (!generated) flushSync(generate); window.print(); };
  const cell = (index, key, label) => <Field label={label} className="ant-cell" value={f.filas[index][key]} onChange={value => setF(prev => ({ ...prev, filas: prev.filas.map((row, i) => i === index ? { ...row, [key]: value } : row) }))} />;
  return <div className="ant-wrapper">
    <div className="no-print ant-toolbar">
      <div className="ant-toolbar-header">
        <div><h2>Preparar solicitud</h2><p>Complete los campos directamente en la hoja.</p></div>
        <button className="ant-reset" onClick={() => { setF(empty()); setGenerated(false); }}>Nuevo formulario</button>
      </div>
      <div className="ant-actions">
        <button className="ant-primary" onClick={generate}>Generar documento</button>
        <button onClick={print}>Imprimir / Guardar PDF</button>
        <span>Al generar se actualizan la fecha y hora de Chile. Puede editarlas después.</span>
      </div>
      <div className="ant-renal-panel">
      <div className="ant-renal-controls">
      <Choices title="Sexo para cálculo renal:" options={['Femenino', 'Masculino']} value={f.sexo === 'F' ? 'Femenino' : f.sexo === 'M' ? 'Masculino' : ''} onChange={v => u('sexo', v === 'Femenino' ? 'F' : v === 'Masculino' ? 'M' : '')} />
      <div className={`ant-vfg-status ${vfg === null ? 'is-pending' : ''}`} role="status"><strong>{vfg === null ? 'VFG pendiente' : `VFG: ${vfg} mL/min/1,73 m²`}</strong><span>{vfg === null ? 'Complete edad, sexo y creatinina para calcular.' : 'Calculada automáticamente · MDRD-4'}</span></div>
      </div>
      <details className="ant-renal-details"><summary>Fórmula y condiciones de uso</summary><p>VFG MDRD-4 (175), sin coeficiente racial, en mL/min/1,73 m². Requiere edad ≥18 años, sexo y creatinina positiva. No aplicable en lesión renal aguda o embarazo. <a href="https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/glomerular-filtration-rate-equations/adults/previous" target="_blank" rel="noreferrer">Referencia NIDDK</a></p></details>
      </div>
    </div>
    <article className="ant-sheet">
      <img className="ant-logo" src="/logo-hospital.png" alt="Hospital de Bulnes" />
      <h1>SOLICITUD DE USO DE ANTIMICROBIANOS RESTRINGIDOS</h1>
      <div className="ant-row">{field('fecha', 'Fecha Solicitud:', 'date')}{field('hora', 'Hora Solicitud:', 'time')}</div>
      <div className="ant-row">
        <Field label="Servicio Clínico Solicitante:" value={f.servicio} onChange={v => u('servicio', v)} options={SERVICIOS} />
        <Field label="N° de Cama:" value={f.cama} onChange={v => u('cama', v)} options={camasDelServicio(f.servicio)} />
      </div>
      <div className="ant-row">{field('paciente', 'Nombre del Paciente:')}{field('rut', 'RUT:')}{field('edad', 'Edad:')}</div>
      {field('diagnostico', 'Diagnóstico:')}
      <Choices title="• Origen Cuadro Infeccioso:" options={['A) Extrahospitalario', 'B) Intrahospitalario', 'C) No determinado']} value={f.origen} onChange={v => u('origen', v)} />
      <Choices title="• Justificación de Uso:" options={['A) Terapia Empírica', 'B) Terapia Específica']} value={f.justificacion} onChange={v => u('justificacion', v)} />
      <label className="ant-clinical"><b>• Cuadro Clínico (días de evolución, sintomatología):</b><textarea aria-label="Cuadro clínico" value={f.cuadro || ''} onChange={e => u('cuadro', e.target.value)} /><span className="ant-print-value">{f.cuadro}</span></label>
      <table className="ant-renal"><thead><tr><th colSpan="4">Función Renal</th></tr></thead><tbody><tr>
        <td>{field('creatinina', 'Creatinina (mg/dL)')}</td><td><b>V.F.G. MDRD-4</b><div>{vfg ?? '—'} <small>mL/min/1,73 m²</small></div></td><td>{field('peso', 'Peso (kg)')}</td><td>{field('talla', 'Talla (cm)')}</td>
      </tr></tbody></table>
      <Choices title="• Cultivos realizados:" options={['Urocultivo', 'Hemocultivo', 'Cultivo Secreción', 'Expectoración', 'Pendiente', 'Sin Cultivo']} value={f.cultivos} onChange={v => u('cultivos', v)} multiple />
      {field('otroCultivo', 'Otro cultivo')}
      <Choices title="• Requiere:" options={['Inicio Tratamiento', 'Continuación Tratamiento', 'Cambio de Tratamiento']} value={f.requiere} onChange={v => u('requiere', v)} />
      {field('previo', '• Esquema Antibacteriano Previo:')}
      <table className="ant-drugs"><colgroup>{[26, 13, 11, 26, 13, 11].map((w, i) => <col key={i} style={{ width: `${w}%` }} />)}</colgroup><thead><tr>{['Fármaco', 'Dosis', 'N° de Días', 'Fármaco', 'Dosis', 'N° de Días'].map((label, i) => <th key={i}>{label}</th>)}</tr></thead><tbody>
        {Array.from({ length: 6 }, (_, i) => <tr key={i}>{[i, i + 6].map(index => ['nombre', 'dosis', 'dias'].map(key => <td key={`${index}-${key}`}>{cell(index, key, `${key} ${index + 1}`)}</td>))}</tr>)}
      </tbody></table>
      {field('otroAntimicrobiano', '• Otro antimicrobiano (Solicitud Ocasional):')}
      <div className="ant-signatures"><div>{field('medico', 'Médico Solicitante')}<b>Nombre y Firma</b></div><div>{field('medicoProa', 'V.B. Médico PROA')}<b>Nombre y Firma</b></div></div>
      <footer>Unidad de Farmacia · Programa de Optimización de Uso de Antimicrobianos (PROA)<br />Hospital Comunitario de Salud Familiar Bulnes</footer>
    </article>
  </div>;
}
