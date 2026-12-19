// La semana en Inicio: un día cuenta como «día con algo bueno» con al menos un hábito marcado (CP-04a).
// Siempre se dice cuántos («2 de 5»), no solo con color.
import type { HabitoId } from './estado.ts';

export const TOTAL_HABITOS = 5;
const CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export interface DiaSemana {
  fecha: string;
  corto: string;
  numero: number;
  hechos: number;
  estado: 'algo' | 'nada' | 'futuro';
  hoy: boolean;
}

const aUTC = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const aISO = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Lunes a domingo de la semana de `hoy` (AAAA-MM-DD), con los hábitos de cada día. */
export function semana(hoy: string, habitos: Record<string, HabitoId[]> | undefined): DiaSemana[] {
  const t = aUTC(hoy);
  const lunes = t - ((new Date(t).getUTCDay() + 6) % 7) * 86400000;
  return CORTOS.map((corto, i) => {
    const fecha = aISO(lunes + i * 86400000);
    const hechos = new Set(habitos?.[fecha] ?? []).size;
    const estado = fecha > hoy ? 'futuro' : hechos > 0 ? 'algo' : 'nada';
    return { fecha, corto, numero: +fecha.slice(8, 10), hechos, estado, hoy: fecha === hoy };
  });
}

/** Texto para lectores de pantalla y para mostrar: «Miércoles 16: 2 de 5». */
export const textoDia = (d: DiaSemana) =>
  d.estado === 'futuro' ? 'todavía no llega' : d.hechos > 0 ? `día con algo bueno, ${d.hechos} de ${TOTAL_HABITOS}` : 'sin registro';

export const diasConAlgo = (s: DiaSemana[]) => s.filter(d => d.estado === 'algo').length;
