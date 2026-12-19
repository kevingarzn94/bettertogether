// Historial de peso y tendencia (docs/calculos.md: la tendencia, no el dato de un día).
import { limpiarPesos, type RegistroPeso } from './estado.ts';

export type { RegistroPeso };

/** Agrega o reemplaza el registro del día y deja la lista en orden. Un peso fuera de 25–350 kg no se guarda. */
export function registrarPeso(lista: RegistroPeso[], fecha: string, pesoKg: number): RegistroPeso[] {
  const redondeado = Math.round(pesoKg * 10) / 10;
  return limpiarPesos([...lista.filter(r => r.fecha !== fecha), { fecha, pesoKg: redondeado }]);
}

export const quitarPeso = (lista: RegistroPeso[], fecha: string) => lista.filter(r => r.fecha !== fecha);

const dia = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;

export interface PuntoTendencia extends RegistroPeso { promedio: number; registros: number }

/**
 * Promedio móvil por calendario: para cada registro, el promedio de los registros de esa fecha y los `dias - 1` días anteriores.
 * Los días sin registro no cuentan (no se inventan valores). Redondeado a 0,1 kg.
 */
export function promedioMovil(lista: RegistroPeso[], dias = 7): PuntoTendencia[] {
  const orden = limpiarPesos(lista);
  return orden.map(r => {
    const hasta = dia(r.fecha);
    const ventana = orden.filter(x => { const d = dia(x.fecha); return d <= hasta && d > hasta - dias; });
    const promedio = ventana.reduce((n, x) => n + x.pesoKg, 0) / ventana.length;
    return { ...r, promedio: Math.round(promedio * 10) / 10, registros: ventana.length };
  });
}

/** Cambio de la tendencia entre el primer y el último punto (kg). Null si hay menos de 2 registros. */
export function cambioTendencia(lista: RegistroPeso[], dias = 7): number | null {
  const t = promedioMovil(lista, dias);
  if (t.length < 2) return null;
  return Math.round((t[t.length - 1].promedio - t[0].promedio) * 10) / 10;
}

/** «En 4 semanas»: cambio de la tendencia entre hace `dias` días (o el registro más cercano anterior) y hoy. Null sin historia suficiente. */
export function cambioEnDias(lista: RegistroPeso[], dias = 28): number | null {
  const t = promedioMovil(lista);
  if (t.length < 2) return null;
  const ultimo = t[t.length - 1];
  const limite = dia(ultimo.fecha) - dias;
  const antes = [...t].reverse().find(p => dia(p.fecha) <= limite) ?? null;
  if (!antes) return null;
  return Math.round((ultimo.promedio - antes.promedio) * 10) / 10;
}
