import { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';

let initialized = false;
// Diagramas ya dibujados: volver a uno (p. ej. en el carrusel) es instantáneo.
const svgCache = new Map();

function normalizeMermaidChart(chart) {
  return String(chart || '')
    .replace(/<br\s*\/?>/gi, '<br>')
    .trim();
}

export default function MermaidDiagram({ chart }) {
  const [svg, setSvg] = useState(() => svgCache.get(normalizeMermaidChart(chart)) || '');
  const [error, setError] = useState('');
  const id = useRef(`mmd-${Math.random().toString(36).slice(2)}`);
  const scrollRef = useRef(null);

  // Al deslizar en móvil, partir centrado (el inicio de un flujo TD está al centro).
  useEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [svg]);

  useEffect(() => {
    let cancelled = false;
    const normalizedChart = normalizeMermaidChart(chart);

    if (!initialized) {
      // Tema "amigable": tonos suaves, bordes redondeados y flechas discretas.
      // Los diagramas pueden sobrescribir colores por nodo con classDef.
      mermaid.initialize({
        startOnLoad: false,
        theme: 'base',
        themeVariables: {
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          fontSize: '14px',
          primaryColor: '#eff6ff',
          primaryBorderColor: '#93c5fd',
          primaryTextColor: '#1e293b',
          secondaryColor: '#f0fdf4',
          tertiaryColor: '#f8fafc',
          lineColor: '#94a3b8',
          edgeLabelBackground: '#ffffff',
          clusterBkg: '#f8fafc',
          clusterBorder: '#e2e8f0',
        },
        flowchart: { curve: 'basis', useMaxWidth: true, htmlLabels: true, nodeSpacing: 44, rankSpacing: 44, padding: 14 },
      });
      initialized = true;
    }

    const cached = svgCache.get(normalizedChart);
    if (cached) { setSvg(cached); setError(''); return () => { cancelled = true; }; }
    setSvg('');
    setError('');

    if (!normalizedChart) {
      setError('Diagrama no disponible');
      return () => { cancelled = true; };
    }

    Promise.resolve()
      .then(() => mermaid.render(`${id.current}-${Date.now()}`, normalizedChart))
      .then(({ svg }) => {
        if (cancelled) return;
        svgCache.set(normalizedChart, svg);
        setSvg(svg);
        setError('');
      })
      .catch((renderError) => {
        if (cancelled) return;
        console.error('Mermaid render error:', renderError);
        setSvg('');
        setError('No se pudo mostrar este algoritmo. Revisa el contenido clínico en las otras pestañas.');
      });

    return () => { cancelled = true; };
  }, [chart]);

  if (error) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800">
        {error}
      </div>
    );
  }
  if (!svg) return <div className="h-24 animate-pulse rounded bg-slate-100" />;

  // En pantallas angostas los diagramas anchos no se encogen hasta volverse ilegibles:
  // conservan un ancho mínimo legible y se deslizan horizontalmente.
  const vbWidth = Number(svg.match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/)?.[1]) || 0;
  const minMobile = Math.min(vbWidth, 540);
  const scrolls = minMobile > 420;

  return (
    <div>
      {scrolls && (
        <p className="mb-2 text-[11px] font-medium text-slate-400 md:hidden">Desliza a los lados para ver todo el diagrama</p>
      )}
      <div
        ref={scrollRef}
        className="mermaid-friendly w-full overflow-x-auto [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full max-md:[&_svg]:min-w-[var(--mmd-min)]"
        style={{ '--mmd-min': scrolls ? `${minMobile}px` : '0px' }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  );
}
