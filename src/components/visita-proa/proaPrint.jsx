import { createRoot } from 'react-dom/client';
import ProaEvolutionDocument from '@/components/visita-proa/ProaEvolutionDocument';

// Ventana de vista previa / impresión de la evolución PROA.
// Se escribe un HTML limpio (sin las hojas de estilo de la app, que traen alturas,
// overflow y reglas de impresión ajenas) y los gráficos SVG se vuelven escalables
// (viewBox + ancho 100 %) para que ocupen el ancho de la hoja en vez de cortarse.
const PRINT_CSS = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#e2e8f0;height:auto!important;overflow:visible!important}
.proa-preview-toolbar{position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;padding:10px 18px;background:#fff;border-bottom:1px solid #cbd5e1;font-family:Arial,Helvetica,sans-serif}
.proa-preview-toolbar p{margin:0;color:#475569;font-size:13px}
.proa-preview-toolbar strong{color:#0f172a}
.proa-preview-toolbar button{border:0;border-radius:8px;background:#0f766e;color:#fff;padding:10px 16px;font-size:14px;font-weight:700;cursor:pointer}
.proa-preview-toolbar button:hover{background:#115e59}
.proa-evolution-document{width:210mm!important;max-width:calc(100vw - 24px)!important;min-height:0!important;margin:16px auto!important;padding:12mm!important;background:#fff!important;box-shadow:0 6px 24px rgba(51,65,85,.33)!important}
.proa-document-table{table-layout:fixed!important}
.proa-document-table th,.proa-document-table td{overflow-wrap:anywhere!important}
.proa-document-table tr{break-inside:avoid;page-break-inside:avoid}
.proa-document-table thead{display:table-header-group}
.proa-chart,.proa-chart *{max-width:100%!important}
.proa-chart .recharts-responsive-container,.proa-chart .recharts-wrapper{width:100%!important;height:auto!important}
.proa-chart svg.recharts-surface{display:block;width:100%!important;height:auto!important}
@page{size:A4 portrait;margin:10mm}
@media print{
  html,body{background:#fff!important}
  .proa-preview-toolbar{display:none!important}
  .proa-evolution-document{width:auto!important;max-width:none!important;margin:0!important;padding:0!important;box-shadow:none!important}
  .proa-document-block{break-inside:auto!important;page-break-inside:auto!important}
  .proa-document-block h2{break-after:avoid;page-break-after:avoid}
  .proa-chart,.proa-signature{break-inside:avoid!important;page-break-inside:avoid!important}
}`;

const SCALE_SVG_SCRIPT = `
document.querySelectorAll('svg.recharts-surface').forEach(function (svg) {
  var w = parseFloat(svg.getAttribute('width')), h = parseFloat(svg.getAttribute('height'));
  if (w && h && !svg.getAttribute('viewBox')) svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.removeAttribute('width'); svg.removeAttribute('height');
});
document.querySelectorAll('.recharts-tooltip-wrapper').forEach(function (node) { node.remove(); });
`;

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c]);

const buildPrintHtml = (markup, title = 'Evolución clínica PROA') => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${escapeHtml(window.location.origin)}/"><title>${escapeHtml(title || 'Evolución clínica PROA')}</title><style>${PRINT_CSS}</style></head><body><div class="proa-preview-toolbar"><p><strong>Vista previa</strong> · Todas las páginas se imprimen. Para descargar, elige “Guardar como PDF” en el destino.</p><button type="button" onclick="window.print()">Imprimir / descargar PDF</button></div>${markup}<script>${SCALE_SVG_SCRIPT}<\/script></body></html>`;

export function openProaPrintWindow(markup, title = 'Evolución clínica PROA') {
  if (!markup) return null;
  const popup = window.open('', '_blank', 'width=960,height=1100');
  if (!popup) {
    window.alert('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes para este sitio e inténtalo de nuevo.');
    return null;
  }
  popup.document.open();
  popup.document.write(buildPrintHtml(markup, title));
  popup.document.close();
  popup.focus();
  return popup;
}

// Toma el documento ya montado en pantalla (vista previa) y lo abre para imprimir.
export function printMountedProaDocument(scope = document, title) {
  const element = scope.querySelector('.proa-evolution-document');
  return openProaPrintWindow(element?.outerHTML, title);
}

// Renderiza el documento fuera de pantalla con el layout real (incluido el gráfico),
// espera a que el gráfico se dibuje y abre la ventana de impresión con ese markup.
export function printProaForm(form, { bed, professional, title } = {}) {
  // La ventana se abre de inmediato (dentro del clic) para que el navegador no la bloquee.
  const popup = window.open('', '_blank', 'width=960,height=1100');
  if (!popup) {
    window.alert('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes para este sitio e inténtalo de nuevo.');
    return;
  }
  popup.document.write('<p style="font-family:Arial,sans-serif;padding:24px;color:#475569">Preparando documento…</p>');
  const offscreen = document.createElement('div');
  offscreen.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;pointer-events:none;';
  document.body.appendChild(offscreen);
  const root = createRoot(offscreen);
  root.render(<ProaEvolutionDocument form={form} bed={bed} professional={professional} />);
  const hasChartData = (form?.parametros_inflamatorios || form?.examenes_sangre || []).length > 0;
  const started = Date.now();
  const finish = () => {
    const element = offscreen.querySelector('.proa-evolution-document');
    const chartReady = !hasChartData || offscreen.querySelector('svg.recharts-surface') || Date.now() - started > 1500;
    if (!element || !chartReady) { window.setTimeout(finish, 60); return; }
    const markup = element.outerHTML;
    root.unmount();
    offscreen.remove();
    if (popup.closed) return;
    popup.document.open();
    popup.document.write(buildPrintHtml(markup, title));
    popup.document.close();
    popup.focus();
  };
  window.setTimeout(finish, 120);
}
