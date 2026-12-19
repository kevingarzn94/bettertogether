// Better Together · cálculos orientativos de energía y nutrientes.
// Especificación: docs/calculos.md. Son estimaciones, no mediciones ni prescripciones.

export type SexoEcuacion = 'female' | 'male' | 'unspecified';
export type Actividad = 'sedentary' | 'light' | 'moderate' | 'high' | 'very_high';
export type Objetivo = 'bajar' | 'mantener' | 'subir' | 'fuerza' | 'movilidad' | 'resistencia' | 'bienestar';

export const ACTIVIDAD: Record<Actividad, { factor: number; nombre: string; detalle: string }> = {
  sedentary: { factor: 1.2, nombre: 'Sedentario', detalle: 'Trabajo sentado y poco movimiento en el día' },
  light: { factor: 1.375, nombre: 'Ligero', detalle: 'Caminatas o 1–3 sesiones de ejercicio por semana' },
  moderate: { factor: 1.55, nombre: 'Moderado', detalle: '3–5 sesiones por semana' },
  high: { factor: 1.725, nombre: 'Alto', detalle: '6–7 sesiones por semana' },
  very_high: { factor: 1.9, nombre: 'Muy alto', detalle: 'Trabajo físico y entrenamiento diario' },
};

type Ajuste = 'deficit' | 'superavit' | 'mantener';
export const OBJETIVO: Record<Objetivo, { nombre: string; detalle: string; ajuste: Ajuste; proteinaGkg: number }> = {
  bajar: { nombre: 'Bajar de peso', detalle: 'Con calma y sin pasar hambre', ajuste: 'deficit', proteinaGkg: 1.8 },
  mantener: { nombre: 'Mantenerme', detalle: 'Comer bien y sostener lo logrado', ajuste: 'mantener', proteinaGkg: 1.4 },
  subir: { nombre: 'Subir de peso', detalle: 'Ganar masa de forma gradual', ajuste: 'superavit', proteinaGkg: 1.8 },
  fuerza: { nombre: 'Más fuerza', detalle: 'Entrenar y sentirme capaz', ajuste: 'mantener', proteinaGkg: 1.8 },
  movilidad: { nombre: 'Moverme mejor', detalle: 'Movilidad, postura y menos molestias', ajuste: 'mantener', proteinaGkg: 1.4 },
  resistencia: { nombre: 'Mejor cardio', detalle: 'Caminar, bailar, correr o pedalear más', ajuste: 'mantener', proteinaGkg: 1.4 },
  bienestar: { nombre: 'Bienestar general', detalle: 'Hábitos, energía y buen ánimo', ajuste: 'mantener', proteinaGkg: 1.4 },
};

export interface DatosEnergia {
  sexo: SexoEcuacion;
  pesoKg: number;
  estaturaCm: number;
  edad: number;
  actividad: Actividad;
  objetivo: Objetivo;
  pesoObjetivoKg?: number | null;
  /** Embarazo, lactancia, antecedentes de TCA o condición clínica relevante. */
  condicionEspecial?: boolean;
}

export interface Metas {
  reposo: number;
  total: number;
  kcal: number;
  ajusteKcal: number;
  proteinaG: number;
  grasaMinG: number;
  fibraG: number;
  imc: number;
  pesoReferencia: number;
  sinDeficit: boolean;
  avisos: string[];
  formula: string[];
}

const LIMITES = { pesoKg: [25, 350], estaturaCm: [100, 230], edad: [10, 110] } as const;
const redondear = (n: number, paso: number) => Math.round(n / paso) * paso;

export function edadDesde(nacimiento: string, hoy: Date = new Date()): number {
  const n = new Date(nacimiento + 'T00:00:00');
  if (Number.isNaN(n.getTime())) return NaN;
  let edad = hoy.getFullYear() - n.getFullYear();
  const m = hoy.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < n.getDate())) edad--;
  return edad;
}

export function imc(pesoKg: number, estaturaCm: number): number {
  const m = estaturaCm / 100;
  return pesoKg / (m * m);
}

export function pesoParaImc(valorImc: number, estaturaCm: number): number {
  const m = estaturaCm / 100;
  return valorImc * m * m;
}

/** Mifflin-St Jeor. Sin dato para la ecuación: promedio de ambas. */
export function gastoReposo({ sexo, pesoKg, estaturaCm, edad }: Pick<DatosEnergia, 'sexo' | 'pesoKg' | 'estaturaCm' | 'edad'>): number {
  const base = 10 * pesoKg + 6.25 * estaturaCm - 5 * edad;
  if (sexo === 'male') return base + 5;
  if (sexo === 'female') return base - 161;
  return base - 78;
}

