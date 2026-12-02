import OrdinalScore from './OrdinalScore';

// Barthel abreviado (0–20) del protocolo local de seguimiento ACV post alta
// (HCSF Bulnes, nov 2026). Corresponde al ítem 7 de la pauta telefónica.
const ITEMS = [
  { id: 'alimentacion', label: '1. Alimentación', options: [
    { value: 0, label: 'Incapaz' },
    { value: 1, label: 'Necesita ayuda (cortar, untar)' },
    { value: 2, label: 'Independiente' },
  ] },
  { id: 'bano', label: '2. Baño / ducha', options: [
    { value: 0, label: 'Necesita ayuda' },
    { value: 1, label: 'Independiente' },
  ] },
  { id: 'aseo', label: '3. Aseo personal', options: [
    { value: 0, label: 'Necesita ayuda' },
    { value: 1, label: 'Independiente', detail: 'Cara, pelo, dientes, afeitado' },
  ] },
  { id: 'vestirse', label: '4. Vestirse', options: [
    { value: 0, label: 'Dependiente' },
    { value: 1, label: 'Necesita ayuda, hace al menos la mitad' },
    { value: 2, label: 'Independiente', detail: 'Botones, cierres, cordones' },
  ] },
  { id: 'deposicion', label: '5. Deposición', options: [
    { value: 0, label: 'Incontinente' },
    { value: 1, label: 'Accidente ocasional', detail: '1 por semana' },
    { value: 2, label: 'Continente' },
  ] },
  { id: 'miccion', label: '6. Micción', options: [
    { value: 0, label: 'Incontinente o con sonda que no maneja' },
    { value: 1, label: 'Accidente ocasional', detail: 'Máximo 1 al día' },
    { value: 2, label: 'Continente' },
  ] },
  { id: 'retrete', label: '7. Uso del baño', options: [
    { value: 0, label: 'Dependiente' },
    { value: 1, label: 'Necesita alguna ayuda' },
    { value: 2, label: 'Independiente', detail: 'Entrar, limpiarse, vestirse' },
  ] },
  { id: 'traslado', label: '8. Traslado cama – silla', options: [
    { value: 0, label: 'Incapaz, no se sienta' },
    { value: 1, label: 'Gran ayuda (1–2 personas)' },
    { value: 2, label: 'Ayuda menor (verbal o física)' },
    { value: 3, label: 'Independiente' },
  ] },
  { id: 'deambulacion', label: '9. Deambulación', options: [
    { value: 0, label: 'Inmóvil' },
    { value: 1, label: 'Independiente en silla de ruedas' },
    { value: 2, label: 'Camina con ayuda de una persona' },
    { value: 3, label: 'Independiente', detail: 'Puede usar bastón' },
  ] },
  { id: 'escaleras', label: '10. Escaleras', options: [
    { value: 0, label: 'Incapaz' },
    { value: 1, label: 'Necesita ayuda' },
    { value: 2, label: 'Independiente' },
  ] },
];

export function getBarthelAbreviadoResult(score) {
  if (score === 20) return {
    nivel: 'Independiente · ítem 7 de la pauta = 3 puntos',
    bg: 'bg-emerald-50 border-emerald-200',
    badge: 'bg-emerald-100 text-emerald-800',
    text: 'text-emerald-900',
    conducta: 'No requiere visita por funcionalidad.',
    recs: [
      'Sumar 3 puntos al ítem 7 de la pauta telefónica.',
      'Si la pauta suma 14–21 y el ítem 6 también es ≥ 2: seguimiento ambulatorio sin visita.',
    ],
  };
  if (score >= 12) return {
    nivel: 'Dependencia leve–moderada · ítem 7 = 2 puntos',
    bg: 'bg-sky-50 border-sky-200',
    badge: 'bg-sky-100 text-sky-800',
    text: 'text-sky-900',
    conducta: 'La conducta la define el puntaje total de la pauta telefónica.',
    recs: [
      'Sumar 2 puntos al ítem 7 de la pauta telefónica.',
      'Pauta 14–21 e ítem 6 ≥ 2: seguimiento ambulatorio.',
      'Pauta 7–13, ítem 6 < 2 o caídas: agendar visita domiciliaria (≤ 10 días hábiles del egreso).',
    ],
  };
  if (score >= 9) return {
    nivel: 'Dependencia moderada–severa · ítem 7 = 1 punto',
    bg: 'bg-amber-50 border-amber-200',
    badge: 'bg-amber-100 text-amber-800',
    text: 'text-amber-900',
    conducta: 'Agendar visita domiciliaria, cualquiera sea el puntaje total de la pauta.',
    recs: [
      'Sumar 1 punto al ítem 7 de la pauta telefónica.',
      'Visita domiciliaria dentro de 10 días hábiles desde el egreso (TENS y/o enfermera de sector).',
      'En la visita: ¿puede asistir a control ECICEP?, fármacos, rehabilitación y criterios PADDS.',
    ],
  };
  return {
    nivel: 'Sospecha de dependencia severa · ítem 7 = 1 punto',
    bg: 'bg-red-50 border-red-200',
    badge: 'bg-red-100 text-red-800',
    text: 'text-red-900',
    conducta: 'Agendar visita domiciliaria y referir a PADDS (postrados y dependencia severa).',
    recs: [
      'Referir a enfermera del programa de postrados para ingreso o reingreso.',
      'Visita domiciliaria dentro de 10 días hábiles desde el egreso.',
      'Si la pauta telefónica total es < 7: avisar en forma prioritaria a médico asesor PSCV / policlínico y a referente de sector.',
    ],
  };
}

export default function BarthelAbreviadoCalculator({ onScoreChange }) {
  return (
    <OrdinalScore
      title="Barthel abreviado (0–20)"
      subtitle="Seguimiento ACV post alta · ítem 7 de la pauta telefónica"
      gradient="from-teal-700 to-emerald-700"
      accent="teal"
      items={ITEMS}
      maxScore={20}
      interpret={getBarthelAbreviadoResult}
      onScoreChange={onScoreChange}
      footnote="Registrar lo que el usuario hace actualmente, no lo que podría hacer. Puede responder el usuario o su cuidador. Protocolo local de acompañamiento ACV/IAM, HCSF Bulnes (noviembre 2026)."
    />
  );
}
