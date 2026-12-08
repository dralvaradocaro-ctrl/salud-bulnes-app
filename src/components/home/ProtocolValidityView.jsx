import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { createPageUrl } from '@/utils';
import { getProtocolValidityStatus, parseSpanishDate } from '@/lib/protocolUtils';

// Vigencia de los protocolos locales: resumen por estado, curva de vigentes en
// el tiempo (si ninguno se renovara) y lista ordenada por fecha de vencimiento.

const STATUS = {
  vencido: { label: 'Vencidos', short: 'Vencido', dot: 'bg-red-600', chip: 'bg-red-50 text-red-800', ring: 'ring-red-600' },
  proximo: { label: 'Por vencer', short: 'Por vencer', dot: 'bg-amber-500', chip: 'bg-amber-50 text-amber-900', ring: 'ring-amber-500' },
  vigente: { label: 'Vigentes', short: 'Vigente', dot: 'bg-green-600', chip: 'bg-green-50 text-green-800', ring: 'ring-green-600' },
  sin: { label: 'Sin fecha', short: 'Sin fecha', dot: 'bg-slate-400', chip: 'bg-slate-100 text-slate-700', ring: 'ring-slate-400' },
};
const ORDER = ['vencido', 'proximo', 'vigente', 'sin'];
const SELECTOR = [{ id: 'todos', label: 'Todos' }, ...ORDER.map(id => ({ id, label: STATUS[id].label }))];

const monthsBetween = (a, b) => (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());

function relative(expiry, now) {
  const m = monthsBetween(now, expiry);
  if (expiry < now) {
    const ago = Math.max(1, -m);
    return `venció hace ${ago} ${ago === 1 ? 'mes' : 'meses'}`;
  }
  if (m < 1) return 'vence este mes';
  if (m < 24) return `vence en ${m} ${m === 1 ? 'mes' : 'meses'}`;
  return `vence en ${Math.floor(m / 12)} años`;
}