export function validar(d: Partial<DatosEnergia>): string[] {
  const errores: string[] = [];
  const fuera = (v: number | undefined, [a, b]: readonly [number, number]) => v === undefined || !Number.isFinite(v) || v < a || v > b;
  if (fuera(d.pesoKg, LIMITES.pesoKg)) errores.push('El peso debe estar entre 25 y 350 kg.');
  if (fuera(d.estaturaCm, LIMITES.estaturaCm)) errores.push('La estatura debe estar entre 100 y 230 cm.');
  if (fuera(d.edad, LIMITES.edad)) errores.push('Revisa la fecha de nacimiento.');
  if (d.pesoObjetivoKg != null && fuera(d.pesoObjetivoKg, LIMITES.pesoKg)) errores.push('El peso objetivo debe estar entre 25 y 350 kg.');
  return errores;
}

export function calcularMetas(d: DatosEnergia): Metas {
  const errores = validar(d);
  if (errores.length) throw new RangeError(errores.join(' '));

  const avisos: string[] = [];
  const formula: string[] = [];
  const reposo = gastoReposo(d);
  const factor = ACTIVIDAD[d.actividad].factor;
  const total = reposo * factor;
  const objetivo = OBJETIVO[d.objetivo];
  const valorImc = imc(d.pesoKg, d.estaturaCm);

  formula.push(
    d.sexo === 'unspecified'
      ? 'Reposo: Mifflin-St Jeor, promedio de las ecuaciones de hombre y mujer.'
      : `Reposo: Mifflin-St Jeor (${d.sexo === 'male' ? 'hombre' : 'mujer'}).`,
    `Gasto total: reposo × ${factor.toLocaleString('es-CO')} (actividad ${ACTIVIDAD[d.actividad].nombre.toLowerCase()}).`,
  );
  if (d.sexo === 'unspecified') avisos.push('Sin dato para la ecuación usamos un promedio: la estimación es menos precisa.');

  const sinDeficit = d.edad < 18 || !!d.condicionEspecial;
  let ajuste: Ajuste = objetivo.ajuste;
  if (sinDeficit && ajuste !== 'mantener') {
    ajuste = 'mantener';
    avisos.push(
      d.edad < 18
        ? 'En menores de 18 no calculamos déficit ni superávit: mostramos mantenimiento. Lo ideal es revisarlo con un profesional.'
        : 'Por la condición indicada mostramos mantenimiento. Ajusta la meta con tu profesional de salud.',
    );
  }

  let kcal = total;
  if (ajuste === 'deficit') {
    const deficit = Math.min(total * 0.2, 500);
    kcal = total - deficit;
    formula.push('Bajar de peso: déficit del 20 % del gasto total, con tope de 500 kcal.');
  } else if (ajuste === 'superavit') {
    kcal = total + Math.min(total * 0.1, 300);
    formula.push('Subir de peso: superávit del 10 % del gasto total, con tope de 300 kcal.');
  } else {
    formula.push('Meta igual al gasto total estimado.');
  }

  const pisoSexo = d.sexo === 'male' ? 1500 : d.sexo === 'female' ? 1200 : 1350;
  const piso = Math.max(reposo, pisoSexo);
  let kcalFinal = redondear(kcal, 50);
  if (kcal < piso) {
    kcalFinal = Math.ceil(piso / 50) * 50;
    avisos.push('Aplicamos un piso de seguridad: no bajamos la meta de tu gasto en reposo.');
  }

  let pesoReferencia = d.pesoKg;
  if (d.pesoObjetivoKg != null) {
    pesoReferencia = d.pesoObjetivoKg;
    formula.push('Proteína calculada sobre tu peso objetivo.');
  } else if (valorImc >= 30) {
    pesoReferencia = pesoParaImc(27, d.estaturaCm);
    formula.push('Proteína calculada sobre un peso de referencia (IMC 27), no sobre el peso actual.');
  } else {
    formula.push('Proteína calculada sobre tu peso actual.');
  }
  const proteinaG = redondear(pesoReferencia * objetivo.proteinaGkg, 5);
  formula.push(`Proteína: ${objetivo.proteinaGkg.toLocaleString('es-CO')} g por kg de referencia.`);

  return {
    reposo: Math.round(reposo),
    total: Math.round(total),
    kcal: kcalFinal,
    ajusteKcal: kcalFinal - Math.round(total),
    proteinaG,
    grasaMinG: redondear(pesoReferencia * 0.7, 5),
    fibraG: Math.round((kcalFinal / 1000) * 14),
    imc: Math.round(valorImc * 10) / 10,
    pesoReferencia: Math.round(pesoReferencia * 10) / 10,
    sinDeficit,
    avisos,
    formula,
  };
}
