// PDF del certificado médico.
// Tipografía Helvetica: es la fuente base del PDF metricamente equivalente a Arial
// (los visores la sustituyen por Arial), evita embeber una fuente con licencia.
import { jsPDF } from 'jspdf';
import { escribirFormatoCertificado } from '@/lib/certificadoFormato';
import { medicoCompleto, puedeUsarFirma } from '@/lib/medicoDocumento';
import { sanitizeJsPdf } from '@/lib/pdfText';

export const INSTITUCIONES = {
  inalab: {
    id: 'inalab',
    nombre: 'INALAB CENTRO MÉDICO',
    direccion: 'Rosa Eguigurén 813, Oficina 86-61, Santiago Centro',
    fono: '26324285',
    ciudad: 'Santiago',
    logo: '/logo-inalab.jpg',
    logoFormato: 'JPEG',
    // Firma manuscrita + timbre, superpuesta sobre la línea de firma.
    firma: '/firma-alvarado-limpia.png',
    firmaProporcion: 682 / 1012,
  },
  bulnes: {
    id: 'bulnes',
    nombre: 'HOSPITAL COMUNITARIO DE SALUD FAMILIAR DE BULNES',
    direccion: 'Balmaceda N° 431, Bulnes, Región de Ñuble',
    fono: '42-2585960',
    ciudad: 'Bulnes',
    logo: '/logo-hospital.png',
    logoFormato: 'PNG',
  },
};

export const INSTITUCION_POR_DEFECTO = 'inalab';

export const getInstitucion = (id) => INSTITUCIONES[id] || INSTITUCIONES[INSTITUCION_POR_DEFECTO];

