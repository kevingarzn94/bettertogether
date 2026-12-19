import type { CSSProperties, ReactNode } from 'react';

/** Anillo de avance en SVG. El valor también se dice en texto (no solo con color).
 *  Por defecto muestra «valor/total»; con «children» se cambia el centro. */
export function Anillo({ valor, total, etiqueta, tam = 112, color, grosor, children }: {
  valor: number;
  total: number;
  etiqueta: string;
  tam?: number;
  color?: string;
  grosor?: number;
  children?: ReactNode;
}) {
  const r = 46;
  const c = 2 * Math.PI * r;
  const p = total > 0 ? Math.min(1, Math.max(0, valor / total)) : 0;
  const estilo = { width: tam, height: tam, '--color': color, '--grosor': grosor } as CSSProperties;
  return (
    <figure className="anillo" style={estilo}>
      <svg viewBox="0 0 100 100" role="img" aria-label={`${etiqueta}: ${valor} de ${total}`}>
        <circle cx="50" cy="50" r={r} className="anillo__fondo" />
        <circle cx="50" cy="50" r={r} className="anillo__valor" strokeDasharray={c} strokeDashoffset={c * (1 - p)} />
      </svg>
      <figcaption aria-hidden="true">{children ?? <><strong>{valor}</strong><span>/{total}</span></>}</figcaption>
    </figure>
  );
}
