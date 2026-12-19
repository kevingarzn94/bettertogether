import { formato, useContador } from '../lib/motion';

export function Numero({ valor, unidad }: { valor: number; unidad?: string }) {
  const n = useContador(valor);
  return (
    <span className="numero">
      <span aria-hidden="true">{formato(n)}</span>
      <span className="sr">{formato(valor)}</span>
      {unidad && <small>{unidad}</small>}
    </span>
  );
}
