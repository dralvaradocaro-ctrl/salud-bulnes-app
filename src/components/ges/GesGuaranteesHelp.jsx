import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, ShieldCheck, Clock, Wallet, BadgeCheck, ChevronRight } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from '@/components/ui/sheet';
import { extractGuaranteeStages } from '@/lib/guarantees';
import { createPageUrl } from '@/utils';

// Ayuda de la categoría GES: qué son las garantías y cómo se leen los plazos.
// Los ejemplos se toman de los temas cargados, así siguen al día con el decreto vigente.

const GUARANTEES = [
  { icon: ShieldCheck, title: 'Acceso', text: 'Toda persona de FONASA o Isapre con el problema de salud y que cumple los criterios del decreto tiene derecho a la atención.' },
  { icon: Clock, title: 'Oportunidad', text: 'Plazos máximos para diagnóstico, tratamiento y seguimiento. Es la garantía que más se ve en esta guía.' },
  { icon: Wallet, title: 'Protección financiera', text: 'El copago tiene un tope fijado por ley según la previsión de la persona.' },
  { icon: BadgeCheck, title: 'Calidad', text: 'La atención la entrega un prestador acreditado y registrado en la Superintendencia de Salud.' },
];

const STAGE_TYPES = [
  { key: 'Diagnóstico', tone: 'bg-sky-100 text-sky-900', text: 'Plazo para confirmar o descartar la sospecha (exámenes, evaluación, etapificación).' },
  { key: 'Tratamiento', tone: 'bg-emerald-100 text-emerald-900', text: 'Plazo para iniciar el tratamiento o la atención con especialista.' },
  { key: 'Seguimiento', tone: 'bg-violet-100 text-violet-900', text: 'Plazo para el primer control después del tratamiento o del alta.' },
];
const toneFor = label => STAGE_TYPES.find(t => label?.startsWith(t.key))?.tone || 'bg-slate-100 text-slate-800';

// Un ejemplo por unidad de tiempo: minutos, horas, días y una cadena completa.
const EXAMPLES = [
  { match: 'Infarto agudo del miocardio', why: 'Urgencia: el plazo se cuenta en minutos.' },
  { match: 'Diabetes mellitus tipo 2', why: 'Varios plazos en un mismo problema: horas, días y meses.' },
  { match: 'Hipotiroidismo en personas de 15 años', why: 'Caso simple: una sola garantía, de tratamiento.' },
  { match: 'Cáncer de mama', why: 'Plazos encadenados: cada uno parte cuando termina el anterior.' },
];

// Resalta el plazo y el punto de partida ("desde …") dentro del texto del decreto.
function StageText({ text }) {
  const parts = text.split(/(dentro de (?:los |las )?\d+\s+\p{L}+|desde (?:la |el |los |las )?[^.,;]+)/iu);
  return (
    <>
      {parts.map((p, i) => {
        if (/^dentro de/i.test(p)) return <strong key={i} className="font-semibold text-slate-900">{p}</strong>;
        if (/^desde/i.test(p)) return <span key={i} className="rounded bg-amber-50 px-0.5 text-amber-900">{p}</span>;
        return <React.Fragment key={i}>{p}</React.Fragment>;
      })}
    </>
  );
}

// Cadena de cáncer de mama dibujada a escala: sospecha → confirmación → etapificación → tratamiento.
function ChainDiagram() {
  const steps = [
    { label: 'Sospecha', days: 45, color: 'bg-sky-400' },
    { label: 'Confirmación', days: 45, color: 'bg-sky-600' },
    { label: 'Etapificación → inicio del tratamiento', days: 30, color: 'bg-emerald-500' },
  ];
  const total = steps.reduce((n, s) => n + s.days, 0);
  return (
    <figure className="mt-3">
      <div className="flex h-7 overflow-hidden rounded-lg text-[11px] font-semibold text-white">
        {steps.map(s => (
          <div key={s.label} className={`${s.color} flex items-center justify-center border-r border-white/60 last:border-r-0`} style={{ width: `${(s.days / total) * 100}%` }}>
            {s.days} días
          </div>
        ))}
      </div>
      <div className="mt-1 flex text-[11px] text-slate-600">
        {steps.map(s => <span key={s.label} style={{ width: `${(s.days / total) * 100}%` }}>{s.label}</span>)}
      </div>
      <figcaption className="mt-2 text-[13px] leading-snug text-slate-700">
        Si cada etapa usa su plazo completo, desde la sospecha hasta el inicio del tratamiento primario pueden pasar hasta <strong>{total} días</strong>.
        El reloj de cada etapa parte cuando se cumple el hito anterior, no desde la primera consulta.
      </figcaption>
    </figure>
  );
}