export const MEDICO = {
  nombre: 'Fernando Alvarado Caro',
  rut: '20.238.504-4',
  titulo: 'Médico Cirujano',
};

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export function fechaLarga(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${y}`;
}

// Devuelve el asset como data URL. Se lo pasamos así a jsPDF en vez de un
// elemento <img>: evita el canvas intermedio (y con él el riesgo de canvas
// "tainted") y hace la generación verificable fuera del navegador.
async function loadImage(src) {
  const buf = await (await fetch(src)).arrayBuffer();
  let bin = '';
  new Uint8Array(buf).forEach((b) => { bin += String.fromCharCode(b); });
  const mime = src.endsWith('.png') ? 'image/png' : 'image/jpeg';
  return `data:${mime};base64,${btoa(bin)}`;
}

/**
 * @param {{ code: string, paciente: string, rut: string, fecha: string,
 *           texto: string, verifyUrl: string, qrDataUrl: string, incluirFirmaElectronica?: boolean }} cert
 * @returns {Promise<jsPDF>}
 */
export async function buildCertificadoPdf(cert) {
  const medico = cert.medicoDatos || MEDICO;
  if (!medicoCompleto(medico)) throw new Error('Completa los datos del médico.');
  const firmar = cert.incluirFirmaElectronica !== false && puedeUsarFirma(medico);
  // A4 real: evita que impresoras configuradas en A4 recorten el pie de una
  // página creada originalmente como Carta.
  const doc = sanitizeJsPdf(new jsPDF({ unit: 'pt', format: 'a4' }));
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 56;
  const CW = W - 2 * M; // ancho útil
  let y = M;

  // ── Encabezado: logo + datos de la institución ───────────────────────
  const centro = getInstitucion(cert.institucion);
  const TEXT_X = M + 72;
  const TEXT_W = W - M - TEXT_X;

  try {
    const logo = await loadImage(centro.logo);
    doc.addImage(logo, centro.logoFormato, M, y, 58, 58);
  } catch { /* sin logo el documento sigue siendo válido */ }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(centro.nombre.length > 32 ? 12 : 15);
  const nombreLineas = doc.splitTextToSize(centro.nombre, TEXT_W);
  let hy = y + 18;
  nombreLineas.forEach((linea) => {
    doc.text(linea, TEXT_X, hy);
    hy += 15;
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(70, 80, 95);
  hy += 2;
  doc.text(centro.direccion, TEXT_X, hy);
  hy += 14;
  doc.text(`Fono: ${centro.fono}`, TEXT_X, hy);
  doc.setTextColor(15, 23, 42);
  y = Math.max(y + 58, hy + 8) + 12;

  doc.setDrawColor(30, 64, 120);
  doc.setLineWidth(1.4);
  doc.line(M, y, W - M, y);
  y += 34;

  // ── Título ───────────────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('CERTIFICADO MÉDICO', W / 2, y, { align: 'center', charSpace: 1.4 });
  y += 30;

  // ── Cuadro con la información del paciente ───────────────────────────
  const BOX_H = 78;
  doc.setDrawColor(180, 190, 205);
  doc.setLineWidth(0.8);
  doc.rect(M, y, CW, BOX_H); // sólo contorno, sin relleno

  const COL1_X = M + 18;
  const COL2_X = M + Math.round(CW * 0.62);
  const dato = (label, value, x, ly) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 130, 145);
    doc.text(label.toUpperCase(), x, ly, { charSpace: 0.6 });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(String(value || '—'), x, ly + 14);
  };
  dato('Paciente', cert.paciente, COL1_X, y + 20);
  dato('RUT', cert.rut, COL2_X, y + 20);
  dato('Fecha de emisión', `${centro.ciudad}, ${fechaLarga(cert.fecha)}`, COL1_X, y + 52);
  y += BOX_H + 36;

  // Zonas fijas del pie: a la izquierda el recuadro de firma electrónica, a la
  // derecha el espacio en blanco para la firma manuscrita sobre la línea con
  // los datos del médico; abajo, el bloque de verificación con el QR.
  const PAGE_FOOTER_Y = H - 25;
  const QR_TOP = H - 145;
  // Sin verificación, aprovechar también el espacio que ocuparía el QR.
  const LINE_Y = cert.sinVerificacion ? PAGE_FOOTER_Y - 66 : QR_TOP - 66;
  const ESPACIO_FIRMA = 62; // aire sobre la línea para firmar a mano
  const SELLO_W = 236;
  const SELLO_H = 74;
  const SELLO_TOP = LINE_Y - 40;

  // ── Cuerpo: texto libre del certificado ──────────────────────────────
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  const parrafos = (cert.texto || '').split(/\n{1,}/);
  const escribirLineaJustificada = (linea, x, ly, ancho) => {
    const palabras = linea.trim().split(/\s+/);
    if (palabras.length < 2) {
      doc.text(linea, x, ly);
      return;
    }

    const anchoPalabras = palabras.reduce((total, palabra) => total + doc.getTextWidth(palabra), 0);
    const espacio = (ancho - anchoPalabras) / (palabras.length - 1);
    let cursorX = x;

    palabras.forEach((palabra, index) => {
      doc.text(palabra, cursorX, ly);
      if (index < palabras.length - 1) {
        cursorX += doc.getTextWidth(palabra) + espacio;
      }
    });
  };

  // En las hojas intermedias el texto puede llegar hasta justo sobre el pie;
  // la zona de firmas solo se reserva en la hoja final.
  const BODY_BOTTOM = PAGE_FOOTER_Y - 30;
  const firmaAltura = firmar && centro.firma ? 190 * (centro.firmaProporcion || 0.67) : 0;
  const firmaTop = Math.min(LINE_Y - ESPACIO_FIRMA, LINE_Y + 20 - firmaAltura);
  const SIGNATURE_LIMIT = firmaTop - 12;
  if (cert.formato?.ops) {
    y = escribirFormatoCertificado(doc, cert.formato, { x: M, y, ancho: CW, fondo: BODY_BOTTOM, nuevaPagina: () => { doc.addPage('a4'); return M; } });
  } else parrafos.forEach((p) => {
    const lines = doc.splitTextToSize(p.trim() || ' ', CW);
    lines.forEach((line, i) => {
      // El texto nunca se reduce para hacerlo caber. Si alcanza el pie de la
      // hoja, continúa naturalmente en otra.
      if (y > BODY_BOTTOM) { doc.addPage('a4'); y = M; }
      // Justificar manualmente: al enviar cada línea por separado, jsPDF la
      // considera una última línea y no aplica correctamente align: justify.
      const esUltima = i === lines.length - 1;
      if (esUltima) doc.text(line, M, y);
      else escribirLineaJustificada(line, M, y, CW);
      y += 18;
    });
    y += 8;
  });

  // Si el texto invadió la zona reservada para las firmas, estas pasan a una
  // hoja nueva; si cabe, se dibujan en la misma hoja del texto.
  if (y > SIGNATURE_LIMIT) { doc.addPage('a4'); y = M; }

  // ── Recuadro de firma electrónica ────────────────────────────────────
  if (firmar) {
    doc.setDrawColor(190, 198, 210);
    doc.setLineWidth(0.7);
    doc.rect(M, SELLO_TOP, SELLO_W, SELLO_H);

    const stx = M + 10;
    doc.setTextColor(70, 80, 95);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('Firmado electrónicamente por', stx, SELLO_TOP + 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(medico.nombre.toUpperCase(), stx, SELLO_TOP + 28);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(70, 80, 95);
    doc.text(`RUT: ${medico.rut}`, stx, SELLO_TOP + 40);
    doc.text(`Fecha: ${cert.emitidoEn || fechaLarga(cert.fecha)}`, stx, SELLO_TOP + 51);
    doc.setFontSize(6.5);
    doc.setTextColor(140, 150, 165);
    doc.text('Firma electrónica simple, sin validez legal de firma', stx, SELLO_TOP + 62);
    doc.text('electrónica avanzada.', stx, SELLO_TOP + 70);
    doc.setTextColor(15, 23, 42);
  }

  // ── Firma manuscrita (si la institución la tiene) + línea con los datos ─
  const FIRMA_CX = W - M - 110; // eje de la columna derecha

  if (firmar && centro.firma) {
    try {
      const firma = await loadImage(centro.firma);
      const fw = 190;
      const fh = fw * (centro.firmaProporcion || 0.67);
      // Superpuesta sobre la línea: la firma la cruza y su base queda bajo LINE_Y.
      doc.addImage(firma, 'PNG', FIRMA_CX - fw / 2, LINE_Y + 20 - fh, fw, fh);
    } catch { /* si no carga, queda el espacio en blanco para firmar a mano */ }
  }

  doc.setDrawColor(60, 70, 85);
  doc.setLineWidth(0.8);
  doc.line(FIRMA_CX - 110, LINE_Y, FIRMA_CX + 110, LINE_Y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(medico.nombre, FIRMA_CX, LINE_Y + 18, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`${medico.titulo} · RUT ${medico.rut}`, FIRMA_CX, LINE_Y + 32, { align: 'center' });
  if (!firmar || !centro.firma) {
    doc.setFontSize(7.5);
    doc.setTextColor(140, 150, 165);
    doc.text('Firma y timbre', FIRMA_CX, LINE_Y + 44, { align: 'center' });
    doc.setTextColor(15, 23, 42);
  }

  // ── Bloque de verificación: QR + URL + código ────────────────────────
  // Desactivable (cert.sinVerificacion): entonces el pie queda sin QR ni código.
  if (!cert.sinVerificacion) {
  doc.setDrawColor(200, 208, 218);
  doc.setLineWidth(0.7);
  doc.line(M, QR_TOP - 14, W - M, QR_TOP - 14);

  const QR_SIZE = 76;
  if (cert.qrDataUrl) {
    doc.addImage(cert.qrDataUrl, 'PNG', M, QR_TOP, QR_SIZE, QR_SIZE);
  }
  const tx = M + QR_SIZE + 14;
  const tw = W - M - tx;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Verifique la autenticidad de este documento en:', tx, QR_TOP + 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(30, 64, 120);
  doc.text(doc.splitTextToSize(cert.verifyBaseUrl || cert.verifyUrl, tw), tx, QR_TOP + 24);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Código de verificación:', tx, QR_TOP + 42);
  doc.setFont('helvetica', 'bold');
  doc.text(cert.code, tx + doc.getTextWidth('Código de verificación: '), QR_TOP + 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 130, 145);
  doc.text(
    doc.splitTextToSize(`${centro.nombre} · ${centro.direccion} · Fono ${centro.fono}`, tw),
    tx,
    QR_TOP + 60,
  );
  doc.setTextColor(15, 23, 42);
  }

  // Pie persistente: se dibuja al final, una vez conocido el total de hojas,
  // y por eso aparece incluso si el cuerpo del certificado crece a 2+ páginas.
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(200, 208, 218);
    doc.setLineWidth(0.6);
    doc.line(M, PAGE_FOOTER_Y - 11, W - M, PAGE_FOOTER_Y - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(105, 115, 130);
    doc.text(`${centro.nombre} · ${centro.direccion} · Fono ${centro.fono}`, M, PAGE_FOOTER_Y);
    const piePagina = `${cert.sinVerificacion ? '' : `Código ${cert.code} · `}Página ${page} de ${pageCount}`;
    doc.text(piePagina, W - M, PAGE_FOOTER_Y, { align: 'right' });
  }
  doc.setPage(pageCount);
  doc.setTextColor(15, 23, 42);

  return doc;
}
