import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { GOTO_BLOCK_EVENT, buildDocIndex, clearDocHighlights, humanizeTab, searchDocIndex } from '@/lib/docSearch';

// Busca dentro del protocolo abierto (todas sus pestañas). Al elegir un resultado se abre
// la pestaña correspondiente y se resaltan las coincidencias en el texto.
export default function DocumentSearch({ blocks = [], className = '', compact = false, autoFocus = false, initialQuery = '', onQueryChange, onActiveChange }) {
  const [query, setQuery] = useState(initialQuery);
  const [isOpen, setIsOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const index = useMemo(() => buildDocIndex(blocks), [blocks]);
  const rows = useMemo(() => searchDocIndex(index, query), [index, query]);
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  // Avisa al abrir o cerrar; al montarse cerrado no avisa, para no plegar la barra al cambiar de alcance.
  const reportedRef = useRef(false);
  useEffect(() => {
    if (!reportedRef.current && !isOpen) return;
    reportedRef.current = true;
    onActiveChange?.(isOpen);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setCursor(0); }, [query]);
  useEffect(() => {
    const onDown = (e) => {
      if (e.target.closest?.('[data-search-scope-toggle]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const update = (value) => { setQuery(value); onQueryChange?.(value); if (!value) clearDocHighlights(); };
  const go = (row) => {
    window.dispatchEvent(new CustomEvent(GOTO_BLOCK_EVENT, { detail: { block: row.entry.block, query } }));
    setIsOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { setIsOpen(false); inputRef.current?.blur(); return; }
    if (!rows.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setCursor(c => Math.min(rows.length - 1, c + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setCursor(c => Math.max(0, c - 1)); }
    if (e.key === 'Enter') { e.preventDefault(); go(rows[cursor] || rows[0]); }
  };

  const showDropdown = isOpen && query.trim().length >= 2;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <Search className={`absolute top-1/2 -translate-y-1/2 text-slate-400 ${compact ? 'left-3 h-4 w-4' : 'left-4 h-5 w-5'}`} aria-hidden="true" />
        <Input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls="doc-search-results"
          aria-label="Buscar en este documento"
          placeholder="Buscar en este documento…"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => { update(e.target.value); setIsOpen(true); }}
          onFocus={() => setIsOpen(true)}
          onBlur={() => { if (!query) setIsOpen(false); }}
          onKeyDown={onKeyDown}
          className={compact
            ? 'h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-9 text-sm transition-colors focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 [&::-webkit-search-cancel-button]:hidden'
            : 'h-14 w-full rounded-2xl border-2 border-slate-200 bg-white pl-12 pr-12 text-lg shadow-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100 [&::-webkit-search-cancel-button]:hidden'}
        />
        {query && (
          <button
            type="button"
            aria-label="Borrar búsqueda"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => { update(''); inputRef.current?.focus(); }}
            className={`absolute top-1/2 -translate-y-1/2 rounded-full p-1 hover:bg-slate-100 ${compact ? 'right-2' : 'right-4'}`}
          >
            <X className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} text-slate-400`} />
          </button>
        )}
      </div>

      {showDropdown && (
        <div id="doc-search-results" className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <p className="border-b border-slate-100 px-4 py-2 text-xs font-semibold text-slate-500 [font-variant-numeric:tabular-nums]">
            {rows.length ? `${total} ${total === 1 ? 'coincidencia' : 'coincidencias'} en ${rows.length} ${rows.length === 1 ? 'sección' : 'secciones'}` : 'Sin coincidencias en este documento'}
          </p>
          {rows.length > 0 && (
            <ul role="listbox" className="max-h-[28rem] overflow-y-auto">
              {rows.map((row, i) => {
                const { block } = row.entry;
                const where = [humanizeTab(block.tab), humanizeTab(block.subtab)].filter(Boolean).join(' › ');
                return (
                  <li key={`${row.entry.index}`} role="option" aria-selected={i === cursor}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setCursor(i)}
                      onClick={() => go(row)}
                      className={`block w-full border-b border-slate-100 px-4 py-2.5 text-left last:border-0 ${i === cursor ? 'bg-slate-50' : ''}`}
                    >
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 truncate text-sm font-semibold text-slate-900">{block.title || where || 'Sección'}</span>
                        <span className="flex-none text-xs text-slate-500 [font-variant-numeric:tabular-nums]">{where && block.title ? where : ''}{row.count > 1 ? ` · ${row.count}` : ''}</span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-slate-600">
                        {row.before}<mark className="rounded bg-amber-200 px-0.5 text-slate-900">{row.match}</mark>{row.after}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
