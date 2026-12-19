// Atajos de la interfaz para el ciclo de comida (CP-04b): generar el mercado con las metas del hogar y saber si se puede editar.
import { generarMercado, type CicloHogar, type Despensa, type Faltante } from '@core/ciclo.ts';
import { enNube, evitarDelHogar, metaParaPorcion, type Perfil } from './store';
import type { Sesion } from './sesion';

export function mercadoDelCiclo(ciclo: CicloHogar, perfiles: Perfil[], despensa: Despensa, faltantes: Faltante[]) {
  return generarMercado({
    ciclo, metas: perfiles.map(metaParaPorcion), evitar: evitarDelHogar(perfiles), despensa, faltantes, ahora: new Date().toISOString(),
  });
}

/** Los invitados del hogar solo leen (la base tampoco los deja escribir). */
export const soloLectura = (s: Pick<Sesion, 'hogar'>) => enNube() && s.hogar?.rol === 'invitado';

/** Con cuenta, ¿la base ya tiene las tablas de ciclos? */
export const faltaMigracion = (s: Pick<Sesion, 'ciclosDisponibles'>) => enNube() && !s.ciclosDisponibles;
