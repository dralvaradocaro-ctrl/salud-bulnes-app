import { useState } from 'react';
import OrdinalScore from './OrdinalScore';

// Pauta de seguimiento telefónico de usuarios ACV (Anexo 3 del protocolo
// local HCSF Bulnes, nov 2026): 7 ítems de 1 a 3 puntos, total 7–21.
export const PAUTA_ACV_ITEMS = [
  { id: 'estado', label: '1. Autopercepción de estado general', options: [
    { value: 3, label: 'Bueno' }, { value: 2, label: 'Regular' }, { value: 1, label: 'Malo' },
  ] },
  { id: 'receta', label: '2. Receta médica', options: [
    { value: 3, label: 'Vigente' },
    { value: 2, label: 'Vigente (< 30 días)' },
    { value: 1, label: 'Vencida / sin fármacos' },
  ] },
  { id: 'adherencia', label: '3. Adherencia farmacológica', options: [
    { value: 3, label: 'Total' }, { value: 2, label: 'Parcial' }, { value: 1, label: 'Indiferente / no recuerda' },
  ] },
  { id: 'rehabilitacion', label: '4. Rehabilitación multidisciplinaria', options: [
    { value: 3, label: 'Ejecutada / agendada' },
    { value: 2, label: 'No agendada / parcial' },
    { value: 1, label: 'No puede asistir / rechaza' },
  ] },
  { id: 'especialidad', label: '5. Control con especialidad (Neurología)', options: [
    { value: 3, label: 'Ejecutado / agendado' },
    { value: 2, label: 'No agendado' },
    { value: 1, label: 'No puede asistir / rechaza' },
  ] },
  { id: 'domicilio', label: '6. Seguridad y adaptación del domicilio', options: [
    { value: 3, label: 'Seguro', detail: 'Deambulación y reposo seguros según sus capacidades' },
    { value: 2, label: 'No optimizado, sin riesgos', detail: 'Sin riesgos pesquisados ni caídas desde el alta' },
    { value: 1, label: 'Con riesgo o caídas', detail: 'Factores de riesgo de caída o caídas no intencionales' },
  ] },
  { id: 'avd', label: '7. Valoración funcional de AVD (Barthel abreviado)', detail: 'Aplica el Barthel abreviado de esta misma pestaña.', options: [
    { value: 3, label: 'Barthel 20' }, { value: 2, label: 'Barthel 12–19' }, { value: 1, label: 'Barthel < 12' },
  ] },
];

const ESTILO = {
  verde: { bg: 'bg-emerald-50 border-emerald-200', badge: 'bg-emerald-100 text-emerald-800', text: 'text-emerald-900' },
  ambar: { bg: 'bg-amber-50 border-amber-200', badge: 'bg-amber-100 text-amber-800', text: 'text-amber-900' },
  rojo: { bg: 'bg-red-50 border-red-200', badge: 'bg-red-100 text-red-800', text: 'text-red-900' },
};

export function getPautaTelefonicaACVResult(score, scores = {}, flags = {}) {
  const brechas = [
    scores.receta === 1 && 'Sin receta vigente → avisar a médico asesor PSCV o médico de policlínico para extensión transitoria.',
    scores.adherencia === 1 && 'Mala adherencia → referir vía encargado de sector a químico farmacéutico.',
    scores.rehabilitacion <= 2 && 'Rehabilitación no agendada o interrumpida → referir a encargado de rehabilitación ACV.',
    scores.especialidad <= 2 && 'Sin control con Neurología → registrar en ficha e informar a oficina GES.',
    flags.dependencia && 'Dependencia severa previa o Barthel < 9 → referir a enfermera del programa de postrados (PADDS).',
  ].filter(Boolean);
  const registro = 'Registrar el contacto en la planilla consolidada y en RAYEN ("Rescate inasistentes").';

  if (score < 7) return {
    nivel: 'Situación prioritaria',
    ...ESTILO.rojo,
    conducta: 'Visita domiciliaria y aviso prioritario a médico asesor / médico de policlínico y a referente de sector.',
    recs: [...brechas, registro],
  };
  const visita = score <= 13 || scores.domicilio < 2 || scores.avd < 2 || flags.caidas || flags.dependencia;
  if (visita) return {
    nivel: 'Requiere visita domiciliaria',
    ...ESTILO.ambar,
    conducta: 'Agendar visita domiciliaria dentro de 10 días hábiles desde el egreso (la agenda el encargado de sector, sin visado médico).',
    recs: [
      score <= 13 ? `Puntaje ${score}: tramo 7–13.` : null,
      scores.domicilio < 2 || flags.caidas ? 'Riesgo en domicilio o caídas desde el egreso.' : null,
      scores.avd < 2 ? 'Barthel < 12 (ítem 7 con 1 punto).' : null,
      ...brechas,
      'En la visita: clínica, funcionalidad, fármacos, rehabilitación, ¿puede asistir a control ECICEP? y criterios PADDS.',
      registro,
    ].filter(Boolean),
  };
  return {
    nivel: 'Seguimiento ambulatorio seguro',
    ...ESTILO.verde,
    conducta: 'Sin visita domiciliaria. Gestionar los pendientes y seguir hacia el control ECICEP (≤ 30 días del egreso).',
    recs: [
      ...brechas,
      'TENS ECICEP gestiona laboratorio + ECG; la hora ECICEP se da solo con ambos tomados.',
      registro,
    ],
  };
}

export default function PautaTelefonicaACVCalculator() {
  const [flags, setFlags] = useState({ caidas: false, dependencia: false });
  const toggle = key => setFlags(current => ({ ...current, [key]: !current[key] }));
  const extra = (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pesquisa adicional</p>
      {[['caidas', 'Caídas desde el egreso'], ['dependencia', 'Dependencia severa previa o Barthel < 9']].map(([key, label]) => (
        <label key={key} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 accent-teal-600" checked={flags[key]} onChange={() => toggle(key)} />
          {label}
        </label>
      ))}
    </div>
  );
  return (
    <OrdinalScore
      title="Pauta de seguimiento telefónico ACV"
      subtitle="Primer contacto ≤ 5 días hábiles del egreso · 7 ítems, 21 puntos"
      gradient="from-teal-700 to-cyan-700"
      accent="teal"
      items={PAUTA_ACV_ITEMS}
      maxScore={21}
      extra={extra}
      interpret={(score, scores) => getPautaTelefonicaACVResult(score, scores, flags)}
      footnote="Si no contesta: hasta 3 intentos registrados en la planilla; luego referir a equipo PSCV para rescate. Anexo 3, protocolo local de acompañamiento ACV/IAM, HCSF Bulnes (noviembre 2026)."
    />
  );
}
