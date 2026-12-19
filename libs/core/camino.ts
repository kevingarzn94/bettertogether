// «Mi camino» (CP-04a): del primer peso registrado al peso objetivo, con hitos cada 5 % del peso inicial.
// El avance usa la tendencia (promedio de 7 días), no el peso de un día. Las fechas son un rango a un ritmo
// sostenible (0,5–1 % del peso por semana), nunca una fecha exacta.
import { promedioMovil, type RegistroPeso } from './peso.ts';

export interface Hito { pct: number; kg: number; alcanzado: boolean }

export interface Camino {
  inicioKg: number;
  actualKg: number;
  objetivoKg: number;
  direccion: 'bajar' | 'subir';
  /** Cambio total previsto, en % del peso inicial. */
  totalPct: number;
  /** Cuánto se ha avanzado hacia la meta, en % del peso inicial (0 si va en sentido contrario). */
  llevaPct: number;
  /** 0–1. */
  avance: number;
  /** Hitos intermedios (5 %, 10 %…) antes de la meta. */
  hitos: Hito[];
  logrado: boolean;
}

const d1 = (n: number) => Math.round(n * 10) / 10;

export function camino(pesos: RegistroPeso[], objetivoKg: number | null | undefined): Camino | null {
  if (objetivoKg == null || !Number.isFinite(objetivoKg)) return null;
  const t = promedioMovil(pesos);
  if (!t.length) return null;
  const inicioKg = t[0].pesoKg;
  const actualKg = t[t.length - 1].promedio;
  const total = objetivoKg - inicioKg;
  if (Math.abs(total) < 0.1) return null;
  const direccion = total < 0 ? 'bajar' : 'subir';
  const signo = Math.sign(total);
  const movido = Math.max(0, (actualKg - inicioKg) * signo);
  const totalPct = (Math.abs(total) / inicioKg) * 100;
  const llevaPct = (movido / inicioKg) * 100;
  const hitos: Hito[] = [];
  for (let pct = 5; pct < totalPct - 0.5; pct += 5) {
    hitos.push({ pct, kg: d1(inicioKg * (1 + (signo * pct) / 100)), alcanzado: llevaPct >= pct });
  }
  const avance = Math.min(1, movido / Math.abs(total));
  return { inicioKg, actualKg, objetivoKg, direccion, totalPct: d1(totalPct), llevaPct: d1(llevaPct), avance, hitos, logrado: avance >= 1 };
}

export interface RangoFechas { semanasMin: number; semanasMax: number; desde: string; hasta: string }

/** Rango estimado para llegar de `actualKg` a `objetivoKg` a 0,5–1 % del peso por semana. */
export function rangoFechas(actualKg: number, objetivoKg: number, hoy: string): RangoFechas | null {
  const diff = Math.abs(objetivoKg - actualKg);
  if (!(actualKg > 0) || diff < 0.1) return null;
  const semanasMin = Math.max(1, Math.ceil(diff / (actualKg * 0.01)));
  const semanasMax = Math.max(semanasMin, Math.ceil(diff / (actualKg * 0.005)));
  const base = Date.UTC(+hoy.slice(0, 4), +hoy.slice(5, 7) - 1, +hoy.slice(8, 10));
  const en = (s: number) => new Date(base + s * 7 * 86400000).toISOString().slice(0, 10);
  return { semanasMin, semanasMax, desde: en(semanasMin), hasta: en(semanasMax) };
}
