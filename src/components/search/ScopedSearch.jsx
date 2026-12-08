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
    <div className={`flex gap-2 ${compact ? 'items-center' : 'flex-col items-stretch'} ${className}`}>
      {showScopes && (
        <div role="radiogroup" aria-label="Dónde buscar" className={`flex flex-none rounded-xl bg-slate-100 p-0.5 ${compact ? 'h-9' : 'h-10 self-start'}`}>
          {SCOPES.map(s => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={scope === s.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(s.id)}
              className={`whitespace-nowrap rounded-[10px] px-2.5 text-[13px] font-semibold transition-colors duration-150 ${scope === s.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      {scope === 'documento'
        ? <DocumentSearch key="documento" blocks={blocks} {...shared} />
        : <GlobalSearch key="pagina" {...shared} />}
    </div>
  );
}
