import { usePacienteGeneral, useAplicarPacienteGeneral } from '@/lib/PacienteGeneral';
// Herramienta de certificados con acceso al generador de recetas.
// Disponible en Policlínico → Documentos y por /CertificadoMedico.
import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Download, Eye, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { conPuertaAcceso } from '@/components/PuertaAcceso';
import { formatRut, validateRut } from '@/lib/rut-ges';
import {
  buildCertificadoPdf,
  fechaLarga,
  getInstitucion,
  INSTITUCION_POR_DEFECTO,
} from '@/lib/certificadoPdf';
import { generarCodigo, encodePayload, registrarCertificado } from '@/lib/certificadoCodigo';
import { guardarCertificadoRemoto } from '@/lib/certificadosStore';

import { CERTIFICADO_VERIFICACION } from '@/lib/featureFlags';

// Interruptor en src/lib/featureFlags.js: apagado, el PDF sale sin bloque de
// verificación y no se registra el certificado (ni en el equipo ni en la base).
const VERIFICACION_HABILITADA = CERTIFICADO_VERIFICACION;
import { toast } from 'sonner';
import { DatosMedico, DatosPaciente } from '@/components/documentos/DatosDocumento';
import EditorCertificado, { VistaTextoCertificado } from '@/components/documentos/EditorCertificado';
import { leerMedicoDocumento, medicoCompleto, puedeUsarFirma } from '@/lib/medicoDocumento';
import DocumentoHeader from '@/components/documentos/DocumentoHeader';
import InstitucionSelector from '@/components/documentos/InstitucionSelector';
import { leerPacienteDocumentos, guardarPacienteDocumentos, limpiarPacienteDocumentos } from '@/lib/pacienteDocumentos';
import { getMultiPrefill } from '@/lib/multiTemplatePrefill';

const hoyIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Estampa de fecha del sello, al estilo de los visores de PDF: 2026.07.14 12:35:44 -04'00'
const selloFecha = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  const signo = off >= 0 ? '+' : '-';
  const offTxt = `${signo}${p(Math.floor(Math.abs(off) / 60))}'${p(Math.abs(off) % 60)}'`;
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ` +
    `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ${offTxt}`;
};

const slug = (s) =>
  (s || 'paciente')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

function CertificadoMedico() {
  const general = usePacienteGeneral();
  const [datosIniciales] = useState(() => general?.paciente ? { paciente: general.paciente.nombre, rut: general.paciente.rut } : leerPacienteDocumentos());
  const qrRef = useRef(null);

  const [institucionId, setInstitucionId] = useState(datosIniciales.institucion || INSTITUCION_POR_DEFECTO);
  const [paciente, setPaciente] = useState(datosIniciales.paciente || '');
  const [rut, setRut] = useState(datosIniciales.rut || '');
  const [fecha, setFecha] = useState(hoyIso);
  const [texto, setTexto] = useState('');
  const [formato, setFormato] = useState(null);
  const [medico, setMedico] = useState(leerMedicoDocumento);
  const [code, setCode] = useState(() => generarCodigo(hoyIso()));
  const [generando, setGenerando] = useState(false);
  const [incluirFirmaElectronica, setIncluirFirmaElectronica] = useState(true);

  useEffect(() => {
    if (!datosIniciales.desdeMulti) return;
    const prefill = getMultiPrefill();
    if (!prefill) return;
    setPaciente(prefill.patient_name || '');
    setRut(prefill.patient_rut ? formatRut(prefill.patient_rut) : '');
    const location = prefill.ubicacion || prefill.sala_cama || [prefill.servicio, prefill.cama && `Cama ${prefill.cama}`].filter(Boolean).join(' · ');
    const clinical = [
      `Se certifica que el/la paciente individualizado/a se encuentra hospitalizado/a en el Hospital Comunitario de Salud Familiar de Bulnes${prefill.fecha_ingreso ? ` desde el ${fechaLarga(prefill.fecha_ingreso)}` : ''}${location ? `, actualmente en ${location}` : ''}.`,
      prefill.diagnostico_principal || prefill.diagnostico ? `Diagnóstico(s): ${[prefill.diagnostico_principal, prefill.diagnostico_desglose].filter(Boolean).join('; ') || prefill.diagnostico}` : '',
      prefill.clinical_text ? `Antecedentes clínicos actuales: ${prefill.clinical_text}` : '',
      'Se extiende el presente certificado a solicitud del interesado/a para los fines que estime pertinentes.',
    ].filter(Boolean).join('\n\n');
    if (clinical) setTexto(clinical);
  }, [datosIniciales]);

  useEffect(() => {
    if (general?.paciente) return;
    guardarPacienteDocumentos({ paciente, rut, institucion: institucionId });
  }, [paciente, rut, institucionId]);

  useAplicarPacienteGeneral(p => { setPaciente(p.nombre); setRut(p.rut); setCode(generarCodigo(hoyIso())); });

  const centro = getInstitucion(institucionId);
  const rutValido = rut.length > 0 && validateRut(rut);
  const datosListos = Boolean(paciente.trim() && rutValido && fecha);
  const firmaDisponible = puedeUsarFirma(medico);
  const puedeGenerar = datosListos && medicoCompleto(medico) && texto.trim() && !generando;

  const verifyUrl = useMemo(() => {
    const payload = encodePayload({
      c: code,
      n: paciente.trim(),
      r: rut,
      f: fecha,
      t: texto.trim(),
      m: medico.nombre,
      mr: medico.rut,
      i: institucionId,
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/VerificarCertificado?c=${encodeURIComponent(code)}&d=${payload}`;
  }, [code, paciente, rut, fecha, texto, institucionId, medico]);

  const construirPdf = async (emitidoEn) => {
    const canvas = qrRef.current?.querySelector('canvas');
    const qrDataUrl = canvas ? canvas.toDataURL('image/png') : '';
    return buildCertificadoPdf({
      code,
      institucion: institucionId,
      paciente: paciente.trim(),
      rut,
      fecha,
      texto: texto.trim(),
      formato: formato || { ops: [{ insert: `${texto.trim()}\n` }] },
      medicoDatos: medico,
      verifyUrl,
      verifyBaseUrl: `${window.location.origin}/VerificarCertificado`,
      qrDataUrl: VERIFICACION_HABILITADA ? qrDataUrl : '',
      sinVerificacion: !VERIFICACION_HABILITADA,
      incluirFirmaElectronica,
      emitidoEn,
    });
  };

  const handleGenerar = async (modo) => {
    if (!puedeGenerar) return;
    setGenerando(true);
    try {
      const emitidoEn = selloFecha();
      const doc = await construirPdf(emitidoEn);
      if (modo === 'preview') {
        window.open(doc.output('bloburl'), '_blank');
        return; // la previsualización no emite: no registra nada
      }
      doc.save(`Certificado_${slug(paciente)}_${code}.pdf`);
      if (!VERIFICACION_HABILITADA) {
        toast.success('Certificado emitido.');
        return;
      }

      const emitido = {
        code,
        institucion: institucionId,
        paciente: paciente.trim(),
        rut,
        fecha,
        texto: texto.trim(),
        medico: medico.nombre,
        medicoRut: medico.rut,
        emitidoEn,
      };
      registrarCertificado({ ...emitido, verifyUrl });

      // El registro central habilita verificar por código desde otro equipo. Si
      // falla, el certificado sigue siendo verificable por su QR/enlace.
      try {
        await guardarCertificadoRemoto(emitido);
        toast.success('Certificado emitido y registrado para verificación por código.');
      } catch {
        toast.warning(
          'Certificado emitido, pero no se pudo registrar en línea: sólo será verificable por su QR o enlace.',
        );
      }
    } catch (error) {
      toast.error(error.message || 'No se pudo generar el certificado.');
    } finally {
      setGenerando(false);
    }
  };

  const nuevoCertificado = () => {
    if (!window.confirm('¿Limpiar los datos y comenzar con un nuevo paciente?')) return;
    limpiarPacienteDocumentos(); general?.actualizar({ nombre: '', rut: '' });
    setPaciente('');
    setRut('');
    setTexto('');
    setFormato(null);
    setIncluirFirmaElectronica(puedeUsarFirma(medico));
    setFecha(hoyIso());
    setCode(generarCodigo(hoyIso()));
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <DocumentoHeader medico={medico} pagina="CertificadoMedico" onNuevo={nuevoCertificado} />

      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1.1fr_1fr]">
        <DatosMedico medico={medico} onChange={setMedico} firma={incluirFirmaElectronica} onFirma={setIncluirFirmaElectronica} />
        <div className="min-w-0 space-y-5">
          <DatosPaciente completo={datosListos}>
            <InstitucionSelector value={institucionId} onChange={setInstitucionId} />

            <div>
              <label htmlFor="paciente" className="mb-1 block text-sm font-semibold text-slate-700">
                Nombre del paciente
              </label>
              <input
                id="paciente"
                value={paciente}
                onChange={(e) => setPaciente(e.target.value)}
                placeholder="Nombre completo"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rut" className="mb-1 block text-sm font-semibold text-slate-700">
                  RUT
                </label>
                <input
                  id="rut"
                  value={rut}
                  onChange={(e) => setRut(formatRut(e.target.value))}
                  placeholder="12.345.678-9"
                  inputMode="text"
                  className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 ${
                    rut && !rutValido
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-300 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
                {rut && !rutValido && (
                  <p className="mt-1 text-xs font-medium text-red-600">RUT inválido (dígito verificador).</p>
                )}
              </div>

              <div>
                <label htmlFor="fecha" className="mb-1 block text-sm font-semibold text-slate-700">
                  Fecha de emisión
                </label>
                <input
                  id="fecha"
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

          </DatosPaciente>
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold">Texto del certificado</h2>
            <EditorCertificado texto={texto} formato={formato} onChange={(t, f) => { setTexto(t); setFormato(f); }} />
            <div className="flex flex-wrap gap-2 pt-1">
              <Button onClick={() => handleGenerar('download')} disabled={!puedeGenerar} className="gap-1.5">
                <Download className="h-4 w-4" /> Descargar PDF
              </Button>
              <Button
                variant="outline"
                onClick={() => handleGenerar('preview')}
                disabled={!puedeGenerar}
                className="gap-1.5"
              >
                <Eye className="h-4 w-4" /> Previsualizar
              </Button>
            </div>
          </section>
        </div>

        {/* Vista previa y verificación */}
        <aside className="space-y-4">
          <section aria-label="Vista previa del certificado" className="space-y-5 rounded-sm border border-slate-200 bg-white p-6 shadow-md">
            <div className="flex items-center gap-3 border-b-2 border-blue-900 pb-4"><img src={centro.logo} alt="" className="h-12 w-12 object-contain" /><div><p className="text-xs font-bold">{centro.nombre}</p><p className="text-xs text-slate-500">{centro.direccion}<br />Fono {centro.fono}</p></div></div>
            <h2 className="text-center font-bold tracking-widest">CERTIFICADO MÉDICO</h2>
            <div className="space-y-2 rounded border p-3 text-sm"><p><strong>Paciente:</strong> {paciente || '________________'}</p><p><strong>RUT:</strong> {rut || '________________'}</p><p><strong>Fecha:</strong> {fecha ? fechaLarga(fecha) : '________________'}</p></div>
            <VistaTextoCertificado texto={texto} formato={formato} />
            <div className="pt-6 text-center">{incluirFirmaElectronica && firmaDisponible && centro.firma ? <img src={centro.firma} alt="Firma y timbre" className="mx-auto h-24 object-contain" /> : <div className="h-16" />}<p className="border-t pt-2 text-sm font-semibold">{medico.nombre}</p><p className="text-xs">{medico.titulo} · RUT {medico.rut}</p></div>
          </section>

          {VERIFICACION_HABILITADA && <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Verificación
            </div>
            <div ref={qrRef} className="flex items-center gap-4">
              <QRCodeCanvas value={verifyUrl} size={148} level="L" marginSize={2} />
              <div className="min-w-0 text-xs text-slate-600">
                <p className="font-semibold text-slate-900">Código único</p>
                <p className="mt-0.5 break-all font-mono text-[13px] text-blue-700">{code}</p>
                <p className="mt-2 leading-relaxed">
                  El QR del PDF abre <span className="font-medium">/VerificarCertificado</span> con los datos del
                  documento emitido.
                </p>
              </div>
            </div>
          </div>}
        </aside>
      </main>
    </div>
  );
}

export default conPuertaAcceso(CertificadoMedico, {
  storageKey: 'acceso_medico', // misma sesión que el resto de herramientas
  descripcion: 'Ingresa el código de acceso para usar el generador de certificados.',
});
