/** Anillo de avance en SVG. El valor también se dice en texto (no solo con color). */
export function Anillo({ valor, total, etiqueta, tam = 112 }: { valor: number; total: number; etiqueta: string; tam?: number }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  const p = total > 0 ? Math.min(1, valor / total) : 0;
  return (
    <figure className="anillo" style={{ width: tam, height: tam }}>
      <svg viewBox="0 0 100 100" role="img" aria-label={`${etiqueta}: ${valor} de ${total}`}>
        <circle cx="50" cy="50" r={r} className="anillo__fondo" />
        <circle cx="50" cy="50" r={r} className="anillo__valor" strokeDasharray={c} strokeDashoffset={c * (1 - p)} />
      </svg>
      <figcaption><strong>{valor}</strong><span>/{total}</span></figcaption>
    </figure>
  );
}
