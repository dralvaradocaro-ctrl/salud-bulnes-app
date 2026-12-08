// Búsqueda dentro del documento abierto: indexa el texto de los bloques del protocolo,
// encuentra coincidencias sin importar tildes ni mayúsculas y las resalta en pantalla.

export const GOTO_BLOCK_EVENT = 'topic:goto-block';
const HIGHLIGHT_NAME = 'doc-search';

// Pliega un texto carácter a carácter (sin tildes, minúsculas) conservando el largo,
// para que los índices encontrados sirvan sobre el texto original.
export function foldText(text) {
  let out = '';
  for (const ch of String(text)) {
    const folded = ch.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    out += folded.length === ch.length ? folded : ch.toLowerCase().slice(0, ch.length).padEnd(ch.length, ' ');
  }
  return out;
}

const SKIP_KEYS = new Set(['id', 'type', 'tab', 'subtab', 'layout_position', 'tone', 'icon', 'color', 'variant', 'url', 'href', 'file_url', 'image', 'image_url', 'size', 'span', 'code', 'diagram', 'calculator_id']);

function collectStrings(value, out) {
  if (value == null) return;
  if (typeof value === 'string') {
    if (/-->|^\s*(flowchart|graph|sequenceDiagram|stateDiagram)\b/m.test(value)) return; // código de diagramas
    const clean = value.replace(/━+/g, ' ').replace(/^\s*~\s?/gm, '').replace(/\*\*/g, '').trim();
    if (clean) out.push(clean);
    return;
  }
  if (typeof value === 'number') { out.push(String(value)); return; }
  if (Array.isArray(value)) { value.forEach(v => collectStrings(v, out)); return; }
  if (typeof value === 'object') {
    for (const [key, v] of Object.entries(value)) if (!SKIP_KEYS.has(key)) collectStrings(v, out);
  }
}

export function blockPlainText(block) {
  const parts = [];
  collectStrings(block, parts);
  return parts.join(' · ').replace(/\s+/g, ' ');
}

export function humanizeTab(tab) {
  if (!tab) return '';
  if (/[A-ZÁÉÍÓÚÑ ]/.test(tab)) return tab;
  const words = tab.replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function buildDocIndex(blocks = []) {
  return (blocks || [])
    .filter(b => b && b.type !== 'protocol_header')
    .map((block, index) => {
      const text = blockPlainText(block);
      return { block, index, text, folded: foldText(text) };
    })
    .filter(entry => entry.text);
}

// Devuelve una fila por bloque con coincidencia: cuántas tiene y un extracto alrededor de la primera.
export function searchDocIndex(index, query, { limit = 40, context = 48 } = {}) {
  const q = foldText(query.trim());
  if (q.length < 2) return [];
  const rows = [];
  for (const entry of index) {
    let at = entry.folded.indexOf(q);
    if (at < 0) continue;
    const first = at;
    let count = 0;
    while (at >= 0) { count += 1; at = entry.folded.indexOf(q, at + q.length); }
    const start = Math.max(0, first - context);
    const end = Math.min(entry.text.length, first + q.length + context);
    rows.push({
      entry,
      count,
      before: (start > 0 ? '…' : '') + entry.text.slice(start, first),
      match: entry.text.slice(first, first + q.length),
      after: entry.text.slice(first + q.length, end) + (end < entry.text.length ? '…' : ''),
    });
    if (rows.length >= limit) break;
  }
  return rows;
}

function supportsHighlights() {
  return typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';
}

export function clearDocHighlights() {
  if (supportsHighlights()) CSS.highlights.delete(HIGHLIGHT_NAME);
}

// Marca todas las coincidencias dentro de root y devuelve los rangos encontrados.
export function highlightInElement(root, query) {
  clearDocHighlights();
  const q = foldText(query.trim());
  if (!root || q.length < 2) return [];
  const ranges = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: node => (node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const folded = foldText(node.nodeValue);
    let at = folded.indexOf(q);
    while (at >= 0) {
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + q.length);
      ranges.push(range);
      at = folded.indexOf(q, at + q.length);
    }
  }
  if (ranges.length && supportsHighlights()) CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(...ranges));
  return ranges;
}
