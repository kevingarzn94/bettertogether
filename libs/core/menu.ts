// Menú semanal del hogar: uno solo para todos, 7 días × 3 comidas.
// Reglas: el mismo plato no se repite en días seguidos y una cocina no se repite en las 3 comidas del mismo día.
// La semilla se guarda: con la misma semilla, filtros y recetario, el menú sale idéntico.
import { RECETAS } from './recetario.ts';
import { COMIDAS, contiene, type Cocina, type Comida, type Receta } from './recetas.ts';

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export type Dia = Record<Comida, string | null>;

export interface Menu {
  semilla: number;
  cocinas: Cocina[];
  evitar: string[];
  dias: Dia[];
  /** Cuántos cambios de plato se han hecho; con la semilla, hace reproducibles los cambios. */
  cambios: number;
  avisos: string[];
}

export interface Opciones {
  semilla: number;
  cocinas: Cocina[];
  /** Ingredientes que alguien del hogar no come. */
  evitar: string[];
  recetas?: Receta[];
}

/** Generador pseudoaleatorio pequeño y reproducible (mulberry32). */
export function aleatorio(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const nuevaSemilla = () => Math.floor(Math.random() * 2 ** 31);

const porId = (recetas: Receta[]) => new Map(recetas.map(r => [r.id, r]));

function opciones(comida: Comida, o: Pick<Opciones, 'cocinas' | 'evitar'>, recetas: Receta[]) {
  const permitidas = recetas.filter(r => r.comida === comida && !contiene(r, o.evitar));
  const conFiltro = permitidas.filter(r => o.cocinas.length === 0 || o.cocinas.includes(r.cocina));
  return conFiltro.length ? conFiltro : permitidas;
}

function elegir(
  pool: Receta[], prohibidas: (string | null)[], cocinasDelDia: Cocina[], usos: Map<string, number>, azar: () => number,
): Receta | null {
  const sinRepetir = pool.filter(r => !prohibidas.includes(r.id));
  const estricto = sinRepetir.filter(r => !cocinasDelDia.includes(r.cocina));
  const grupo = estricto.length ? estricto : sinRepetir.length ? sinRepetir : pool;
  if (!grupo.length) return null;
  const minimo = Math.min(...grupo.map(r => usos.get(r.id) ?? 0));
  const menos = grupo.filter(r => (usos.get(r.id) ?? 0) === minimo);
  return menos[Math.floor(azar() * menos.length)];
}

export function generarMenu({ semilla, cocinas, evitar, recetas = RECETAS }: Opciones): Menu {
  const azar = aleatorio(semilla);
  const usos = new Map<string, number>();
  const dias: Dia[] = [];
  const avisos = new Set<string>();
  for (let d = 0; d < 7; d++) {
    const dia = { desayuno: null, almuerzo: null, cena: null } as Dia;
    const cocinasDelDia: Cocina[] = [];
    for (const { id: comida, nombre } of COMIDAS) {
      const pool = opciones(comida, { cocinas, evitar }, recetas);
      const r = elegir(pool, [dias[d - 1]?.[comida] ?? null], cocinasDelDia, usos, azar);
      if (!r) { avisos.add(`No hay opciones de ${nombre.toLowerCase()} sin los ingredientes que evitan.`); continue; }
      dia[comida] = r.id;
      cocinasDelDia.push(r.cocina);
      usos.set(r.id, (usos.get(r.id) ?? 0) + 1);
    }
    dias.push(dia);
  }
  return { semilla, cocinas, evitar, dias, cambios: 0, avisos: [...avisos] };
}

/** Cambia un solo plato; los otros 20 quedan intactos. */
export function cambiarPlato(menu: Menu, d: number, comida: Comida, recetas: Receta[] = RECETAS, evitar: string[] = menu.evitar): Menu {
  const mapa = porId(recetas);
  const azar = aleatorio(menu.semilla + 7919 * (menu.cambios + 1));
  const actual = menu.dias[d][comida];
  const pool = opciones(comida, { cocinas: menu.cocinas, evitar }, recetas).filter(r => r.id !== actual);
  const cocinasDelDia = COMIDAS.filter(c => c.id !== comida)
    .map(c => menu.dias[d][c.id]).map(id => (id ? mapa.get(id)?.cocina : undefined)).filter((c): c is Cocina => !!c);
  const usos = new Map<string, number>();
  menu.dias.forEach(dia => Object.values(dia).forEach(id => id && usos.set(id, (usos.get(id) ?? 0) + 1)));
  const r = elegir(pool, [menu.dias[d - 1]?.[comida] ?? null, menu.dias[d + 1]?.[comida] ?? null], cocinasDelDia, usos, azar);
  if (!r) return menu;
  const dias = menu.dias.map((dia, i) => (i === d ? { ...dia, [comida]: r.id } : dia));
  return { ...menu, dias, cambios: menu.cambios + 1 };
}

/** Recetas del menú en orden, con su día y comida. */
export function platos(menu: Menu, recetas: Receta[] = RECETAS) {
  const mapa = porId(recetas);
  return menu.dias.flatMap((dia, d) => COMIDAS.map(({ id }) => ({ dia: d, comida: id, receta: dia[id] ? mapa.get(dia[id]!) ?? null : null })));
}
