import { localContentPending } from '@/lib/protocolContent';
import { getTopicProtocolStatus } from '@/lib/topicStatus';
const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Stethoscope, ArrowRight, Calculator, Sparkles, FileText } from 'lucide-react';
import { Input } from '@/components/ui/input';

import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { isHiddenClinicalTool } from '@/components/utils/hiddenContent';
import { calculatorReferences, clinicalToolCalculatorId } from '@/components/calculators/catalog';
import { filterStaticPages, staticPages } from '@/components/search/staticPages';
import { getTopicVisual } from '@/lib/topicVisuals';
import { hasSsnBadge, SSN_BADGE_LABEL } from '@/lib/topicStatus';
import { invokeLLM } from '@/lib/gemini';
import { unifySearchResults, limitSearchResults } from '@/components/search/unifySearchResults';

// ── AI search ──────────────────────────────────────────────────────────────
async function fetchAISuggestions(query, topics, calculators, pages = []) {
  const topicList = topics.map(t => `${t.name}${t.subcategory ? ' (' + t.subcategory + ')' : ''}`).join('\n');
  const calcList = calculators.map(c => c.name).join('\n');
  const pageList = pages.map(p => `${p.name} — ${p.description || ''}`).join('\n');

  const prompt = `Eres un asistente clínico hospitalario. El usuario buscó: "${query}"

Temas clínicos disponibles:
${topicList}

Calculadoras disponibles:
${calcList}

Páginas/Herramientas disponibles:
${pageList}

Devuelve un JSON array con hasta 4 elementos que sean semánticamente relevantes para la consulta del usuario, considerando sinónimos, síntomas, nombres coloquiales o términos alternativos. Solo incluye ítems que existan exactamente en las listas anteriores.

Formato: [{ "name": "nombre exacto del ítem", "reason": "por qué es relevante en 6-10 palabras" }]

Si no hay nada relevante, devuelve [].`;

  const result = await invokeLLM({
    scope: 'buscador',
    prompt,
    response_json_schema: { type: 'array' },
  });

  return Array.isArray(result) ? result : [];
}