// Curva escalonada: cuántos protocolos con fecha siguen vigentes mes a mes.
function ValidityChart({ items, now }) {
  const dated = items.filter(i => i.expiry);
  if (dated.length === 0) return null;
  const last = dated.reduce((d, i) => (i.expiry > d ? i.expiry : d), now);
  const months = Math.max(12, monthsBetween(now, last) + 3);
  const points = [];
  for (let k = 0; k <= months; k++) {
    const t = new Date(now.getFullYear(), now.getMonth() + k, 1);
    points.push({ k, t, v: dated.filter(i => i.expiry >= t).length });
  }
  const W = 320, H = 120, padL = 26, padB = 18, padT = 10;
  const maxV = Math.max(...points.map(p => p.v), 1);
  const x = k => padL + (k / months) * (W - padL - 6);
  const y = v => padT + (1 - v / maxV) * (H - padT - padB);
  let d = `M${x(0)},${y(points[0].v)}`;
  for (let i = 1; i < points.length; i++) d += ` H${x(points[i].k)} V${y(points[i].v)}`;
  const area = `${d} V${y(0)} H${x(0)} Z`;
  const years = [];
  for (let yr = now.getFullYear() + 1; yr <= last.getFullYear() + 1; yr++) {
    const k = monthsBetween(now, new Date(yr, 0, 1));
    if (k > 0 && k <= months) years.push({ yr, k });
  }
  const sixK = 6;

  return (
    <figure className="rounded-2xl border border-slate-200 bg-white p-3">
      <figcaption className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold text-slate-800">Vigentes en el tiempo</span>
        <span className="text-[11px] text-slate-500">si ninguno se renueva</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Hoy hay ${points[0].v} protocolos con fecha vigentes; la curva muestra cuántos seguirían vigentes cada mes si no se renuevan.`}>
        <rect x={x(0)} y={padT} width={x(sixK) - x(0)} height={H - padT - padB} className="fill-amber-100/70" />
        {[0, Math.round(maxV / 2), maxV].map(v => (
          <g key={v}>
            <line x1={padL} x2={W - 6} y1={y(v)} y2={y(v)} className="stroke-slate-100" strokeWidth="1" />
            <text x={padL - 5} y={y(v) + 3} textAnchor="end" className="fill-slate-400 text-[8px] [font-variant-numeric:tabular-nums]">{v}</text>
          </g>
        ))}
        <path d={area} className="fill-green-600/10" />
        <path d={d} fill="none" className="stroke-green-700" strokeWidth="1.6" strokeLinejoin="round" />
        {years.map(({ yr, k }) => (
          <g key={yr}>
            <line x1={x(k)} x2={x(k)} y1={H - padB} y2={H - padB + 3} className="stroke-slate-300" />
            <text x={x(k)} y={H - 5} textAnchor="middle" className="fill-slate-500 text-[8px]">{yr}</text>
          </g>
        ))}
        <circle cx={x(0)} cy={y(points[0].v)} r="2.6" className="fill-green-700" />
        <text x={x(0) + 5} y={y(points[0].v) + 16} className="fill-slate-700 text-[8px] font-semibold">hoy · {points[0].v}</text>
        <text x={x(sixK) - 2} y={H - padB - 3} textAnchor="end" className="fill-amber-700 text-[7px] font-semibold">6 meses</text>
      </svg>
    </figure>
  );
}

export default function ProtocolValidityView({ topics = [], matches, onNavigate }) {
  const [selected, setSelected] = useState('todos');
  const now = useMemo(() => new Date(), []);

  const items = useMemo(() => topics.map(t => {
    const expiry = parseSpanishDate(t.protocol_validity);
    return { ...t, expiry, status: getProtocolValidityStatus(t.protocol_validity) || 'sin' };
  }), [topics]);

  const counts = useMemo(() => {
    const c = { vencido: 0, proximo: 0, vigente: 0, sin: 0 };
    for (const i of items) c[i.status] += 1;
    return c;
  }, [items]);

  const list = useMemo(() => {
    return items
      .filter(i => selected === 'todos' || i.status === selected)
      .filter(i => !matches || matches(i))
      .sort((a, b) => {
        if (!a.expiry && !b.expiry) return (a.name || '').localeCompare(b.name || '', 'es');
        if (!a.expiry) return 1;
        if (!b.expiry) return -1;
        return a.expiry - b.expiry;
      });
  }, [items, selected, matches]);

  const alertCount = counts.vencido + counts.proximo;
  const total = items.length;

  return (
    <div className="space-y-4">
      {/* Aviso */}
      <div className={`rounded-2xl px-4 py-3 ${alertCount ? 'bg-amber-50 text-amber-950' : 'bg-green-50 text-green-950'}`} role="status">
        <p className="text-[15px] font-semibold leading-snug">
          {counts.vigente} de {total} protocolos locales están vigentes.
        </p>
        <p className="mt-0.5 text-[13px] leading-snug opacity-80">
          {alertCount
            ? `${counts.vencido ? `${counts.vencido} vencido${counts.vencido > 1 ? 's' : ''}` : ''}${counts.vencido && counts.proximo ? ' y ' : ''}${counts.proximo ? `${counts.proximo} por vencer en los próximos 6 meses` : ''}${counts.sin ? `; ${counts.sin} sin fecha de vigencia registrada` : ''}.`
            : counts.sin ? `${counts.sin} sin fecha de vigencia registrada.` : 'Ninguno vence en los próximos 6 meses.'}
        </p>
        {/* Barra proporcional por estado */}
        <div className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-white/70" aria-hidden="true">
          {ORDER.map(s => counts[s] > 0 && (
            <span key={s} className={STATUS[s].dot} style={{ width: `${(counts[s] / Math.max(total, 1)) * 100}%` }} />
          ))}
        </div>
      </div>

      <ValidityChart items={items} now={now} />

      {/* Selector */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Estado de vigencia">
        {SELECTOR.map(s => {
          const active = selected === s.id;
          const n = s.id === 'todos' ? total : counts[s.id];
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelected(s.id)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors ${active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
            >
              {s.id !== 'todos' && <span aria-hidden="true" className={`h-2 w-2 rounded-full ${STATUS[s.id].dot}`} />}
              {s.label}
              <span className={`[font-variant-numeric:tabular-nums] ${active ? 'text-white/70' : 'text-slate-500'}`}>{n}</span>
            </button>
          );
        })}
      </div>

      {/* Lista por fecha de vencimiento */}
      {list.length === 0 ? (
        <p className="px-2 py-6 text-center text-sm text-slate-500">Sin protocolos en este estado.</p>
      ) : (
        <ul className="-mx-1">
          {list.map(t => {
            const st = STATUS[t.status];
            return (
              <li key={t.id}>
                <Link
                  to={createPageUrl(`TopicDetail?id=${t.id}`)}
                  onClick={onNavigate}
                  className="group flex min-h-[48px] items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-100"
                >
                  <span aria-hidden="true" className={`h-2 w-2 flex-none rounded-full ${st.dot}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium leading-snug text-slate-800">{t.name}</span>
                    <span className="block text-xs text-slate-500">
                      {[t.protocol_code, t.expiry ? `hasta ${t.protocol_validity.toLowerCase()} · ${relative(t.expiry, now)}` : 'sin fecha de vigencia'].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className={`hidden flex-none rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline ${st.chip}`}>{st.short}</span>
                  <ChevronRight className="h-4 w-4 flex-none text-slate-300 group-hover:text-slate-500" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