export default function GesGuaranteesHelp({ topics = [] }) {
  const [open, setOpen] = useState(false);

  const examples = useMemo(() => EXAMPLES.map(ex => {
    const topic = topics.find(t => (t.name || '').startsWith(ex.match));
    if (!topic) return null;
    const stages = extractGuaranteeStages(topic).filter(s => s.description);
    return stages.length ? { ...ex, topic, stages } : null;
  }).filter(Boolean), [topics]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-sm transition-[background-color,transform] duration-150 hover:bg-slate-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <HelpCircle className="h-4 w-4 text-blue-600" aria-hidden="true" />
          ¿Cómo leer las garantías?
        </button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <SheetHeader className="border-b border-slate-200 p-5 text-left">
          <SheetTitle>Garantías GES</SheetTitle>
          <SheetDescription>
            Las Garantías Explícitas en Salud (Ley 19.966) son derechos exigibles para los problemas de salud del decreto GES.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-7 overflow-y-auto p-5">
          <section>
            <h3 className="mb-3 text-[15px] font-bold text-slate-900">Las cuatro garantías</h3>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {GUARANTEES.map(g => (
                <li key={g.title} className="rounded-xl border border-slate-200 p-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <g.icon className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    {g.title}
                  </p>
                  <p className="mt-1 text-[13px] leading-snug text-slate-600">{g.text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="mb-1 text-[15px] font-bold text-slate-900">Cómo leer un plazo de oportunidad</h3>
            <p className="mb-3 text-[13px] leading-snug text-slate-600">
              Cada plazo dice <strong className="text-slate-900">cuánto</strong> tiempo hay como máximo y{' '}
              <span className="rounded bg-amber-50 px-0.5 text-amber-900">desde qué momento</span> se cuenta. Hay tres tipos:
            </p>
            <ul className="space-y-2">
              {STAGE_TYPES.map(t => (
                <li key={t.key} className="flex items-start gap-3">
                  <span className={`mt-0.5 w-[6.5rem] flex-none rounded-full px-2 py-0.5 text-center text-xs font-semibold ${t.tone}`}>{t.key}</span>
                  <span className="text-[13px] leading-snug text-slate-700">{t.text}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-xl bg-slate-50 p-3">
              <p className="text-[13px] font-semibold text-slate-900">Ejemplo encadenado · Cáncer de mama</p>
              <ChainDiagram />
            </div>
          </section>

          {examples.length > 0 && (
            <section>
              <h3 className="mb-3 text-[15px] font-bold text-slate-900">Ejemplos de esta guía</h3>
              <ul className="space-y-3">
                {examples.map(ex => (
                  <li key={ex.topic.id} className="rounded-xl border border-slate-200">
                    <Link
                      to={createPageUrl(`TopicDetail?id=${ex.topic.id}`)}
                      onClick={() => setOpen(false)}
                      className="group flex items-start justify-between gap-3 rounded-t-xl px-3 pt-3 hover:bg-slate-50"
                    >
                      <span>
                        <span className="block text-sm font-semibold text-slate-900">{ex.topic.name}</span>
                        <span className="block text-xs text-slate-500">{ex.why}</span>
                      </span>
                      <ChevronRight className="mt-0.5 h-4 w-4 flex-none text-slate-300 group-hover:text-slate-500" aria-hidden="true" />
                    </Link>
                    <ul className="space-y-2 p-3">
                      {ex.stages.map((s, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className={`mt-0.5 w-[6.5rem] flex-none rounded-full px-2 py-0.5 text-center text-[11px] font-semibold ${toneFor(s.label)}`}>{s.label}</span>
                          <span className="text-[13px] leading-snug text-slate-700"><StageText text={s.description} /></span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-xl bg-blue-50 p-3 text-[13px] leading-snug text-blue-950">
            <p className="font-semibold">Para que la garantía corra</p>
            <p className="mt-1">
              El prestador debe informar al paciente que su problema de salud está cubierto por el GES, con la
              constancia de información firmada. Si un plazo no se cumple, la persona puede reclamar ante FONASA o
              su Isapre, que debe designarle otro prestador.
            </p>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
