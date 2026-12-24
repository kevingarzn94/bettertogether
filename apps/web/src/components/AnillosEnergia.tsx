import { useEffect, useState } from 'react';
import { reducirMovimiento } from '../lib/motion';

export interface AnilloPersona {
  id: string;
  nombre: string;
  color: string;
  /** 0–1: cuánto lleva del día. null: no comparte sus cifras (anillo sin números). */
  avance: number | null;
  /** Texto grande dentro del anillo («1.240») y su pie («kcal quedan»). */
  cifra?: string;
  pie?: string;
}

const R = 96, G = 16, PASO = 96;

/** Anillos entrelazados del hogar (Inicio.dc.html): uno por persona, el trazo muestra lo que lleva del día.
 *  Hasta 2 personas las cifras van dentro; con más, solo en la lista de al lado (siempre hay texto, no solo color). */
export function AnillosEnergia({ personas, etiqueta }: { personas: AnilloPersona[]; etiqueta: string }) {
  const lista = personas.slice(0, 3);
  const [listo, setListo] = useState(reducirMovimiento());
  useEffect(() => { const id = requestAnimationFrame(() => setListo(true)); return () => cancelAnimationFrame(id); }, []);
  const c = 2 * Math.PI * R;
  const ancho = 2 * R + G + (lista.length - 1) * PASO;
  const cx = (i: number) => R + G / 2 + i * PASO;
  const dentro = lista.length <= 2;
  const xTexto = (i: number) => (lista.length === 1 ? cx(0) : i === 0 ? cx(0) - 46 : cx(i) + 46);
  return (
    <svg className="anillos" viewBox={`0 0 ${ancho} ${2 * R + G}`} role="img" aria-label={etiqueta}>
      {lista.map((p, i) => (
        <circle key={`f${p.id}`} cx={cx(i)} cy={R + G / 2} r={R} className="anillos__fondo" strokeDasharray={p.avance === null ? '2 10' : undefined} />
      ))}
      {lista.map((p, i) => p.avance !== null && (
        <circle key={p.id} cx={cx(i)} cy={R + G / 2} r={R} className="anillos__valor" stroke={p.color} opacity={p.avance > 0.005 ? 1 : 0}
          strokeDasharray={`${(listo ? Math.min(1, p.avance) : 0) * c} ${c}`} transform={`rotate(-90 ${cx(i)} ${R + G / 2})`} />
      ))}
      {dentro && lista.map((p, i) => (
        <g key={`t${p.id}`} aria-hidden="true">
          <text x={xTexto(i)} y={R + G / 2 - 2} textAnchor="middle" className="anillos__cifra">{p.cifra ?? p.nombre}</text>
          <text x={xTexto(i)} y={R + G / 2 + 22} textAnchor="middle" className="anillos__pie">{p.pie ?? ''}</text>
        </g>
      ))}
    </svg>
  );
}
