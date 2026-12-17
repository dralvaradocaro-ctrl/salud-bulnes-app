import React, { useState } from 'react';
import GlobalSearch from './GlobalSearch';
import DocumentSearch from './DocumentSearch';

const SCOPES = [
  { id: 'documento', label: 'Documento' },
  { id: 'pagina', label: 'Toda la página' },
];

// Buscador con selector de alcance: dentro del documento abierto o en toda la página.
// compact: el selector solo aparece mientras el buscador está activo (barra superior).
export default function ScopedSearch({ blocks = [], compact = false, className = '', onActiveChange }) {
  const [scope, setScope] = useState('documento');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(false);
  const [switched, setSwitched] = useState(false);

  const report = (value) => { setActive(value); onActiveChange?.(value); };
  const choose = (id) => {
    if (id === scope) return;
    setSwitched(true);
    setScope(id);
  };
  const showScopes = !compact || active;
  const shared = { compact, initialQuery: query, onQueryChange: setQuery, onActiveChange: report, autoFocus: switched, className: compact ? 'min-w-0 flex-1' : 'w-full' };

  return (
    <div className={`flex ${compact ? 'items-center' : 'flex-col items-stretch gap-2'} ${className}`}>
      <div
        role="radiogroup"
        aria-label="Dónde buscar"
        data-search-scope-toggle=""
        aria-hidden={!showScopes || undefined}
        className={`flex flex-none overflow-hidden rounded-xl bg-slate-100 transition-[max-width,opacity,padding,margin] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
          compact
            ? showScopes
              ? 'mr-2 h-9 max-w-[220px] p-0.5 opacity-100'
              : 'pointer-events-none mr-0 h-9 max-w-0 p-0 opacity-0'
            : 'h-10 self-start p-0.5'
        }`}
      >
        {SCOPES.map(s => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={scope === s.id}
            tabIndex={showScopes ? undefined : -1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(s.id)}
            className={`whitespace-nowrap rounded-[10px] px-2.5 text-[13px] font-semibold transition-colors duration-150 ${scope === s.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      {scope === 'documento'
        ? <DocumentSearch key="documento" blocks={blocks} {...shared} />
        : <GlobalSearch key="pagina" {...shared} />}
    </div>
  );
}
