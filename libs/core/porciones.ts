// Porciones por persona (docs/calculos.md §7).
// 1. Objetivo de la comida = meta diaria × peso de esa comida en el día (25 / 40 / 35 %, ajustable).
// 2. Factor general = objetivo ÷ energía de la porción base, entre 0,6 y 1,8.
// 3. Primero la proteína (según la proteína objetivo), después el carbohidrato (lo que falte de energía).
// 4. Las verduras nunca bajan de la porción base; grasas y condimentos siguen el factor general.
// 5. Topes por comida (máximo 3 huevos). Si el tope o el factor máximo no alcanzan la proteína, la cubre otra fuente
//    proteica de la receta y, si aún falta, un acompañamiento sugerido (yogur griego o queso), nunca una sola fuente sin límite.
import { ingrediente, totales, type Cantidad, type Comida, type Medida, type Receta, type Totales } from './recetas.ts';

export type Reparto = Record<Comida, number>;
export const REPARTO_BASE: Reparto = { desayuno: 0.25, almuerzo: 0.4, cena: 0.35 };
export const FACTOR_MIN = 0.6;
export const FACTOR_MAX = 1.8;

export interface MetaDiaria { kcal: number; proteinaG: number }

export interface PorcionIngrediente extends Cantidad {
  factor: number;
  medida: string;
  gramosCocidos: number | null;
  /** Acompañamiento proteico sugerido (no está en la receta base). */
  sugerido?: boolean;
}

/** Acompañamientos proteicos que se sugieren si la receta no alcanza la proteína, con su máximo por comida. */
export const ACOMPANAMIENTOS: { id: string; maxGramos: number }[] = [
  { id: 'yogur-griego', maxGramos: 200 },
  { id: 'mozzarella', maxGramos: 40 },
];
const MARGEN_PROTEINA = 3; // g: diferencias menores no ameritan cambios

export interface Porcion {
  ingredientes: PorcionIngrediente[];
  totales: Totales;
  objetivo: { kcal: number; proteina: number } | null;
  factores: { general: number; proteina: number; carbohidrato: number; verdura: number; otros: number };
}

const limitar = (n: number) => (Number.isFinite(n) ? Math.min(FACTOR_MAX, Math.max(FACTOR_MIN, n)) : 1);
const positivo = (n: number) => Number.isFinite(n) && n > 0;

type Grupo = 'proteina' | 'carbohidrato' | 'verdura' | 'otros';
const grupoDe = (id: string): Grupo => {
  const rol = ingrediente(id).rol;
  return rol === 'proteina' || rol === 'carbohidrato' || rol === 'verdura' ? rol : 'otros';
};

