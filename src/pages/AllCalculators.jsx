import React, { Suspense, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import GlobalSearch from '@/components/search/GlobalSearch';
import useCalculatorHistory from '@/hooks/useCalculatorHistory';
import { ChevronLeft, Star } from 'lucide-react';
import { createPageUrl } from '@/utils';
import { Button } from '@/components/ui/button';
import {
  calculatorsByCategory,
  categoryIcons,
  categoryColors,
  allCalculators
} from '@/components/calculators/catalog';

// Ancla de cada temática para la fila de accesos rápidos.
const categoryAnchor = category => `cat-${category.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

const jumpToCategory = category => {
  document.getElementById(categoryAnchor(category))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

export default function AllCalculators() {
  const [searchParams, setSearchParams] = useSearchParams();
  const calcParam = searchParams.get('calc');

  const [activeCalculator, setActiveCalculator] = useState(
    allCalculators.some(calc => calc.id === calcParam) ? calcParam : null
  );

  const history = useCalculatorHistory(activeCalculator);

  // Sincronizar con el parámetro ?calc de la URL — necesario porque el
  // buscador puede navegar a AllCalculators?calc=X estando ya en esta página
  // (el componente no se remonta, así que el useState inicial no se relee).
  useEffect(() => {
    if (calcParam && allCalculators.some(c => c.id === calcParam)) {
      setActiveCalculator(calcParam);
    } else {
      setActiveCalculator(null);
    }
  }, [calcParam]);

  // Cambiar de calculadora actualiza la URL (?calc); el useEffect sincroniza el estado.
  const selectCalculator = (id) => {
    setSearchParams(prev => {
      const p = new URLSearchParams(prev);
      if (id) p.set('calc', id); else p.delete('calc');
      return p;
    });
  };

  const ActiveComponent = activeCalculator ?
    allCalculators.find(c => c.id === activeCalculator)?.component
    : null;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeCalculator]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50">
      {/* Sticky Header */}
      <div className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-slate-200">
        <div className="page-wide mx-auto px-4 py-4">
          <div className="flex items-center gap-4 mb-4">
            <Link to={createPageUrl('Home')}>
              <Button variant="ghost" size="icon" className="rounded-xl">
                <ChevronLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Herramientas</h1>
              <p className="text-sm text-slate-500">Scores, calculadoras y apoyos de decisión clínica</p>
            </div>
          </div>
          <GlobalSearch />
          {!activeCalculator && (
            <nav aria-label="Temáticas" className="-mx-4 mt-3 overflow-x-auto px-4 pb-1">
              <div className="flex min-w-max gap-2">
                {Object.entries(calculatorsByCategory).map(([category, calcs]) => {
                  const Icon = categoryIcons[category];
                  return (
                    <button key={category} type="button" onClick={() => jumpToCategory(category)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:text-blue-700">
                      {Icon && <Icon className="h-3.5 w-3.5" />}
                      {category}
                      <span className="text-slate-400">{calcs.length}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          )}
        </div>
      </div>

      <div className="page-wide mx-auto px-4 py-8">
        {activeCalculator ? (
          <div>
            <Button 
              variant="ghost" 
              onClick={() => selectCalculator(null)}
              className="mb-4"
            >
              <ChevronLeft className="h-4 w-4 mr-2" />
              Ver todas las herramientas
            </Button>
            
            <button type="button" className="mb-4 ml-3 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm" aria-pressed={history.favorites.includes(activeCalculator)} onClick={() => history.toggle(activeCalculator)}><Star className={`h-4 w-4 ${history.favorites.includes(activeCalculator) ? 'fill-amber-400 text-amber-600' : ''}`} />{history.favorites.includes(activeCalculator) ? 'Quitar de favoritos' : 'Añadir a favoritos'}</button>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Suspense fallback={<div className="flex justify-center py-16"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" /></div>}>
                {ActiveComponent && <ActiveComponent />}
              </Suspense>
            </motion.div>

            {/* Other calculators */}
            <div className="mt-8">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Otras herramientas</h3>
              <div className="grid md:grid-cols-3 gap-3">
                {Object.values(calculatorsByCategory).flat()
                  .filter(c => c.id !== activeCalculator)
                  .map((calc) => (
                    <button
                      key={calc.id}
                      onClick={() => selectCalculator(calc.id)}
                      className="p-4 bg-white rounded-xl border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all text-left"
                    >
                      <calc.icon className="h-5 w-5 text-blue-600 mb-2" />
                      <h4 className="font-medium text-slate-900 text-sm">{calc.name}</h4>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {[['Favoritos en este dispositivo', history.favorites], ['Usadas recientemente', history.recent]].map(([title, ids]) => <section key={title}><h2 className="mb-3 font-semibold text-slate-800">{title}</h2><div className="flex flex-wrap gap-2">{ids.filter(id => allCalculators.some(calc => calc.id === id)).map(id => <button key={id} onClick={() => selectCalculator(id)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-blue-700">{allCalculators.find(calc => calc.id === id).name}</button>)}{ids.length === 0 && <p className="text-sm text-slate-500">{title.startsWith('Favoritos') ? 'Abre una herramienta y pulsa la estrella para guardarla aquí.' : 'Las herramientas que abras aparecerán aquí.'}</p>}</div></section>)}
            {Object.entries(calculatorsByCategory).map(([category, calcs]) => {
              const Icon = categoryIcons[category];
              const colorClass = categoryColors[category];

              return (
                <motion.div
                  key={category}
                  id={categoryAnchor(category)}
                  className="scroll-mt-48"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`p-2 rounded-xl bg-gradient-to-br ${colorClass}`}>
                      <Icon className="h-5 w-5 text-white" />
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900">{category}</h2>
                    <span className="text-sm text-slate-500">({calcs.length})</span>
                  </div>

                  <div className="grid md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
                    {calcs.map((calc) => (
                      <button
                        key={calc.id}
                        onClick={() => selectCalculator(calc.id)}
                        className="group p-6 bg-white rounded-2xl border border-slate-100 hover:border-blue-300 hover:shadow-xl transition-all text-left"
                      >
                        <div className={`p-3 rounded-xl bg-gradient-to-br ${colorClass} w-fit mb-3`}>
                          <calc.icon className="h-6 w-6 text-white" />
                        </div>
                        <h3 className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                          {calc.name}
                        </h3>
                      </button>
                    ))}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
