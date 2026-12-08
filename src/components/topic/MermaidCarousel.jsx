import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Workflow } from 'lucide-react';
import MermaidDiagram from './MermaidDiagram';

/**
 * Varios flujogramas de una misma pestaña presentados como diapositivas:
 * flechas laterales, pastillas con el nombre de cada uno y transición en la
 * dirección del avance. Un solo flujograma se sigue mostrando como bloque normal.
 */
const EASE = [0.23, 1, 0.32, 1];

export default function MermaidCarousel({ slides }) {
  const [[index, dir], setState] = useState([0, 0]);
  const reduce = useReducedMotion();
  const total = slides.length;
  const go = (next) => {
    const target = (next + total) % total;
    if (target === index) return;
    setState([target, next > index ? 1 : -1]);
  };
  const slide = slides[index];
  const chart = slide.content || slide.diagram || slide.chart || '';

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
  };

  const variants = {
    enter: (d) => (reduce ? { opacity: 0 } : { opacity: 0, x: d * 48 }),
    center: { opacity: 1, x: 0 },
    exit: (d) => (reduce ? { opacity: 0 } : { opacity: 0, x: d * -48 }),
  };

  const arrow = 'grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition-[transform,background-color] duration-150 hover:bg-slate-50 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500';

  return (
    <div
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      role="region"
      aria-roledescription="carrusel"
      aria-label="Flujogramas"
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3 sm:px-5">
        <Workflow className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]" role="tablist" aria-label="Elegir flujograma">
          {slides.map((s, i) => (
            <button
              key={s.id || i}
              type="button"
              role="tab"
              aria-selected={i === index}
              onClick={() => go(i)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ${i === index ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'}`}
            >
              {s.title || `Flujograma ${i + 1}`}
            </button>
          ))}
        </div>
        <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-500" aria-live="polite">{index + 1} / {total}</span>
      </div>

      <div className="relative">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={slide.id || index}
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduce ? 0.12 : 0.24, ease: EASE }}
            className="px-4 pb-5 pt-4 sm:px-16"
            role="tabpanel"
            aria-label={slide.title}
          >
            {slide.description && <p className="mb-3 text-center text-xs text-slate-500">{slide.description}</p>}
            <MermaidDiagram chart={chart} />
          </motion.div>
        </AnimatePresence>

        {/* Flechas: a los lados en pantallas anchas, abajo en celular para no tapar el diagrama. */}
        <button type="button" onClick={() => go(index - 1)} aria-label="Flujograma anterior" className={`${arrow} absolute left-3 top-1/2 hidden -translate-y-1/2 sm:grid`}>
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button type="button" onClick={() => go(index + 1)} aria-label="Flujograma siguiente" className={`${arrow} absolute right-3 top-1/2 hidden -translate-y-1/2 sm:grid`}>
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="flex items-center justify-center gap-4 border-t border-slate-100 py-3 sm:hidden">
        <button type="button" onClick={() => go(index - 1)} aria-label="Flujograma anterior" className={arrow}><ChevronLeft className="h-5 w-5" /></button>
        <div className="flex gap-1.5" aria-hidden="true">
          {slides.map((s, i) => (
            <span key={s.id || i} className={`h-1.5 rounded-full transition-all duration-200 ${i === index ? 'w-5 bg-slate-800' : 'w-1.5 bg-slate-300'}`} />
          ))}
        </div>
        <button type="button" onClick={() => go(index + 1)} aria-label="Flujograma siguiente" className={arrow}><ChevronRight className="h-5 w-5" /></button>
      </div>
    </div>
  );
}
