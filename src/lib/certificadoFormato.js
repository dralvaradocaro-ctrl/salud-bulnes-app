// Solo texto y atributos permitidos; nunca se interpreta HTML del editor.
export function parrafosCertificado(delta, texto = '') {
  const ops = delta?.ops || [{ insert: `${texto}\n` }];
  const parrafos = [];
  let runs = [];
  for (const op of ops) {
    if (typeof op.insert !== 'string') continue;
    const partes = op.insert.split('\n');
    partes.forEach((parte, i) => {
      if (parte) runs.push({ texto: parte, bold: Boolean(op.attributes?.bold), italic: Boolean(op.attributes?.italic), underline: Boolean(op.attributes?.underline) });
      if (i < partes.length - 1) {
        parrafos.push({ runs, list: ['bullet', 'ordered'].includes(op.attributes?.list) ? op.attributes.list : '', align: ['center', 'right', 'justify'].includes(op.attributes?.align) ? op.attributes.align : 'left', indent: Math.max(0, Math.min(8, Number(op.attributes?.indent) || 0)) });
        runs = [];
      }
    });
  }
  if (runs.length) parrafos.push({ runs, list: ['bullet', 'ordered'].includes(op.attributes?.list) ? op.attributes.list : '', align: 'left', indent: 0 });
  let contadores = [];
  return parrafos.map(p => {
    let marker = '';
    if (p.list === 'ordered') {
      contadores = contadores.slice(0, p.indent + 1);
      contadores[p.indent] = (contadores[p.indent] || 0) + 1;
      marker = `${contadores[p.indent]}.`;
    } else {
      contadores = [];
      if (p.list === 'bullet') marker = '•';
    }
    return { ...p, marker };
  });
}
export function textoCertificado(delta) {
  return parrafosCertificado(delta).map(p => (p.marker ? `${p.marker} ` : '') + p.runs.map(r => r.texto).join('')).join('\n');
}
export function escribirFormatoCertificado(doc, delta, { x, y, ancho, fondo, nuevaPagina }) {
  const fuente = r => doc.setFont('helvetica', r.bold ? (r.italic ? 'bolditalic' : 'bold') : (r.italic ? 'italic' : 'normal'));
  doc.setFontSize(11.5);
  const parrafos = parrafosCertificado(delta);
  for (const [index, p] of parrafos.entries()) {
    const margen = p.indent * 18 + (p.list ? 18 : 0);
    const disponible = ancho - margen;
    const tokens = [];
    let token = [];
    for (const r of p.runs) for (const letra of r.texto) {
      fuente(r);
      const glyph = { ...r, texto: letra, ancho: doc.getTextWidth(letra) };
      if (/\s/.test(letra)) { if (token.length) tokens.push(token); tokens.push([glyph]); token = []; }
      else token.push(glyph);
    }
    if (token.length) tokens.push(token);
    const lineas = [];
    let linea = [], ocupado = 0;
    const cerrar = () => { while (linea.length && /\s/.test(linea.at(-1).texto)) linea.pop(); lineas.push(linea); linea = []; ocupado = 0; };
    for (const palabra of tokens) {
      const w = palabra.reduce((a, g) => a + g.ancho, 0);
      if (ocupado + w > disponible && linea.length) cerrar();
      for (const g of palabra) {
        if (!linea.length && /\s/.test(g.texto)) continue;
        if (ocupado + g.ancho > disponible && linea.length) cerrar();
        linea.push(g); ocupado += g.ancho;
      }
    }
    if (linea.length || !lineas.length) cerrar();
    lineas.forEach((glifos, i) => {
      if (y > fondo) y = nuevaPagina();
      if (i === 0 && p.marker) { fuente({}); doc.text(p.marker, x + p.indent * 18, y); }
      const w = glifos.reduce((a, g) => a + g.ancho, 0);
      const espacios = glifos.filter(g => /\s/.test(g.texto)).length;
      const extra = p.align === 'justify' && i < lineas.length - 1 && espacios ? Math.max(0, (disponible - w) / espacios) : 0;
      let cursor = x + margen + (p.align === 'right' ? disponible - w : p.align === 'center' ? (disponible - w) / 2 : 0);
      // Agrupar letras conserva texto seleccionable y búsquedas en el PDF.
      let grupo = null;
      const dibujar = () => {
        if (!grupo) return;
        fuente(grupo); doc.text(grupo.texto, grupo.x, y);
        if (grupo.underline) { doc.setLineWidth(0.5); doc.line(grupo.x, y + 1.5, grupo.x + grupo.ancho, y + 1.5); }
      };
      for (const g of glifos) {
        const espacioExtra = /\s/.test(g.texto) ? extra : 0;
        if (!grupo || grupo.bold !== g.bold || grupo.italic !== g.italic || grupo.underline !== g.underline || extra) { dibujar(); grupo = { ...g, x: cursor }; }
        else { grupo.texto += g.texto; grupo.ancho += g.ancho; }
        cursor += g.ancho + espacioExtra;
      }
      dibujar(); y += 18;
    });
    // Los elementos consecutivos de una lista comparten el interlineado;
    // separar párrafos solo al terminar la lista.
    if (!p.list || !parrafos[index + 1]?.list) y += 8;
  }
  return y;
}