export function porcion(receta: Receta, meta: MetaDiaria | null, reparto: Reparto = REPARTO_BASE, evitar: readonly string[] = []): Porcion {
  const base = totales(receta.ingredientes);
  const peso = reparto[receta.comida];
  const objetivo = meta && positivo(meta.kcal) && positivo(peso)
    ? { kcal: meta.kcal * peso, proteina: Math.max(0, meta.proteinaG * peso) }
    : null;

  const delGrupo = (g: Grupo) => receta.ingredientes.filter(c => grupoDe(c.id) === g);
  const t = { proteina: totales(delGrupo('proteina')), carbohidrato: totales(delGrupo('carbohidrato')), verdura: totales(delGrupo('verdura')), otros: totales(delGrupo('otros')) };

  let general = 1, fP = 1, fC = 1, fV = 1, fO = 1;
  if (objetivo && positivo(base.kcal)) {
    general = limitar(objetivo.kcal / base.kcal);
    fV = Math.max(1, general);
    fO = general;
    // Proteína primero: si el grupo tiene un ingrediente sin cifra verificada, sigue el factor general.
    fP = !t.proteina.incompleto && positivo(t.proteina.proteina) && positivo(objetivo.proteina)
      ? limitar(objetivo.proteina / t.proteina.proteina) : general;
    // Carbohidrato: completa la energía que falta.
    const resto = objetivo.kcal - t.proteina.kcal * fP - t.verdura.kcal * fV - t.otros.kcal * fO;
    fC = !t.carbohidrato.incompleto && positivo(t.carbohidrato.kcal) ? limitar(resto / t.carbohidrato.kcal) : general;
  }
  const factor: Record<Grupo, number> = { proteina: fP, carbohidrato: fC, verdura: fV, otros: fO };

  // Gramos con topes por comida (por ejemplo, máximo 3 huevos).
  const gramos = receta.ingredientes.map(c => {
    const tope = ingrediente(c.id).topeComida;
    const g = c.gramos * factor[grupoDe(c.id)];
    return tope ? Math.min(g, Math.max(tope, c.gramos)) : g;
  });

  // Si el tope o el factor máximo dejan corta la proteína: primero otra fuente de la receta, luego un acompañamiento.
  const sugeridos: Cantidad[] = [];
  if (objetivo && !t.proteina.incompleto && positivo(objetivo.proteina)) {
    const protDe = (id: string, g: number) => ((ingrediente(id).por100g?.proteina ?? 0) * g) / 100;
    let falta = objetivo.proteina - receta.ingredientes.reduce((n, c, i) => n + protDe(c.id, gramos[i]), 0);
    receta.ingredientes.forEach((c, i) => {
      const ing = ingrediente(c.id);
      if (falta <= MARGEN_PROTEINA || ing.rol !== 'proteina' || !ing.por100g || !positivo(ing.por100g.proteina)) return;
      const maximo = Math.min(c.gramos * FACTOR_MAX, ing.topeComida ?? Infinity);
      const extra = Math.min(Math.max(0, maximo - gramos[i]), (falta * 100) / ing.por100g.proteina);
      if (extra > 0) { gramos[i] += extra; falta -= protDe(c.id, extra); }
    });
    if (falta > MARGEN_PROTEINA) {
      const opcion = ACOMPANAMIENTOS.find(a => {
        const ing = ingrediente(a.id);
        return !evitar.includes(a.id) && !receta.ingredientes.some(c => c.id === a.id) && ing.por100g && positivo(ing.por100g.proteina);
      });
      if (opcion) {
        const p100 = ingrediente(opcion.id).por100g!.proteina;
        const g = Math.min(opcion.maxGramos, Math.ceil((falta * 100) / p100 / 5) * 5);
        sugeridos.push({ id: opcion.id, gramos: g });
      }
    }
  }

  const ingredientes: PorcionIngrediente[] = [
    ...receta.ingredientes.map((c, i) => ({ id: c.id, g: gramos[i], f: gramos[i] / c.gramos, sugerido: false })),
    ...sugeridos.map(s => ({ id: s.id, g: s.gramos, f: 1, sugerido: true })),
  ].map(({ id, g, f, sugerido }) => {
    const ing = ingrediente(id);
    return {
      id, gramos: g, factor: f,
      medida: medidaCasera(g, ing.medida),
      gramosCocidos: ing.rendimientoCocido ? g * ing.rendimientoCocido : null,
      ...(sugerido ? { sugerido: true } : {}),
    };
  });

  return {
    ingredientes,
    totales: totales(ingredientes),
    objetivo,
    factores: { general, proteina: fP, carbohidrato: fC, verdura: fV, otros: fO },
  };
}

// Medidas caseras: tazas, cucharadas y palmas en cuartos; unidades (huevo, arepa, diente…) en medios.
const EN_CUARTOS = /^(taza|cucharada|cucharadita|palma)/;
const FRACCION: Record<number, string> = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

export function fraccion(n: number): string {
  const entero = Math.floor(n);
  const resto = Math.round((n - entero) * 4) / 4;
  if (resto === 1) return String(entero + 1);
  const f = FRACCION[resto] ?? '';
  return entero === 0 ? (f || '0') : f ? `${entero} ${f}` : String(entero);
}

export function medidaCasera(gramos: number, medida: Medida): string {
  if (!positivo(gramos) || !positivo(medida.gramos)) return `0 ${medida.plural}`;
  const paso = EN_CUARTOS.test(medida.singular) ? 4 : 2;
  const n = Math.max(1 / paso, Math.round((gramos / medida.gramos) * paso) / paso);
  return `${fraccion(n)} ${n > 1 ? medida.plural : medida.singular}`;
}

/** Gramos para mostrar: al gramo por debajo de 20 g, de 5 en 5 por encima. */
export const gramosVisibles = (g: number) => (!positivo(g) ? 0 : g < 20 ? Math.max(1, Math.round(g)) : Math.round(g / 5) * 5);
