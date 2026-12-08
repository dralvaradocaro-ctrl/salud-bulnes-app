import { HODOM_AGREGAR_REGISTRO } from '@/lib/featureFlags';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, Download, Eye, FileSignature, Printer, RotateCcw, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getMultiPrefill } from '@/lib/multiTemplatePrefill';
import { useAplicarPerfilPacienteGeneral } from '@/lib/PacienteGeneral';
import { pdfSafe, sanitizeJsPdf } from '@/lib/pdfText';
import { archiveProaRecord, fetchProaRecords, getLatestProaForm, isHistoricalProaRecord, saveProaRecord } from '@/lib/proaRegistry';

const today = () => new Date().toISOString().slice(0, 10);
const EMPTY = {
  nombre: '', rut: '', edad: '', telefono: '', domicilio: '', cuidador: '', telefonoCuidador: '',
  antecedentes: '', diagnosticos: '', anamnesis: '', motivo: '', planes: '', indicaciones: '',
  fechaDerivacion: today(), medicoDerivador: '',
  fechaConsentimiento: today(), representante: '', calidad: '',
  diagnosticoConsentimiento: '', acepta: '', autorizaInvestigacion: '',
};

const input = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
const textarea = `${input} resize-y`;

function formatDate(value) {
  if (!value) return '__ / __ / _____';
  const [y, m, d] = value.split('-');
  return `${d} / ${m} / ${y}`;
}

