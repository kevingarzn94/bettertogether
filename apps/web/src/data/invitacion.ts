// Invitación pendiente: el código del enlace «…#/unirme?codigo=…» mientras la persona crea su cuenta o inicia sesión.
// Vive en sessionStorage (solo esta pestaña) y como máximo 24 horas; se borra al usarlo, al descartarlo y al cerrar sesión.
// En cuanto se lee, el código sale de la barra de direcciones para que no quede en el historial.
import { codigoDelEnlace, invitacionGuardable, invitacionGuardada } from '@core/invitacion.ts';

const CLAVE = 'better-together:invitacion';

function leer(): string | null {
  try {
    const codigo = invitacionGuardada(sessionStorage.getItem(CLAVE), Date.now());
    if (!codigo) sessionStorage.removeItem(CLAVE);
    return codigo;
  } catch { return null; }
}

let codigo: string | null = leer();

export const invitacionPendiente = () => codigo;

export function guardarInvitacion(c: string) {
  codigo = c;
  try { sessionStorage.setItem(CLAVE, invitacionGuardable(c, Date.now())); } catch { /* sin almacenamiento: queda en memoria */ }
}

export function olvidarInvitacion() {
  codigo = null;
  try { sessionStorage.removeItem(CLAVE); } catch { /* nada */ }
}

/** Si la dirección es «#/unirme?codigo=…», guarda el código y deja solo «#/unirme». Devuelve true si llegó un enlace de invitación. */
export function tomarInvitacionDeLaUrl(): boolean {
  if (!location.hash.startsWith('#/unirme')) return false;
  const c = codigoDelEnlace(location.hash);
  if (location.hash !== '#/unirme') history.replaceState(history.state, '', `${location.pathname}${location.search}#/unirme`);
  if (c) guardarInvitacion(c);
  return true;
}
