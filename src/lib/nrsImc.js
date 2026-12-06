// Valores exactos para decidir; redondear solo al mostrarlos.
const positivo = value => {
  const n = Number(String(value ?? '').trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};
export function ayudaImc(peso, talla) {
  const altura = positivo(talla);
  const metros = altura === null ? null : altura > 3 ? altura / 100 : altura;
  const kg = positivo(peso);
  const limite = metros === null ? null : 20.5 * metros * metros;
  const imc = kg === null || metros === null ? null : kg / (metros * metros);
  return { limite, imc, bajoLimite: imc === null ? null : kg < limite };
}

// Referencia matemática a IMC 20,5, independiente de los datos reales del paciente.
export function referenciaImc(campo, valor) {
  const n = positivo(valor);
  if (n === null) return null;
  if (campo === 'peso') return { peso: n, talla: Math.sqrt(n / 20.5) * 100 };
  if (campo === 'talla') {
    const metros = n > 3 ? n / 100 : n;
    return { peso: 20.5 * metros * metros, talla: metros * 100 };
  }
  return null;
}