// compact: versión baja para barras de encabezado. onActiveChange avisa cuando el buscador se abre o se cierra.
export default function GlobalSearch({ className = "", autoFocus = false, compact = false, onActiveChange, initialQuery = '', onQueryChange }) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState([]);
  const [aiResults, setAiResults] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  // Shared data cache to avoid double-fetching
  const dataCache = useRef(null);
  // Keep a ref to latest regular results for AI deduplication
  const resultsRef = useRef([]);

  async function loadData() {
    if (dataCache.current) return dataCache.current;
    const [topics, tools] = await Promise.all([
      db.entities.Topic.list(),
      db.entities.ClinicalTool.list()
    ]);
    dataCache.current = { topics: topics.filter(t => t.status !== 'draft'), tools };
    return dataCache.current;
  }

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (event.target.closest?.('[data-search-scope-toggle]')) return;
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ── Search effect ────────────────────────────────────────────────────────
  // Regular search runs at 300ms. AI only fires if exact results = 0.
  useEffect(() => {
    if (query.length < 2) {
      setResults([]);
      setAiResults([]);
      setIsAiLoading(false);
      resultsRef.current = [];
      return;
    }

    setIsLoading(true);
    setAiResults([]);
    setIsAiLoading(false);

    const timer = setTimeout(async () => {
      let exactResults = [];
      try {
        const { topics, tools } = await loadData();
        const queryLower = query.toLowerCase();

        const filteredTopics = topics.filter(t =>
          t.name?.toLowerCase().includes(queryLower) ||
          t.description?.toLowerCase().includes(queryLower) ||
          t.tags?.some(tag => tag.toLowerCase().includes(queryLower))
        ).map(t => ({ ...t, type: 'topic' }));

        const filteredTools = tools.filter(t =>
          !isHiddenClinicalTool(t) &&
          (
            t.name?.toLowerCase().includes(queryLower) ||
            t.specialty?.toLowerCase().includes(queryLower)
          )
        ).map(t => ({ ...t, type: 'tool' }));

        const filteredCalculators = calculatorReferences
          .filter(calc => calc.name.toLowerCase().includes(queryLower))
          .map(calc => ({ ...calc, type: 'calculator' }));

        const filteredPages = filterStaticPages(queryLower)
          .map(p => ({ ...p, type: 'page' }));

        exactResults = limitSearchResults(unifySearchResults([
          ...filteredTopics,
          ...filteredTools,
          ...filteredCalculators,
          ...filteredPages,
        ], calculatorReferences, clinicalToolCalculatorId));
        resultsRef.current = exactResults;
        setResults(exactResults);
      } catch (err) {
        console.error('Search error:', err);
      }
      setIsLoading(false);

      // ── AI only when no exact matches and query is meaningful ────────────
      if (exactResults.length === 0 && query.length >= 3) {
        setIsAiLoading(true);
        try {
          const { topics } = await loadData();
          const suggestions = await fetchAISuggestions(query, topics, calculatorReferences, staticPages);

          const matched = suggestions
            .filter(s => s.name)
            .map(s => {
              const topic = topics.find(t => t.name?.toLowerCase() === s.name.toLowerCase());
              const calc = calculatorReferences.find(c => c.name?.toLowerCase() === s.name.toLowerCase());
              const page = staticPages.find(p => p.name?.toLowerCase() === s.name.toLowerCase());
              if (topic) return { ...topic, type: 'topic', aiReason: s.reason };
              if (calc) return { ...calc, type: 'calculator', aiReason: s.reason };
              if (page) return { ...page, type: 'page', aiReason: s.reason };
              return null;
            })
            .filter(Boolean);

          setAiResults(unifySearchResults(matched, calculatorReferences, clinicalToolCalculatorId).slice(0, 4));
        } catch (err) {
          console.error('[AI Search] Error:', err?.message ?? err);
          setAiResults([]);
        }
        setIsAiLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const hasAnyResults = results.length > 0 || aiResults.length > 0;
  const showAiSection = !isAiLoading && aiResults.length > 0;
  const showDropdown = isOpen && query.length >= 2;
  // Avisa al abrir o cerrar; al montarse cerrado no avisa, para no plegar la barra al cambiar de alcance.
  const reportedRef = useRef(false);
  useEffect(() => {
    if (!reportedRef.current && !isOpen) return;
    reportedRef.current = true;
    onActiveChange?.(isOpen);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <Search className={`absolute top-1/2 -translate-y-1/2 text-slate-400 ${compact ? 'left-3 h-4 w-4' : 'left-4 h-5 w-5'}`} />
        <Input
          ref={inputRef}
          type="text"
          placeholder="Buscar patologías, protocolos, herramientas..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            onQueryChange?.(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => { setIsOpen(true); loadData().catch(() => {}); }}
          onBlur={() => { if (!query) setIsOpen(false); }}
          autoFocus={autoFocus}
          className={compact
            ? 'w-full h-9 pl-9 pr-9 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-colors'
            : 'w-full h-14 pl-12 pr-12 text-lg bg-white border-2 border-slate-200 rounded-2xl shadow-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all'}
        />
        {query && (
          <button
            type="button"
            aria-label="Borrar búsqueda"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery('');
              onQueryChange?.('');
              setResults([]);
              setAiResults([]);
              inputRef.current?.focus();
            }}
            className={`absolute top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 rounded-full transition-colors ${compact ? 'right-2' : 'right-4'}`}
          >
            <X className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} text-slate-400`} />
          </button>
        )}
      </div>

      <AnimatePresence>
        {showDropdown && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50"
          >
            <div className="max-h-[32rem] overflow-y-auto">

              {/* ── Regular results ─────────────────────────────────── */}
              {isLoading ? (
                <div className="p-6 text-center text-slate-500">
                  <div className="animate-spin h-6 w-6 border-2 border-blue-500 border-t-transparent rounded-full mx-auto mb-2"></div>
                  Buscando...
                </div>
              ) : results.length > 0 ? (
                results.map((item) => (
                  <ResultRow key={`${item.type}-${item.id}`} item={item} onClose={() => { setIsOpen(false); setQuery(''); }} />
                ))
              ) : null}

              {/* ── AI section ──────────────────────────────────────── */}
              {(isAiLoading || showAiSection) && (
                <div className={results.length > 0 ? 'border-t border-slate-100' : ''}>
                  {/* Header */}
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-violet-50 to-purple-50">
                    <div className="p-1 bg-violet-100 rounded-lg">
                      <Sparkles className="h-3.5 w-3.5 text-violet-600" />
                    </div>
                    <span className="text-xs font-semibold text-violet-700 uppercase tracking-wider">
                      Resultados relacionados · IA
                    </span>
                    {isAiLoading && (
                      <div className="ml-auto animate-spin h-3.5 w-3.5 border-2 border-violet-400 border-t-transparent rounded-full" />
                    )}
                  </div>

                  {/* AI rows */}
                  {showAiSection && aiResults.map((item) => (
                    <ResultRow
                      key={`ai-${item.type}-${item.id}`}
                      item={item}
                      aiReason={item.aiReason}
                      onClose={() => { setIsOpen(false); setQuery(''); }}
                    />
                  ))}
                </div>
              )}

              {/* Empty state when AI also has nothing */}
              {!isLoading && !isAiLoading && !hasAnyResults && (
                <div className="p-6 text-center text-slate-500">
                  No se encontraron resultados para "{query}"
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ResultRow({ item, aiReason, onClose, onNavigate }) {
  const topicVisual = item.type === 'topic' ? getTopicVisual(item) : null;
  const TopicIcon = topicVisual?.icon;

  const dest = createPageUrl(
    item.type === 'topic'
      ? `TopicDetail?id=${item.id}`
      : item.type === 'calculator'
        ? `AllCalculators?calc=${item.id}`
        : item.type === 'page'
          ? item.page
          : `ClinicalTools?tool=${item.id}`
  );

  return (
    <Link
      to={dest}
      onClick={() => { onClose(); }}
      className="flex items-center gap-4 p-4 hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-0"
    >
      <div className={`p-2 rounded-xl flex-shrink-0 ${
        item.type === 'topic'
          ? `${topicVisual.bg} ring-1 ${topicVisual.ring}`
          : item.type === 'calculator'
            ? 'bg-purple-100'
            : item.type === 'page'
              ? 'bg-blue-100'
              : 'bg-emerald-100'
      }`}>
        {item.type === 'topic' ? (
          <TopicIcon className={`h-5 w-5 ${topicVisual.text}`} />
        ) : item.type === 'calculator' ? (
          <Calculator className="h-5 w-5 text-purple-600" />
        ) : item.type === 'page' ? (
          <FileText className="h-5 w-5 text-blue-600" />
        ) : (
          <Stethoscope className="h-5 w-5 text-emerald-600" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-slate-900 truncate">{item.name}</p>
        <p className="text-sm text-slate-500 truncate">
          {aiReason
            ? aiReason
            : item.type === 'topic'
              ? item.subcategory || 'Patología'
              : item.type === 'calculator'
                ? 'Herramienta'
                : item.type === 'page'
                  ? item.description || 'Página'
                  : item.specialty}
        </p>
      </div>
      {localContentPending(item) && <span className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">Contenido local pendiente</span>}
      {getTopicProtocolStatus(item) === 'local' && (
        <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded-full flex-shrink-0">
          Protocolo Local
        </span>
      )}
      {item.type === 'topic' && (item.tipo_contenido || []).includes('flujo_local') && (
        <span className="px-2 py-1 text-xs font-medium bg-sky-100 text-sky-700 rounded-full flex-shrink-0">
          Flujo local
        </span>
      )}
      {item.type === 'topic' && hasSsnBadge(item) && (
        <span className="px-2 py-1 text-xs font-medium bg-cyan-50 text-cyan-700 rounded-full flex-shrink-0">
          {SSN_BADGE_LABEL}
        </span>
      )}
      <ArrowRight className="h-4 w-4 text-slate-400 flex-shrink-0" />
    </Link>
  );
}
