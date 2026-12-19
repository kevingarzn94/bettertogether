// Lo que falta del día (CP-04a): «Lo comí» descuenta la porción de cada persona.
// La porción sale de porciones.ts con datos USDA verificados; si a la receta le falta una cifra, el registro queda «incompleto».
// Carbohidratos: no son una meta propia, sino la energía que queda tras la proteína y la grasa mínima (se muestran «aprox.»).
import type { Metas } from './energia.ts';
import { COMIDA_IDS, type ComidaId, type ComidasDelDia, type RegistroComida } from './estado.ts';
import { porcion, REPARTO_BASE, type MetaDiaria } from './porciones.ts';
import type { Nutrientes, Receta } from './recetas.ts';

export type { ComidaId, ComidasDelDia, RegistroComida };

const d1 = (n: number) => Math.round(n * 10) / 10;

/** Foto de la porción de una persona para guardar con «Lo comí». */
export function registroDePorcion(receta: Receta, meta: MetaDiaria | null, evitar: readonly string[] = []): RegistroComida {
  const t = porcion(receta, meta, REPARTO_BASE, evitar).totales;
  return { receta: receta.id, kcal: d1(t.kcal), proteina: d1(t.proteina), carbohidratos: d1(t.carbohidratos), grasa: d1(t.grasa), fibra: d1(t.fibra), incompleto: t.incompleto };
}

export interface MetasMacro extends Nutrientes {}

/** Metas del día en gramos. La grasa es la mínima de docs/calculos.md; el carbohidrato es lo que queda de energía (aprox.). */
export function metasMacro(m: Pick<Metas, 'kcal' | 'proteinaG' | 'grasaMinG' | 'fibraG'>): MetasMacro {
  const carbohidratos = Math.max(0, Math.round((m.kcal - m.proteinaG * 4 - m.grasaMinG * 9) / 4 / 5) * 5);
  return { kcal: m.kcal, proteina: m.proteinaG, grasa: m.grasaMinG, carbohidratos, fibra: m.fibraG };
}

export interface Comido extends Nutrientes { comidas: number; incompleto: boolean }

/** Suma de lo marcado como comido en el día. */
export function comido(dia: ComidasDelDia | undefined): Comido {
  const t: Comido = { kcal: 0, proteina: 0, carbohidratos: 0, grasa: 0, fibra: 0, comidas: 0, incompleto: false };
  for (const c of COMIDA_IDS) {
    const r = dia?.[c];
    if (!r) continue;
    t.kcal += r.kcal; t.proteina += r.proteina; t.carbohidratos += r.carbohidratos; t.grasa += r.grasa; t.fibra += r.fibra;
    t.comidas += 1; t.incompleto ||= r.incompleto;
  }
  return { ...t, kcal: Math.round(t.kcal), proteina: d1(t.proteina), carbohidratos: d1(t.carbohidratos), grasa: d1(t.grasa), fibra: d1(t.fibra) };
}

export interface Restante {
  meta: MetasMacro;
  lleva: Comido;
  /** Energía que queda (0 si ya se cumplió). */
  kcal: number;
  /** Energía por encima de la meta (0 si no se pasó). Se muestra sin juicio. */
  encima: number;
  faltan: Omit<Nutrientes, 'kcal'>;
}

export function restante(meta: MetasMacro, dia: ComidasDelDia | undefined): Restante {
  const lleva = comido(dia);
  const falta = (m: number, l: number) => Math.max(0, Math.round(m - l));
  return {
    meta, lleva,
    kcal: falta(meta.kcal, lleva.kcal),
    encima: Math.max(0, Math.round(lleva.kcal - meta.kcal)),
    faltan: { proteina: falta(meta.proteina, lleva.proteina), carbohidratos: falta(meta.carbohidratos, lleva.carbohidratos), grasa: falta(meta.grasa, lleva.grasa), fibra: falta(meta.fibra, lleva.fibra) },
  };
}
