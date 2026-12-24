// Celebraciones con los anillos 3D: día completo, ciclo terminado e hito de «Mi camino».
// Se celebra completar las comidas del menú, nunca llegar a una cantidad de calorías. Los hitos son solo de quien los ve.
import { fechaDelDia, type CicloHogar } from './ciclo.ts';
import type { Camino } from './camino.ts';

export interface Logro {
  /** Única por logro: con ella se celebra una sola vez en cada dispositivo. */
  id: string;
  tipo: 'dia' | 'ciclo' | 'hito';
  /** Solo en los hitos: % del camino; null al llegar a la meta. */
  pct?: number | null;
}

export interface EntradaLogros {
  hoy: string;
  yo: string;
  /** Comidas marcadas hoy por cada persona cuyos datos se ven (quien no comparte no entra). */
  comidasDeHoy: number[];
  ciclo: Pick<CicloHogar, 'id' | 'estado' | 'inicio' | 'dias'> | null;
  camino: Camino | null;
}

/** Logros alcanzados en este momento, celebrados o no. */
export function logrosDe({ hoy, yo, comidasDeHoy, ciclo, camino }: EntradaLogros): Logro[] {
  const l: Logro[] = [];
  if (comidasDeHoy.length && comidasDeHoy.every(n => n >= 3)) l.push({ id: `dia:${hoy}`, tipo: 'dia' });
  // Un ciclo cerrado antes de su último día se cambió, no se completó.
  if (ciclo?.estado === 'terminado' && hoy >= fechaDelDia(ciclo.inicio, ciclo.dias - 1)) l.push({ id: `ciclo:${ciclo.id}`, tipo: 'ciclo' });
  if (camino) {
    for (const h of camino.hitos) if (h.alcanzado) l.push({ id: `hito:${yo}:${camino.direccion}:${h.pct}`, tipo: 'hito', pct: h.pct });
    if (camino.logrado) l.push({ id: `hito:${yo}:${camino.direccion}:meta:${camino.objetivoKg}`, tipo: 'hito', pct: null });
  }
  return l;
}

/** Qué celebrar ahora. `vistos` null = primera vez en este dispositivo: ciclos e hitos viejos no se celebran, el día de hoy sí.
 *  Si hay varios hitos nuevos, solo el último. */
export function porCelebrar(logros: Logro[], vistos: readonly string[] | null): Logro[] {
  const nuevos = logros.filter(l => (vistos ? !vistos.includes(l.id) : l.tipo === 'dia'));
  const ultimoHito = nuevos.filter(l => l.tipo === 'hito').at(-1);
  return nuevos.filter(l => l.tipo !== 'hito' || l === ultimoHito);
}
