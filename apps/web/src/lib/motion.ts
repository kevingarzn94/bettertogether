import { useEffect, useRef, useState } from 'react';

export const reducirMovimiento = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Cuenta desde 0 hasta el valor con una curva suave; sin movimiento, muestra el valor directo. */
export function useContador(valor: number, duracion = 1100): number {
  const [n, setN] = useState(() => (reducirMovimiento() ? valor : 0));
  const desde = useRef(0);
  useEffect(() => {
    if (reducirMovimiento()) { setN(valor); return; }
    const inicio = performance.now();
    const origen = desde.current;
    let id = 0;
    const paso = (t: number) => {
      const p = Math.min(1, (t - inicio) / duracion);
      const e = 1 - Math.pow(1 - p, 4);
      setN(Math.round(origen + (valor - origen) * e));
      if (p < 1) id = requestAnimationFrame(paso);
      else desde.current = valor;
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [valor, duracion]);
  return n;
}

export const formato = (n: number) => n.toLocaleString('es-CO');

export function saludo(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}
