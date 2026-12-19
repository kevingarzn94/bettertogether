import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';

/** Regla deslizable (estatura en vertical, peso en horizontal con marcas de 0,1 kg).
 *  Se arrastra con el dedo o el mouse, se mueve con las flechas del teclado y la cifra grande se puede escribir. */
export function Regla({ valor, min, max, paso, cadaEtiqueta, unidad, etiqueta, vertical, decimales = 0, alCambiar }: {
  valor: number;
  min: number;
  max: number;
  paso: number;
  /** Cada cuántas unidades va una marca larga con número. */
  cadaEtiqueta: number;
  unidad: string;
  etiqueta: string;
  vertical?: boolean;
  decimales?: number;
  alCambiar: (v: number) => void;
}) {
  const PX = vertical ? 7 : 9; // píxeles por paso
  const ajustar = (v: number) => Math.round(Math.min(max, Math.max(min, v)) / paso) * paso;
  const fijar = (v: number) => alCambiar(Number(ajustar(v).toFixed(decimales)));
  const arrastre = useRef<{ inicio: number; valor: number } | null>(null);
  const [texto, setTexto] = useState<string | null>(null);
  const fmt = (v: number) => v.toLocaleString('es-CO', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

  const abajo = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = { inicio: vertical ? e.clientY : e.clientX, valor };
  };
  const mover = (e: PointerEvent<HTMLDivElement>) => {
    if (!arrastre.current) return;
    const d = (vertical ? e.clientY : e.clientX) - arrastre.current.inicio;
    // La regla se mueve bajo la aguja: arrastrar a la izquierda sube el peso; arrastrar hacia arriba baja la estatura.
    fijar(arrastre.current.valor - (d / PX) * paso * (vertical ? -1 : 1));
  };
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    const grande = cadaEtiqueta;
    const mapa: Record<string, number> = { ArrowRight: paso, ArrowUp: paso, ArrowLeft: -paso, ArrowDown: -paso, PageUp: grande, PageDown: -grande };
    if (e.key in mapa) { e.preventDefault(); fijar(valor + mapa[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); fijar(min); }
    else if (e.key === 'End') { e.preventDefault(); fijar(max); }
  };

  // Solo se dibujan las etiquetas cercanas al valor (la regla de peso tiene 3.000+ marcas).
  const ventana = cadaEtiqueta * (vertical ? 4 : 6);
  const etiquetas: number[] = [];
  for (let v = Math.ceil((valor - ventana) / cadaEtiqueta) * cadaEtiqueta; v <= valor + ventana; v += cadaEtiqueta) if (v >= min && v <= max) etiquetas.push(v);
  const pos = (v: number) => ((v - min) / paso) * PX;
  const estilo = { '--px': `${PX}px`, '--mayor': `${(cadaEtiqueta / paso) * PX}px`, '--largo': `${pos(max)}px`, '--desplazar': `${-pos(valor)}px` } as CSSProperties;

  return (
    <div className={`regla${vertical ? ' regla--vertical' : ''}`} style={estilo}>
      <label className="regla__cifra">
        <span className="sr">{etiqueta} en {unidad}</span>
        <input inputMode="decimal" value={texto ?? fmt(valor)} onFocus={() => setTexto(fmt(valor))}
          onChange={e => setTexto(e.target.value)}
          onBlur={() => { const n = Number((texto ?? '').replace(',', '.')); if (Number.isFinite(n) && n > 0) fijar(n); setTexto(null); }}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur(); } }} />
        <span aria-hidden="true">{unidad}</span>
      </label>
      <div className="regla__ventana" role="slider" tabIndex={0} aria-label={etiqueta} aria-orientation={vertical ? 'vertical' : 'horizontal'}
        aria-valuemin={min} aria-valuemax={max} aria-valuenow={valor} aria-valuetext={`${fmt(valor)} ${unidad}`}
        onPointerDown={abajo} onPointerMove={mover} onPointerUp={() => { arrastre.current = null; }} onPointerCancel={() => { arrastre.current = null; }} onKeyDown={tecla}>
        <div className="regla__tira" aria-hidden="true">
          {etiquetas.map(v => <span key={v} className="regla__numero" style={{ [vertical ? 'bottom' : 'left']: pos(v) } as CSSProperties}>{v.toLocaleString('es-CO')}</span>)}
        </div>
        <span className="regla__aguja" aria-hidden="true" />
      </div>
    </div>
  );
}
