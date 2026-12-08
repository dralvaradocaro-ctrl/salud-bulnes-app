import { useState } from 'react';

/**
 * Mapa simulado (esquemático) de un servicio de hospitalización para orientar
 * la ubicación física de pacientes según nivel de riesgo.
 *
 * Bloque: { type: 'ward_map', title, description, levels?: [...], rooms?: [...] }
 * - levels: [{ id, label, color, ubicacion, vigilancia }]
 * - rooms:  [{ id, label, side: 'left'|'right', row, rows?, kind?, fit: [levelId], note }]
 * Si no vienen, se usa un esquema por defecto (servicio con pasillo central).
 */

const DEFAULT_LEVELS = [
  { id: 'bajo', label: 'Riesgo bajo', color: 'green', ubicacion: 'Cama estándar del servicio.', vigilancia: 'Supervisión habitual de enfermería.' },
  { id: 'moderado', label: 'Riesgo moderado', color: 'amber', ubicacion: 'Cerca de la estación de enfermería; evitar extremos de pasillo y compartir con pacientes frágiles.', vigilancia: 'Control de enfermería cada 6 h o según indicación.' },
  { id: 'alto', label: 'Riesgo alto', color: 'red', ubicacion: 'Visibilidad directa y continua desde la estación, sin objetos de riesgo, próxima a salida controlada.', vigilancia: 'Cada 2–4 h; 1:1 continua mientras se gestiona traslado a HCHM.' },
  { id: 'fuga', label: 'Riesgo de fuga', color: 'violet', ubicacion: 'Lejos de puertas de salida y vías de escape.', vigilancia: 'Aumentar frecuencia de rondas; informar a seguridad.' },
];

// Grilla: 6 filas por lado; la estación ocupa filas 2-3 del lado izquierdo.
const DEFAULT_ROOMS = [
  { id: 'r1', label: 'Hab. junto a salida', side: 'left', row: 0, fit: ['bajo'], note: 'Junto a la salida: evitar en riesgo de fuga.' },
  { id: 'r2', label: 'Hab. junto a salida', side: 'right', row: 0, fit: ['bajo'], note: 'Junto a la salida: evitar en riesgo de fuga.' },
  { id: 'r3', label: 'Hab. próxima', side: 'left', row: 1, fit: ['bajo', 'moderado'], note: 'Contigua a la estación.' },
  { id: 'r4', label: 'Hab. próxima', side: 'right', row: 1, fit: ['bajo', 'moderado', 'fuga'], note: 'Cercana a la estación, lejos de la salida.' },
  { id: 'st', label: 'Estación de enfermería', side: 'left', row: 2, rows: 2, kind: 'station' },
  { id: 'r5', label: 'Hab. frente a estación', side: 'right', row: 2, fit: ['moderado', 'alto', 'fuga'], note: 'Visibilidad directa y continua.' },
  { id: 'r6', label: 'Hab. frente a estación', side: 'right', row: 3, fit: ['moderado', 'alto', 'fuga'], note: 'Visibilidad directa y continua.' },
  { id: 'wc', label: 'Baño asistido', side: 'left', row: 4, kind: 'bath' },
  { id: 'r7', label: 'Hab. intermedia', side: 'right', row: 4, fit: ['bajo', 'moderado', 'fuga'], note: 'Cerca de estación y baño asistido.' },
  { id: 'r8', label: 'Extremo de pasillo', side: 'left', row: 5, fit: ['bajo'], note: 'Extremo con baja supervisión: solo riesgo bajo.' },
  { id: 'r9', label: 'Extremo de pasillo', side: 'right', row: 5, fit: ['bajo'], note: 'Extremo con baja supervisión: solo riesgo bajo.' },
];

