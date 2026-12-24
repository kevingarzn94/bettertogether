// Mientras la base no tenga las tablas de entrenamiento (migración 20261224000007), lo de cada cuenta queda en este
// dispositivo, en su propia clave. En cuanto existan, data/nube.ts lo sube y borra esta copia.
import { limpiarEntreno, type Entreno } from '@core/rutina.ts';

const clave = (yo: string) => `better-together:entreno:v1:${yo}`;

export function leerDelDispositivo(yo: string): Entreno | null {
  try { const x = localStorage.getItem(clave(yo)); return x ? limpiarEntreno(JSON.parse(x)) : null; } catch { return null; }
}
export function guardarEnDispositivo(yo: string, e: Entreno) {
  try { localStorage.setItem(clave(yo), JSON.stringify(e)); } catch { /* sin almacenamiento: sigue en memoria */ }
}
export function borrarDelDispositivo(yo: string) {
  try { localStorage.removeItem(clave(yo)); } catch { /* nada */ }
}
