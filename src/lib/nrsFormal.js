// NRS-2002, ESPEN 2003, tabla 2; anexo del protocolo nutricional local.
export function nrsWeightScore(loss, months) {
  if (!Number.isFinite(loss) || !['1', '2', '3'].includes(String(months))) return null;
  if (loss <= 5) return 0;
  if (loss > 15 || String(months) === '1') return 3;
  return String(months) === '2' ? 2 : 1;
}

export function nrsBmiScore(bmi, impairedCondition) {
  if (!Number.isFinite(bmi) || bmi <= 0 || impairedCondition !== true) return null;
  if (bmi < 18.5) return 3;
  if (bmi <= 20.5) return 2;
  return null; // Un IMC aislado no descarta otros criterios nutricionales.
}

export function nrsFormalTotal({ nutritionalStatus, diseaseSeverity, age }) {
  if (![nutritionalStatus, diseaseSeverity].every(v => Number.isInteger(v) && v >= 0 && v <= 3)
    || ![0, 1].includes(age)) return null;
  return nutritionalStatus + diseaseSeverity + age;
}

export function retainHigherNutrition(current, suggestion) {
  return suggestion === null ? current : Math.max(current ?? 0, suggestion);
}
