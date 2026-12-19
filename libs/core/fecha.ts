// Fecha de nacimiento en el registro (CP-03b): campos DD/MM/AAAA que avanzan solos, días válidos por mes y edad.
import { edadDesde } from './energia.ts';

export { edadDesde };

export const esBisiesto = (a: number) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;

/** Días del mes (mes 1–12). */
export function diasDelMes(anio: number, mes: number): number {
  if (mes === 2) return esBisiesto(anio) ? 29 : 28;
  return [4, 6, 9, 11].includes(mes) ? 30 : 31;
}

export type Parte = 'dia' | 'mes' | 'anio';

/** Solo dígitos y con su largo máximo. */
export const limpiarParte = (parte: Parte, valor: string) => valor.replace(/\D/g, '').slice(0, parte === 'anio' ? 4 : 2);

/** ¿Ya no cabe otro dígito útil? Día: 2 dígitos o empieza por 4–9. Mes: 2 dígitos o empieza por 2–9. Año: 4 dígitos. */
export function parteCompleta(parte: Parte, valor: string): boolean {
  if (parte === 'anio') return valor.length === 4;
  if (valor.length === 2) return true;
  return valor.length === 1 && (parte === 'dia' ? +valor > 3 : +valor > 1);
}

/** DD, MM, AAAA → AAAA-MM-DD si la fecha existe y no es futura; si no, null. */
export function fechaDePartes(dia: string, mes: string, anio: string, hoy: string): string | null {
  const d = +dia, m = +mes, a = +anio;
  if (!/^\d{4}$/.test(anio) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= diasDelMes(a, m))) return null;
  const iso = `${anio}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return iso <= hoy && a >= 1900 ? iso : null;
}

export function partesDeFecha(iso: string): { dia: string; mes: string; anio: string } {
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  return ok ? { dia: iso.slice(8, 10), mes: iso.slice(5, 7), anio: iso.slice(0, 4) } : { dia: '', mes: '', anio: '' };
}