const PALETTE = {
  green:  { fill: '#dcfce7', stroke: '#16a34a', text: '#14532d', chip: 'bg-emerald-600', soft: 'border-emerald-200 bg-emerald-50 text-emerald-900' },
  amber:  { fill: '#fef3c7', stroke: '#d97706', text: '#78350f', chip: 'bg-amber-500', soft: 'border-amber-200 bg-amber-50 text-amber-900' },
  red:    { fill: '#fee2e2', stroke: '#dc2626', text: '#7f1d1d', chip: 'bg-red-600', soft: 'border-red-200 bg-red-50 text-red-900' },
  violet: { fill: '#ede9fe', stroke: '#7c3aed', text: '#4c1d95', chip: 'bg-violet-600', soft: 'border-violet-200 bg-violet-50 text-violet-900' },
};

const W = 360;
const TOP = 46;
const ROW_H = 82;
const GAP = 6;
const SIDE_W = 128;
const CORRIDOR_X = 10 + SIDE_W + 8;
const CORRIDOR_W = W - 2 * (10 + SIDE_W + 8);

function roomRect(room) {
  const rows = room.rows || 1;
  const x = room.side === 'left' ? 10 : W - 10 - SIDE_W;
  const y = TOP + room.row * ROW_H;
  return { x, y, w: SIDE_W, h: rows * ROW_H - GAP };
}

function wrap(label, max = 16) {
  const words = String(label).split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; }
    else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

