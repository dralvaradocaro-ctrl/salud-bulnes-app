import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ChevronRight, CheckCircle2 } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { createPageUrl } from '@/utils';
import ProtocolValidityView from './ProtocolValidityView';
import { isLocalFlow } from '@/lib/topicStatus';

const FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'local', label: 'Protocolos locales' },
  { id: 'flujo', label: 'Flujos locales' },
];

const normalize = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Índice de temas de la portada: lo abren las tarjetas "Temas" y "Protocolos locales".
// Agrupa por categoría, filtra por protocolo local y busca por nombre o código.
export default function TopicIndexSheet({ open, onOpenChange, filter, onFilterChange, topics = [], categories = [] }) {
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const q = normalize(query.trim());
    const visible = topics.filter(t =>
      (filter !== 'local' || (t.has_local_protocol && !isLocalFlow(t))) &&
      (filter !== 'flujo' || isLocalFlow(t)) &&
      (!q || normalize(`${t.name || ''} ${t.protocol_code || ''} ${t.subcategory || ''}`).includes(q))
    );
    const byCategory = new Map();
    for (const t of visible) {
      if (!byCategory.has(t.category_id)) byCategory.set(t.category_id, []);
      byCategory.get(t.category_id).push(t);
    }
    const ordered = categories
      .filter(c => byCategory.has(c.id))
      .map(c => ({ id: c.id, name: c.name, topics: byCategory.get(c.id) }));
    const known = new Set(categories.map(c => c.id));
    const orphans = visible.filter(t => !known.has(t.category_id));
    if (orphans.length) ordered.push({ id: 'otros', name: 'Otros', topics: orphans });
    for (const g of ordered) g.topics.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'es'));
    return ordered;
  }, [topics, categories, filter, query]);

  const localTopics = useMemo(() => topics.filter(t => t.has_local_protocol && !isLocalFlow(t)), [topics]);
  const matches = useMemo(() => {
    const q = normalize(query.trim());
    return q ? t => normalize(`${t.name || ''} ${t.protocol_code || ''} ${t.subcategory || ''}`).includes(q) : null;
  }, [query]);
  const isLocal = filter === 'local';
  const total = isLocal ? localTopics.filter(t => !matches || matches(t)).length : groups.reduce((n, g) => n + g.topics.length, 0);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <SheetHeader className="space-y-3 border-b border-slate-200 p-5 text-left">
          <div>
            <SheetTitle>{filter === 'local' ? 'Protocolos locales' : filter === 'flujo' ? 'Flujos locales' : 'Todos los temas'}</SheetTitle>
            <SheetDescription>
              {filter === 'local'
                ? 'Vigencia de los protocolos propios del Hospital de Bulnes.'
                : filter === 'flujo'
                  ? 'Flujogramas operativos de derivación o seguimiento, más breves que un protocolo.'
                  : 'Temas de la guía, ordenados por categoría.'}
            </SheetDescription>
          </div>
          <div className="flex gap-1.5" role="tablist" aria-label="Filtro">
            {FILTERS.map(f => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => onFilterChange(f.id)}
                className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${filter === f.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <label className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-blue-400">
            <Search className="h-4 w-4 flex-none text-slate-400" aria-hidden="true" />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Filtrar por nombre o código"
              className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
            <span className="flex-none text-xs font-semibold text-slate-500 [font-variant-numeric:tabular-nums]">{total}</span>
          </label>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-3 py-3">
          {isLocal ? (
            <div className="px-1"><ProtocolValidityView topics={localTopics} matches={matches} onNavigate={() => onOpenChange(false)} /></div>
          ) : (<>
          {groups.length === 0 && <p className="px-2 py-8 text-center text-sm text-slate-500">Sin resultados.</p>}
          {groups.map(g => (
            <section key={g.id} className="mb-4">
              <h3 className="sticky top-0 z-10 bg-white/95 px-2 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 backdrop-blur">
                {g.name} <span className="font-semibold text-slate-400">· {g.topics.length}</span>
              </h3>
              <ul>
                {g.topics.map(t => (
                  <li key={t.id}>
                    <Link
                      to={createPageUrl(`TopicDetail?id=${t.id}`)}
                      onClick={() => onOpenChange(false)}
                      className="group flex min-h-[44px] items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-100"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium leading-snug text-slate-800">{t.name}</span>
                        {(t.protocol_code || t.subcategory) && (
                          <span className="block text-xs text-slate-500">{[t.protocol_code, t.subcategory].filter(Boolean).join(' · ')}</span>
                        )}
                      </span>
                      {t.has_local_protocol && !isLocalFlow(t) && filter === 'todos' && (
                        <CheckCircle2 className="h-4 w-4 flex-none text-green-600" aria-label="Con protocolo local" />
                      )}
                      <ChevronRight className="h-4 w-4 flex-none text-slate-300 group-hover:text-slate-500" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          </>)}
        </div>
      </SheetContent>
    </Sheet>
  );
}
