import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { reducirMovimiento } from './motion';

// Rutas por hash: GitHub Pages no reescribe rutas de una SPA.
export type Ruta = '/' | '/comida' | '/mercado' | '/movimiento' | '/progreso' | '/perfil' | '/nuevo'
  | '/entrar' | '/crear-cuenta' | '/codigo' | '/olvide' | '/nueva-clave' | '/unirme' | '/lab-3d';
const RUTAS: Ruta[] = ['/', '/comida', '/mercado', '/movimiento', '/progreso', '/perfil', '/nuevo', '/entrar', '/crear-cuenta', '/codigo', '/olvide', '/nueva-clave', '/unirme', '/lab-3d'];
/** Pantallas de cuenta: no llevan menú. */
export const RUTAS_DE_CUENTA: Ruta[] = ['/entrar', '/crear-cuenta', '/codigo', '/olvide', '/nueva-clave', '/unirme'];
// «#/unirme?codigo=…»: la ruta es lo de antes del «?» (data/invitacion.ts lee y quita el código).
const actual = (): Ruta => {
  const r = (location.hash.replace(/^#/, '').split('?')[0] || '/') as Ruta;
  return RUTAS.includes(r) ? r : '/';
};

export function useRuta(): Ruta {
  const [ruta, setRuta] = useState<Ruta>(actual);
  useEffect(() => {
    const cambio = () => {
      const siguiente = actual();
      const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
      if (doc.startViewTransition && !reducirMovimiento()) doc.startViewTransition(() => flushSync(() => setRuta(siguiente)));
      else setRuta(siguiente);
      window.scrollTo({ top: 0 });
      requestAnimationFrame(() => document.getElementById('principal')?.focus({ preventScroll: true }));
    };
    addEventListener('hashchange', cambio);
    return () => removeEventListener('hashchange', cambio);
  }, []);
  return ruta;
}

export const ir = (ruta: Ruta) => { location.hash = ruta; };