export default function WardMapBlock({ block }) {
  const levels = block.levels?.length ? block.levels : DEFAULT_LEVELS;
  const rooms = block.rooms?.length ? block.rooms : DEFAULT_ROOMS;
  const [active, setActive] = useState(levels[0]?.id);
  const level = levels.find((l) => l.id === active) || levels[0];
  const pal = PALETTE[level?.color] || PALETTE.green;
  const rowsTotal = Math.max(...rooms.map((r) => r.row + (r.rows || 1)));
  const H = TOP + rowsTotal * ROW_H + 30;
  const station = rooms.find((r) => r.kind === 'station');
  const stationRect = station ? roomRect(station) : null;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 bg-slate-50 px-5 py-3.5">
        <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-slate-600">{block.title || 'Mapa de ubicación'}</h3>
        {block.description && <p className="mt-0.5 text-xs text-slate-500">{block.description}</p>}
      </div>

      <div className="flex flex-wrap gap-2 px-4 pt-4" role="tablist" aria-label="Nivel de riesgo">
        {levels.map((l) => {
          const p = PALETTE[l.color] || PALETTE.green;
          const on = l.id === active;
          return (
            <button
              key={l.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setActive(l.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${on ? `${p.chip} border-transparent text-white shadow-sm` : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              <span className={`h-2 w-2 rounded-full ${on ? 'bg-white' : p.chip}`} />
              {l.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 p-4 md:grid-cols-[minmax(0,380px)_1fr] md:items-start">
        <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-[380px]" role="img" aria-label={`Esquema del servicio: ubicaciones adecuadas para ${level?.label}`}>
          <defs>
            <pattern id="wm-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" stroke="#cbd5e1" strokeWidth="2" />
            </pattern>
            <linearGradient id="wm-view" x1="0" x2="1">
              <stop offset="0" stopColor="#3b82f6" stopOpacity="0.22" />
              <stop offset="1" stopColor="#3b82f6" stopOpacity="0.04" />
            </linearGradient>
          </defs>

          {/* Salida */}
          <rect x={CORRIDOR_X} y={8} width={CORRIDOR_W} height={28} rx={8} fill="#fff7ed" stroke="#fb923c" strokeDasharray="4 3" />
          <text x={W / 2} y={26} textAnchor="middle" fontSize="11" fontWeight="700" fill="#9a3412">SALIDA</text>

          {/* Pasillo */}
          <rect x={CORRIDOR_X} y={TOP - 4} width={CORRIDOR_W} height={rowsTotal * ROW_H} rx={6} fill="#f8fafc" stroke="#e2e8f0" />
          <text x={W / 2} y={TOP + (rowsTotal * ROW_H) / 2} textAnchor="middle" fontSize="10" fill="#94a3b8" letterSpacing="3" transform={`rotate(-90 ${W / 2} ${TOP + (rowsTotal * ROW_H) / 2})`}>PASILLO</text>

          {/* Campo visual desde la estación */}
          {stationRect && (
            <polygon
              points={`${stationRect.x + stationRect.w},${stationRect.y + 8} ${W - 10 - SIDE_W},${stationRect.y - 6} ${W - 10 - SIDE_W},${stationRect.y + stationRect.h + 6} ${stationRect.x + stationRect.w},${stationRect.y + stationRect.h - 8}`}
              fill="url(#wm-view)"
            />
          )}

          {rooms.map((room) => {
            const r = roomRect(room);
            const lines = wrap(room.label);
            if (room.kind === 'station' || room.kind === 'bath') {
              const isSt = room.kind === 'station';
              return (
                <g key={room.id}>
                  <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={12} fill={isSt ? '#1e3a8a' : '#e0f2fe'} stroke={isSt ? '#1e3a8a' : '#38bdf8'} />
                  {lines.map((ln, i) => (
                    <text key={i} x={r.x + r.w / 2} y={r.y + r.h / 2 + (i - (lines.length - 1) / 2) * 14 + 4} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={isSt ? '#fff' : '#075985'}>{ln}</text>
                  ))}
                </g>
              );
            }
            const ok = room.fit?.includes(level?.id);
            return (
              <g key={room.id} style={{ transition: 'opacity 200ms' }} opacity={ok ? 1 : 0.55}>
                <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={12} fill={ok ? pal.fill : 'url(#wm-hatch)'} stroke={ok ? pal.stroke : '#cbd5e1'} strokeWidth={ok ? 2 : 1} />
                {/* cama */}
                <rect x={r.x + 10} y={r.y + 10} width={22} height={34} rx={4} fill="#fff" stroke={ok ? pal.stroke : '#94a3b8'} />
                <rect x={r.x + 13} y={r.y + 13} width={16} height={7} rx={2} fill={ok ? pal.stroke : '#cbd5e1'} opacity="0.5" />
                {lines.map((ln, i) => (
                  <text key={i} x={r.x + 40} y={r.y + 24 + i * 13} fontSize="11" fontWeight="600" fill={ok ? pal.text : '#64748b'}>{ln}</text>
                ))}
                <text x={r.x + 10} y={r.y + r.h - 10} fontSize="10" fontWeight="700" fill={ok ? pal.stroke : '#94a3b8'}>{ok ? '✓ Adecuada' : '✕ Evitar'}</text>
              </g>
            );
          })}

          <text x={W / 2} y={H - 10} textAnchor="middle" fontSize="9.5" fill="#94a3b8">Esquema referencial · no corresponde a plano arquitectónico</text>
        </svg>

        <div className="space-y-3">
          {level && (
            <div className={`rounded-xl border p-4 ${pal.soft}`}>
              <p className="text-xs font-bold uppercase tracking-wide opacity-80">{level.label}</p>
              <p className="mt-2 text-sm"><span className="font-semibold">Ubicación: </span>{level.ubicacion}</p>
              <p className="mt-1.5 text-sm"><span className="font-semibold">Vigilancia: </span>{level.vigilancia}</p>
            </div>
          )}
          <ul className="space-y-1.5 text-xs text-slate-600">
            <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-blue-900" /> Estación de enfermería (campo visual en azul)</li>
            <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-sky-400 bg-sky-100" /> Baño asistido</li>
            <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-dashed border-orange-400 bg-orange-50" /> Salida / vía de escape</li>
            <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-slate-300 bg-[repeating-linear-gradient(45deg,#e2e8f0_0_2px,transparent_2px_5px)]" /> No adecuada para el nivel seleccionado</li>
          </ul>
          {block.footnote && <p className="text-xs leading-relaxed text-slate-500">{block.footnote}</p>}
        </div>
      </div>
    </div>
  );
}
