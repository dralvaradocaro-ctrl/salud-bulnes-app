// MDRD IDMS (175), sin coeficiente racial. Resultado indexado a 1,73 m².
// Referencia: NIDDK, Previous eGFR Equations for Reference.
export function calculateMdrd(creatinine, age, sex) {
  const cr = Number(String(creatinine).replace(',', '.'));
  const years = Number(age);
  if (!Number.isFinite(cr) || cr <= 0 || !Number.isFinite(years) || years < 18 || !['F', 'M'].includes(sex)) return null;
  const result = 175 * cr ** -1.154 * years ** -0.203 * (sex === 'F' ? 0.742 : 1);
  return Number.isFinite(result) ? Math.round(result * 10) / 10 : null;
}

export function requestTimestamp(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map(p => [p.type, p.value]));
  return { fecha: `${parts.year}-${parts.month}-${parts.day}`, hora: `${parts.hour}:${parts.minute}` };
}