function formatRut(value) {
  const clean = String(value || '').replace(/[^0-9kK]/g, '').toUpperCase();
  if (!clean) return '';
  if (clean.length === 1) return clean;
  const body = clean.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${body}-${clean.slice(-1)}`;
}

function Field({ label, children, wide = false }) {
  return <label className={wide ? 'block sm:col-span-2' : 'block'}><span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>{children}</label>;
}

function Rule({ value = '', className = '' }) {
  return <span className={`hodom-inline-rule ${className}`}>{value || '\u00a0'}</span>;
}

function RuledText({ value }) {
  const text = String(value || '').replace(/\r\n?/g, '\n').trim();
  return <div className={`hodom-ruled-text${text ? '' : ' is-empty'}`}>
    <div className="hodom-rule-content" lang="es">{text || '—'}</div>
  </div>;
}

function Logo() {
  return <img src="/logo-hospital.png" alt="Hospital Comunitario de Salud Familiar de Bulnes" className="hodom-logo" />;
}

function DerivacionDocument({ f }) {
  return <div className="hodom-doc derivacion-doc">
    <section className="hodom-sheet letter-sheet derivacion-sheet">
      <Logo />
      <h1>DERIVACIÓN<br />HODOM – HCSF BULNES</h1>
      <div className="patient-lines">
        <p>NOMBRE: <Rule value={f.nombre} className="grow" /></p>
        <p className="three"><span>RUT: <Rule value={f.rut} /></span><span>EDAD: <Rule value={f.edad} /></span><span>TELÉFONO: <Rule value={f.telefono} /></span></p>
        <p>DOMICILIO: <Rule value={f.domicilio} className="grow" /></p>
        <p>CUIDADOR PRINCIPAL: <Rule value={f.cuidador} className="grow" /></p>
        <p>TELÉFONO CUIDADOR PRINCIPAL: <Rule value={f.telefonoCuidador} className="grow" /></p>
      </div>
      <h2>ANTECEDENTES MÓRBIDOS RELEVANTES</h2><RuledText value={f.antecedentes} lines={6} />
      <h2>DIAGNÓSTICOS ACTUALES</h2><RuledText value={f.diagnosticos} lines={6} />
      <h2>ANAMNESIS Y EVOLUCIÓN CLÍNICA HOSPITALARIA</h2><RuledText value={f.anamnesis} lines={10} />
      <div className="hodom-continuation">
        <h2>MOTIVO DE DERIVACIÓN A HODOM</h2><RuledText value={f.motivo} lines={6} />
        <h2>PLANES Y OBJETIVOS A CUMPLIR EN HODOM</h2><RuledText value={f.planes} lines={6} />
        <h2>INDICACIONES MÉDICAS</h2><RuledText value={f.indicaciones} lines={12} />
        <div className="signature-lines">
          <p>FECHA: <Rule value={formatDate(f.fechaDerivacion)} /></p>
          <p>MÉDICO DERIVADOR: <Rule value={f.medicoDerivador} className="signature-rule" /></p>
          <p>FIRMA Y TIMBRE: <Rule className="signature-rule" /></p>
        </div>
      </div>
    </section>
  </div>;
}

function ConsentimientoDocument({ f }) {
  const patient = f.nombre;
  return <div className="hodom-doc consentimiento-doc">
    <section className="hodom-sheet a4-sheet consentimiento-sheet">
      <div className="consent-header"><Logo /><h1>CONSENTIMIENTO INFORMADO HOSPITALIZACIÓN DOMICILIARIA</h1></div>
      <p className="date-line">FECHA: <Rule value={formatDate(f.fechaConsentimiento)} /></p>
      <p><b>NOMBRE DEL PACIENTE:</b> <Rule value={patient} className="long" /></p>
      <p><b>RUT:</b> <Rule value={f.rut} className="medium" /></p>
      <p><b>INFORMACIÓN</b></p>
      <p>YO <Rule value={f.representante} className="representative" />, MAYOR DE EDAD, ACTUANDO EN MI PROPIO NOMBRE O EN MI CALIDAD DE <Rule value={f.calidad} className="quality" /> (PARENTESCO) DEL PACIENTE <Rule value={patient} className="patient-inline" /> POR MEDIO DEL PRESENTE DOCUMENTO, DE MANERA EXPRESA, LIBRE, EN PLENO USO DE MIS FACULTADES MENTALES MANIFIESTO QUE EL MEDICO <Rule value={f.medicoDerivador} className="doctor-inline" /> ME HA EXPLICADO QUE LA CONCLUSION DEL ANALISIS DE ANTECENTES, DATOS DE HISTORIA CLINICA, EXAMEN FISICO, HISTORIA CLINICA Y PRUEBAS DIAGNOSTICAS DEBO (DEBE) SER HOSPITALIZADO EN DOMICILIO.</p>
      <p>ME HA MANIFESTADO QUE TAL DETERMINACIÓN ESTA FUNDAMENTADA EN UN DIAGNÓSTICO DE: <Rule value={f.diagnosticoConsentimiento} className="diagnosis" /></p>
      <p>ENTIENDO QUE LA INFORMACIÓN QUE ENTREGUE INFLUIRÁ EN LA ORIENTACIÓN DEL DIAGNÓSTICO, SEGUIMIENTO Y ÉXITO DEL TRATAMIENTO. TAMBIÉN COMPRENDO QUE DURANTE LA HOSPITALIZACIÓN PUEDEN SER REQUERIDOS DIVERSOS EXÁMENES Y PROCEDIMIENTOS QUE PUEDEN RESULTAR INCÓMODOS Y DOLOROSOS, LOS CUALES ACEPTO EN LA MEDIDA EN QUE SEAN NECESARIOS PARA LA RECUPERACIÓN.</p>
      <p>EL PERSONAL DE SALUD ME HA EXPLICADO:</p>
      <ol><li>LAS POSIBLES CONSECUENCIAS EN CASO DE NEGARSE A REALIZAR EXÁMENES DIAGNÓSTICO, LOS PROCEDIMIENTOS Y TRATAMIENTOS PROPUESTOS, SOLICITANDO ASUMIR LA RESPONSABILIDAD DE ELLAS Y QUE ESO NO SIGNIFICA QUE PIERDA LOS DERECHOS DE UNA ATENCIÓN POSTERIOR</li><li>QUE EL TRATAMIENTO NO GARANTIZA LA MEJORÍA DE LA ENFERMEDAD.</li><li>QUE, EN CASO DE SER NECESARIO, PODRÍA SER TRASLADADO AL HOSPITAL COMUNITARIO DE SALUD FAMILIAR DE BULNES U OTRA INSTITUCIÓN CON LA QUE EXISTA CONVENIO PARA COMPLETAR ESTUDIO Y/O TRATAMIENTO, PARA LO CUAL ME SOLICITARAN LA AUTORIZACIÓN ESCRITA Y QUE ELLO SERÁ INFORMADO EN FORMA INMEDIATA A MI FAMILIAR O CUIDADOR RESPONSABLE.</li></ol>
      <p>DOY CONSTANCIA QUE SE ME HA EXPLICADO EN LENGUAJE SENCILLO, CLARO Y TOTALMENTE ENTENDIBLE PARA MI, LOS ASPECTOS RELACIONADOS CON LA CONDICIÓN ACTUAL, ESTUDIO Y TRATAMIENTO DE LA ENFERMEDAD, Y SE ME HA PERMITIDO HACER TODAS LAS PREGUNTAS NECESARIAS, LAS CUALES HAN SIDO RESPONDIDAS SATISFACTORIAMENTE.</p>
      <div className="authorization"><p>AUTORIZACIÓN (Como resultado de la información recibida)</p><p>ACEPTO <Rule value={f.acepta === 'si' ? 'X' : ''} className="choice" /> <span className="choice-gap">NO ACEPTO <Rule value={f.acepta === 'no' ? 'X' : ''} className="choice" /></span></p><p>La hospitalización, las condiciones y objetivos propuestos para el estudio y tratamiento así como los riesgos que conlleva la hospitalización.</p><p>Yo (si/ no) <Rule value={f.autorizaInvestigacion === 'si' ? 'Sí' : f.autorizaInvestigacion === 'no' ? 'No' : ''} className="choice" /> AUTORIZO que los datos de la historia clínica sean utilizados en investigaciones de carácter científico en las condiciones que me fueron explicadas</p><div className="signatures"><div><Rule className="sign" /><br />Firma Paciente, Familiar<br />o Cuidador</div><div><Rule className="sign" /><br />Firma y timbre Médico</div></div></div>
    </section>
  </div>;
}

function loadImageDataUrl(src) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext('2d').drawImage(image, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

async function createDerivacionPdf(jsPDF, f) {
  const pageSize = [216, 279];
  const pdf = sanitizeJsPdf(new jsPDF({ orientation: 'portrait', unit: 'mm', format: pageSize, compress: true }));
  const left = 18;
  const right = 198;
  const top = 12;
  const bottom = 263;
  const width = right - left;
  let y = top;

  const addPage = () => {
    pdf.addPage(pageSize, 'portrait');
    y = top;
  };
  const ensureSpace = height => {
    if (y + height > bottom) addPage();
  };
  const drawLines = (lines, { size = 11, leading = 5.1, font = 'normal', indent = 0 } = {}) => {
    pdf.setFont('times', font);
    pdf.setFontSize(size);
    lines.forEach(line => {
      ensureSpace(leading);
      pdf.text(pdfSafe(line) || ' ', left + indent, y);
      y += leading;
    });
  };
  const drawText = (value, options = {}) => {
    const size = options.size || 11;
    const textWidth = width - (options.indent || 0);
    // La medición debe hacerse con la misma fuente con que se dibuja.
    pdf.setFont('times', options.font || 'normal');
    pdf.setFontSize(size);
    const paragraphs = pdfSafe(value || '—').replace(/\r\n?/g, '\n').split('\n');
    paragraphs.forEach((paragraph, index) => {
      const wrapped = pdf.splitTextToSize(paragraph || ' ', textWidth);
      drawLines(wrapped, { ...options, size });
      if (index < paragraphs.length - 1) y += 1.2;
    });
  };
  const drawHeading = title => {
    ensureSpace(18);
    if (y > top + 1) y += 2.5;
    pdf.setDrawColor(20, 20, 20);
    pdf.setLineWidth(0.35);
    pdf.line(left, y, right, y);
    y += 4.8;
    pdf.setFont('times', 'bold');
    pdf.setFontSize(11.5);
    pdf.text(title, left, y);
    y += 2.2;
    pdf.setLineWidth(0.2);
    pdf.line(left, y, right, y);
    y += 5;
  };
  const drawSection = (title, value) => {
    drawHeading(title);
    drawText(value, { size: 11, leading: 5.15 });
  };
  const drawMeta = (label, value) => {
    ensureSpace(6);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(10.5);
    pdf.text(pdfSafe(label) + ':', left, y);
    const labelWidth = pdf.getTextWidth(`${label}: `);
    pdf.setFont('times', 'normal');
    const wrapped = pdf.splitTextToSize(pdfSafe(value || ' '), width - labelWidth);
    pdf.text(wrapped[0] || ' ', left + labelWidth, y);
    y += 5;
    if (wrapped.length > 1) drawLines(wrapped.slice(1), { size: 10.5, leading: 4.8, indent: labelWidth });
  };

  const logo = await loadImageDataUrl('/logo-hospital.png');
  if (logo) pdf.addImage(logo, 'PNG', left, top, 26, 24, undefined, 'FAST');
  pdf.setFont('times', 'bold');
  pdf.setFontSize(14);
  pdf.text(['DERIVACIÓN', 'HODOM – HCSF BULNES'], 108, top + 8, { align: 'center', lineHeightFactor: 1.25 });
  y = top + 30;
  drawMeta('NOMBRE', f.nombre);
  drawMeta('RUT', f.rut);
  drawMeta('EDAD', f.edad);
  drawMeta('TELÉFONO', f.telefono);
  drawMeta('DOMICILIO', f.domicilio);
  drawMeta('CUIDADOR PRINCIPAL', f.cuidador);
  drawMeta('TELÉFONO CUIDADOR PRINCIPAL', f.telefonoCuidador);
  drawSection('ANTECEDENTES MÓRBIDOS RELEVANTES', f.antecedentes);
  drawSection('DIAGNÓSTICOS ACTUALES', f.diagnosticos);
  drawSection('ANAMNESIS Y EVOLUCIÓN CLÍNICA HOSPITALARIA', f.anamnesis);
  drawSection('MOTIVO DE DERIVACIÓN A HODOM', f.motivo);
  drawSection('PLANES Y OBJETIVOS A CUMPLIR EN HODOM', f.planes);
  drawSection('INDICACIONES MÉDICAS', f.indicaciones);
  ensureSpace(26);
  y += 7;
  drawMeta('FECHA', formatDate(f.fechaDerivacion));
  drawMeta('MÉDICO DERIVADOR', f.medicoDerivador);
  drawMeta('FIRMA Y TIMBRE', '');
  return pdf;
}

export default function FormulariosHODOM() {
  const [active, setActive] = useState('derivacion');
  const [f, setF] = useState(EMPTY);
  const [preview, setPreview] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [prefillContext, setPrefillContext] = useState(null);
  const [registryPrompt, setRegistryPrompt] = useState(null);
  const [savingRegistry, setSavingRegistry] = useState(false);
  const [registryError, setRegistryError] = useState('');
  const exportRef = useRef(null);
  const update = useCallback((key, value) => setF(old => ({ ...old, [key]: value })), []);
  useEffect(() => { const p = getMultiPrefill(); if (p) { setPrefillContext(p); setF(old => ({ ...old, nombre: p.patient_name || '', rut: formatRut(p.patient_rut), edad: p.edad || '', telefono: p.patient_telefono || '', domicilio: p.patient_direccion || '', antecedentes: p.antecedentes_relevantes || p.antecedentes || '', anamnesis: p.resumen_caso || p.clinical_text || '', diagnosticos: p.diagnostico_principal || p.diagnostico || '', diagnosticoConsentimiento: p.diagnostico_principal || p.diagnostico || '' })); } }, []);
  useAplicarPerfilPacienteGeneral(p => setF(old => ({ ...old, nombre: p.patient_name || old.nombre, rut: p.patient_rut ? formatRut(p.patient_rut) : old.rut, edad: p.patient_edad || old.edad, diagnosticos: p.diagnostico || old.diagnosticos, diagnosticoConsentimiento: p.diagnostico || old.diagnosticoConsentimiento })));
  const reset = () => setF({ ...EMPTY, fechaDerivacion: today(), fechaConsentimiento: today() });
  const normalizedRut = value => String(value || '').replace(/[^0-9kK]/g, '').toUpperCase();
  const prepareRegistryPrompt = async () => {
    if (!f.nombre.trim() || !normalizedRut(f.rut)) return;
    setRegistryError('');
    const records = await fetchProaRecords();
    const activeRecords = records.filter(record => !isHistoricalProaRecord(record));
    const fromHodomBed = prefillContext?.source_service === 'HODOM';
    const matching = (fromHodomBed && activeRecords.find(record => record.bedCode === prefillContext?.source_bed))
      || activeRecords.find(record => normalizedRut(getLatestProaForm(record)?.rut) === normalizedRut(f.rut));
    const alreadyHodom = matching && (/^HD-/i.test(matching.bedCode) || /domiciliaria/i.test(matching.servicio || ''));
    setRegistryPrompt({ records, matching, fromHodomBed, alreadyHodom });
  };
  const addToHodomRegistry = async () => {
    if (!registryPrompt || savingRegistry) return;
    setSavingRegistry(true); setRegistryError('');
    try {
      const { records, matching, alreadyHodom } = registryPrompt;
      const occupiedHodom = new Set(records.filter(record => !isHistoricalProaRecord(record)).map(record => record.bedCode));
      const targetBed = alreadyHodom ? matching.bedCode : Array.from({ length: 50 }, (_, index) => `HD-${index + 1}`).find(code => !occupiedHodom.has(code));
      if (!targetBed) throw new Error('No hay una cama HODOM disponible en el registro.');
      const previous = matching ? getLatestProaForm(matching) || {} : {};
      if (matching && !alreadyHodom) await archiveProaRecord(matching, today(), { motivo: 'Hospitalización domiciliaria', destinoServicio: 'Hospitalización domiciliaria', destinoCama: targetBed });
      await saveProaRecord({
        ...previous,
        proa_entry_type: 'ingreso_hodom_desde_documento', proa_enrolled: false, hodom_patient: true,
        paciente: f.nombre.trim(), rut: formatRut(f.rut), edad: f.edad || previous.edad || '', telefono: f.telefono || previous.telefono || '', direccion: f.domicilio || previous.direccion || '',
        antecedentes: f.antecedentes || previous.antecedentes || '', diagnostico_principal: f.diagnosticos || f.diagnosticoConsentimiento || previous.diagnostico_principal || previous.diagnostico_actual || '',
        diagnostico_actual: f.diagnosticos || f.diagnosticoConsentimiento || previous.diagnostico_actual || '', diagnosticos_actuales: [f.diagnosticos || f.diagnosticoConsentimiento || previous.diagnostico_actual].filter(Boolean),
        resumen_caso: f.anamnesis || previous.resumen_caso || '', plan_duracion: f.planes || previous.plan_duracion || '', recomendaciones_otra: f.indicaciones || previous.recomendaciones_otra || '',
        fecha_ingreso: f.fechaDerivacion || today(), fecha: today(), hora: new Date().toTimeString().slice(0, 5), servicio: 'Hospitalización domiciliaria', cama: targetBed,
      });
      setRegistryPrompt(null);
    } catch (error) {
      setRegistryError(error?.message || 'No fue posible agregar el paciente al registro HODOM.');
    } finally {
      setSavingRegistry(false);
    }
  };
  const downloadPdf = async () => {
    if (!exportRef.current || exportingPdf) return;
    setExportingPdf(true);
    exportRef.current.classList.add('hodom-exporting');
    try {
      await document.fonts?.ready;
      const { jsPDF } = await import('jspdf');
      const patient = (f.nombre || 'paciente').trim().replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_-]+/g, '_');
      if (active === 'derivacion') {
        const pdf = await createDerivacionPdf(jsPDF, f);
        pdf.save(`Derivacion_HODOM_${patient}.pdf`);
        return;
      }
      const { default: html2canvas } = await import('html2canvas');
      const sheets = [...exportRef.current.querySelectorAll('.hodom-sheet')];
      const pageSize = [210, 297];
      const pageMargins = { top: 0, right: 0, bottom: 0, left: 0 };
      const contentWidthMm = pageSize[0] - pageMargins.left - pageMargins.right;
      const contentHeightMm = pageSize[1] - pageMargins.top - pageMargins.bottom;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: pageSize, compress: true });
      let outputPage = 0;
      for (const sheet of sheets) {
        // Se fija el tamaño de captura al tamaño real de la hoja (sin adivinar el ancho de
        // ventana) para que la proporción del PDF coincida exactamente con el diseño A4/Carta.
        const width = sheet.offsetWidth;
        const height = sheet.offsetHeight;
        const canvas = await html2canvas(sheet, {
          scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false,
          width, height, windowWidth: width, windowHeight: height,
        });
        const mmPerPx = contentWidthMm / canvas.width;
        const pxPerPage = Math.round(contentHeightMm / mmPerPx);
        const pageCount = Math.max(1, Math.ceil(canvas.height / pxPerPage));
        for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
          // Cada página recorta su propio tramo del canvas (no se vuelve a dibujar la imagen
          // completa desplazada), evitando que el contenido se repita entre páginas.
          const sliceHeightPx = Math.min(pxPerPage, canvas.height - pageIndex * pxPerPage);
          const slice = document.createElement('canvas');
          slice.width = canvas.width;
          slice.height = sliceHeightPx;
          slice.getContext('2d').drawImage(canvas, 0, -(pageIndex * pxPerPage));
          const image = slice.toDataURL('image/jpeg', 0.96);
          if (outputPage > 0) pdf.addPage(pageSize, 'portrait');
          pdf.addImage(image, 'JPEG', pageMargins.left, pageMargins.top, contentWidthMm, sliceHeightPx * mmPerPx, undefined, 'FAST');
          outputPage += 1;
        }
      }
      pdf.save(`Consentimiento_HODOM_${patient}.pdf`);
    } finally {
      exportRef.current?.classList.remove('hodom-exporting');
      setExportingPdf(false);
    }
  };
  const printDocument = () => { window.print(); };
  const longField = (key, label, rows = 5) => <Field label={label} wide><textarea className={textarea} rows={rows} value={f[key]} onChange={e => update(key, e.target.value)} /></Field>;

  return <>
    <style>{`
      @page { size: ${active === 'derivacion' ? 'Letter' : 'A4'}; margin: ${active === 'derivacion' ? '12mm 18mm 16mm' : '0'}; }
      .hodom-doc{color:#000;background:#e2e8f0;font-family:Arial,sans-serif}.hodom-sheet{position:relative;margin:0 auto 18px;background:#fff;box-sizing:border-box;overflow:visible}.letter-sheet{width:216mm;min-height:279mm}.a4-sheet{width:210mm;min-height:297mm}.hodom-logo{width:26mm;height:24mm;object-fit:contain}.derivacion-sheet{padding:12mm 18mm 16mm;font-family:'Times New Roman',serif;font-size:11pt;line-height:1.38}.derivacion-sheet h1{text-align:center;font-size:14pt;line-height:1.25;margin:-2mm 0 6mm}.derivacion-sheet h2{border-top:.8pt solid #111;border-bottom:.45pt solid #111;padding:1.8mm 0 1.4mm;font-size:11.5pt;font-weight:700;line-height:1.2;margin:5mm 0 2.5mm}.derivacion-sheet .patient-lines{margin-bottom:1mm}.derivacion-sheet .patient-lines p{display:flex;align-items:baseline;margin:0 0 2.5mm;gap:2mm;line-height:1.3}.derivacion-sheet .three{justify-content:space-between}.derivacion-sheet .three>span{white-space:nowrap}.derivacion-sheet .grow{flex:1}.hodom-inline-rule{display:inline-block;box-sizing:border-box;min-width:10mm;height:auto;min-height:5mm;padding:0 .6mm;border-bottom:.45pt solid #111;line-height:1.3;vertical-align:baseline;color:#000!important;text-decoration:none!important;background:#fff!important}.derivacion-sheet .hodom-inline-rule{border-bottom:0;padding:0}.hodom-ruled-text{position:relative;display:block;box-sizing:border-box;width:100%;max-width:100%;min-width:0;overflow:visible;background:#fff!important;color:#000!important;break-inside:auto;page-break-inside:auto}.hodom-ruled-text.is-empty{min-height:5mm}.hodom-rule-content{box-sizing:border-box;width:100%;padding:0;font-size:11pt;line-height:1.38;white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal;text-align:left;color:#000!important;background:none!important;orphans:3;widows:3}.signature-lines{margin-top:8mm}.signature-lines p{margin:0 0 3mm}.signature-rule{width:82mm}
      .consentimiento-sheet{padding:17mm 18mm 14mm;font-family:Arial,sans-serif;font-size:9pt;line-height:1.42;text-align:justify}.consent-header{display:flex;align-items:center;gap:2mm;margin-bottom:-1mm}.consent-header h1{font-size:13pt;white-space:nowrap}.consentimiento-sheet p{margin:0 0 2.1mm}.consentimiento-sheet .date-line{text-align:right;font-size:11pt;margin-bottom:1mm}.consentimiento-sheet .long{width:118mm}.consentimiento-sheet .medium{width:75mm}.representative{width:93mm}.quality{width:39mm}.patient-inline{width:82mm}.doctor-inline{width:64mm}.diagnosis{display:block;width:100%;height:5mm}.consentimiento-sheet ol{display:block;list-style-type:decimal;list-style-position:outside;margin:0 0 5mm 10mm;padding-left:4mm}.consentimiento-sheet li{display:list-item;padding-left:3mm}.authorization{border:1pt solid #000;padding:2mm;font-size:9.5pt;text-align:left}.choice{width:15mm;text-align:center}.choice-gap{margin-left:27mm}.signatures{display:flex;justify-content:space-between;text-align:center;margin:12mm 2mm 0}.sign{width:51mm}
      .derivacion-sheet h2{break-after:avoid-page;page-break-after:avoid}.derivacion-sheet .patient-lines{break-inside:avoid;page-break-inside:avoid}.hodom-rule-content{overflow-wrap:anywhere}.hodom-continuation{margin-top:0}.signature-lines{break-inside:avoid;page-break-inside:avoid}
      @media screen{.hodom-preview-wrap{overflow:auto;border-radius:12px;background:#cbd5e1;padding:18px}.hodom-doc{width:max-content}.hodom-sheet{box-shadow:0 2px 12px #64748b66}}
      @media print{html,body,#root{margin:0!important;padding:0!important;background:#fff!important;color:#000!important}.hodom-screen{display:none!important}.hodom-print{display:block!important}.hodom-doc,.hodom-sheet,.hodom-ruled-text{background:#fff!important}.hodom-sheet{height:auto!important;margin:0!important;box-shadow:none!important;overflow:visible!important}.derivacion-doc,.derivacion-doc .hodom-sheet{width:auto!important;min-height:0!important}.derivacion-doc .derivacion-sheet{padding:0!important}.derivacion-sheet h2{break-after:avoid-page!important;page-break-after:avoid!important}.hodom-ruled-text,.hodom-rule-content{overflow:visible!important;break-inside:auto!important;page-break-inside:auto!important}.consentimiento-doc .hodom-sheet{break-after:auto}}
      .hodom-print{display:none}.hodom-print.hodom-exporting{display:block!important;position:fixed;left:-10000px;top:0;z-index:-1;width:max-content;background:#fff}.hodom-print.hodom-exporting .derivacion-sheet{width:180mm!important;min-height:0!important;padding:0!important;margin:0!important;box-shadow:none!important}
    `}</style>
    <div className="hodom-screen min-h-screen bg-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur"><div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3"><Button variant="ghost" size="icon" onClick={() => window.history.back()}><ChevronLeft className="h-5 w-5" /></Button><div className="min-w-0 flex-1"><h1 className="truncate font-bold text-slate-900">Hospitalización Domiciliaria (HODOM)</h1><p className="text-xs text-slate-500">Formularios oficiales editables · HCSF Bulnes</p></div><Button variant="outline" size="sm" onClick={reset}><RotateCcw className="mr-1 h-4 w-4" />Limpiar</Button><Button variant="outline" size="sm" onClick={downloadPdf} disabled={exportingPdf}><Download className="mr-1 h-4 w-4" />{exportingPdf ? 'Generando…' : 'Descargar PDF'}</Button>{HODOM_AGREGAR_REGISTRO && <Button variant="outline" size="sm" onClick={prepareRegistryPrompt} disabled={!f.nombre.trim() || !normalizedRut(f.rut)} className="border-indigo-300 bg-indigo-50 text-indigo-800"><UserPlus className="mr-1 h-4 w-4" />Agregar HODOM</Button>}<Button size="sm" onClick={printDocument}><Printer className="mr-1 h-4 w-4" />Imprimir</Button></div></header>
      <main className="mx-auto max-w-5xl p-4"><div className="mb-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-950"><p className="font-bold">Documentos sugeridos para la derivación</p><p className="text-xs text-indigo-700">Se recomienda completar la derivación HODOM y el consentimiento informado. Esto es opcional y no impide trasladar al paciente al registro HODOM.</p></div><div className="mb-4 grid grid-cols-2 rounded-xl border bg-white p-1"><button onClick={() => setActive('derivacion')} className={`rounded-lg px-3 py-2 text-sm font-semibold ${active === 'derivacion' ? 'bg-blue-600 text-white' : 'text-slate-600'}`}>Derivación HODOM</button><button onClick={() => setActive('consentimiento')} className={`rounded-lg px-3 py-2 text-sm font-semibold ${active === 'consentimiento' ? 'bg-blue-600 text-white' : 'text-slate-600'}`}>Consentimiento informado</button></div>
        <div className="mb-4 flex items-center justify-between"><p className="text-sm text-slate-600">{active === 'derivacion' ? 'Tamaño Carta con paginación automática según el contenido.' : 'Original en tamaño A4, 1 página.'}</p><Button variant="outline" size="sm" onClick={() => setPreview(v => !v)}><Eye className="mr-1 h-4 w-4" />{preview ? 'Ocultar vista previa' : 'Vista previa'}</Button></div>
        {!preview && <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-5 flex items-center gap-2"><FileSignature className="h-5 w-5 text-blue-600" /><h2 className="font-semibold">Campos editables</h2></div><div className="grid gap-4 sm:grid-cols-2">
          {active === 'derivacion' ? <><Field label="Nombre" wide><input className={input} value={f.nombre} onChange={e => update('nombre', e.target.value)} /></Field><Field label="RUT"><input className={input} value={f.rut} onChange={e => update('rut', formatRut(e.target.value))} /></Field><Field label="Edad"><input className={input} value={f.edad} onChange={e => update('edad', e.target.value)} /></Field><Field label="Teléfono"><input className={input} value={f.telefono} onChange={e => update('telefono', e.target.value)} /></Field><Field label="Domicilio"><input className={input} value={f.domicilio} onChange={e => update('domicilio', e.target.value)} /></Field><Field label="Cuidador principal"><input className={input} value={f.cuidador} onChange={e => update('cuidador', e.target.value)} /></Field><Field label="Teléfono cuidador"><input className={input} value={f.telefonoCuidador} onChange={e => update('telefonoCuidador', e.target.value)} /></Field>{longField('antecedentes','Antecedentes mórbidos relevantes')}{longField('diagnosticos','Diagnósticos actuales')}{longField('anamnesis','Anamnesis y evolución clínica hospitalaria',8)}{longField('motivo','Motivo de derivación a HODOM')}{longField('planes','Planes y objetivos a cumplir en HODOM')}{longField('indicaciones','Indicaciones médicas',8)}<Field label="Fecha"><input type="date" className={input} value={f.fechaDerivacion} onChange={e => update('fechaDerivacion', e.target.value)} /></Field><Field label="Médico derivador"><input className={input} value={f.medicoDerivador} onChange={e => update('medicoDerivador', e.target.value)} /></Field></> : <><Field label="Fecha"><input type="date" className={input} value={f.fechaConsentimiento} onChange={e => update('fechaConsentimiento', e.target.value)} /></Field><Field label="Nombre del paciente"><input className={input} value={f.nombre} onChange={e => update('nombre', e.target.value)} /></Field><Field label="RUT"><input className={input} value={f.rut} onChange={e => update('rut', formatRut(e.target.value))} /></Field><Field label="Nombre de quien consiente"><input className={input} value={f.representante} onChange={e => update('representante', e.target.value)} /></Field><Field label="Calidad / parentesco"><input className={input} value={f.calidad} onChange={e => update('calidad', e.target.value)} /></Field><Field label="Médico que informa"><input className={input} value={f.medicoDerivador} onChange={e => update('medicoDerivador', e.target.value)} /></Field><Field label="Diagnóstico" wide><input className={input} value={f.diagnosticoConsentimiento} onChange={e => update('diagnosticoConsentimiento', e.target.value)} /></Field><Field label="Decisión"><select className={input} value={f.acepta} onChange={e => update('acepta', e.target.value)}><option value="">Sin marcar</option><option value="si">Acepto</option><option value="no">No acepto</option></select></Field><Field label="Uso científico de datos"><select className={input} value={f.autorizaInvestigacion} onChange={e => update('autorizaInvestigacion', e.target.value)}><option value="">Sin marcar</option><option value="si">Sí autorizo</option><option value="no">No autorizo</option></select></Field></>}
        </div></div>}
        {preview && <div className="hodom-preview-wrap">{active === 'derivacion' ? <DerivacionDocument f={f} /> : <ConsentimientoDocument f={f} />}</div>}
      </main>
    </div>
    {registryPrompt && <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"><div className="w-full max-w-lg rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-cyan-50 p-5 shadow-2xl"><div className="mb-4 flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-100 text-indigo-700"><UserPlus className="h-5 w-5" /></span><div><h2 className="font-black text-slate-950">Agregar paciente al registro HODOM</h2><p className="text-sm text-slate-600">{f.nombre} · {f.rut}</p></div></div>{registryPrompt.alreadyHodom || registryPrompt.fromHodomBed ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">El paciente ya proviene de una cama HODOM. Se actualizará su registro sin solicitar egreso ni traslado.</div> : registryPrompt.matching ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"><p className="font-bold">Paciente actualmente hospitalizado en {registryPrompt.matching.servicio} · cama {registryPrompt.matching.bedCode}.</p><p className="mt-1">¿Quieres egresarlo de esa cama y trasladarlo al registro HODOM?</p></div> : <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">No se encontró una hospitalización activa. Se creará un nuevo ingreso en el registro HODOM.</div>}{registryError && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm font-semibold text-red-700">{registryError}</p>}<div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setRegistryPrompt(null)} disabled={savingRegistry}>No agregar</Button><Button onClick={addToHodomRegistry} disabled={savingRegistry} className="bg-indigo-700 hover:bg-indigo-800"><UserPlus className="mr-1 h-4 w-4" />{savingRegistry ? 'Agregando…' : registryPrompt.matching && !registryPrompt.alreadyHodom && !registryPrompt.fromHodomBed ? 'Sí, egresar y trasladar' : registryPrompt.alreadyHodom || registryPrompt.fromHodomBed ? 'Actualizar registro HODOM' : 'Agregar a HODOM'}</Button></div></div></div>}
    <div ref={exportRef} className="hodom-print">{active === 'derivacion' ? <DerivacionDocument f={f} /> : <ConsentimientoDocument f={f} />}</div>
  </>;
}
