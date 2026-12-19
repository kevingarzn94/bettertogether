// Factor de porción del hogar: un solo número por persona (0,6–1,8) que se guarda en profiles.factor_porcion.
// Sirve para repartir el menú común con quien no me comparte su perfil: con la tarjeta del hogar basta.
// Lo calcula y lo guarda cada dueño a partir de su propia meta; nadie más ve su meta ni su peso.
import { FACTOR_MAX, FACTOR_MIN, REPARTO_BASE, type MetaDiaria } from './porciones.ts';
import { RECETAS } from './recetario.ts';
import { totales, type Receta } from './recetas.ts';

/** Energía y proteína de un día «base»: el promedio del recetario con porciones base, llevado a un día completo según el reparto. */
export function diaBase(recetas: Receta[] = RECETAS): MetaDiaria {
  let kcal = 0, proteina = 0, n = 0;
  for (const r of recetas) {
    const t = totales(r.ingredientes);
    const peso = REPARTO_BASE[r.comida];
    if (t.incompleto || !(t.kcal > 0) || !(peso > 0)) continue;
    kcal += t.kcal / peso;
    proteina += t.proteina / peso;
    n++;
  }
  return n ? { kcal: kcal / n, proteinaG: proteina / n } : { kcal: 0, proteinaG: 0 };
}

export const DIA_BASE = diaBase();

/** Meta diaria → factor (2 decimales, entre 0,6 y 1,8). Sin meta válida → null (porción base). */
export function factorPorcion(meta: MetaDiaria | null | undefined, base: MetaDiaria = DIA_BASE): number | null {
  if (!meta || !Number.isFinite(meta.kcal) || meta.kcal <= 0 || !(base.kcal > 0)) return null;
  const f = Math.min(FACTOR_MAX, Math.max(FACTOR_MIN, meta.kcal / base.kcal));
  return Math.round(f * 100) / 100;
}

/** Factor de la tarjeta → meta aproximada para repartir con porcion(). Sin factor → null (porción base). */
export function metaDesdeFactor(factor: number | null | undefined, base: MetaDiaria = DIA_BASE): MetaDiaria | null {
  if (factor == null || !Number.isFinite(factor) || factor <= 0 || !(base.kcal > 0)) return null;
  const f = Math.min(FACTOR_MAX, Math.max(FACTOR_MIN, factor));
  return { kcal: base.kcal * f, proteinaG: base.proteinaG * f };
}
