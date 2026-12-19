import type { CSSProperties } from 'react';
import { iniciales } from '@core/nube.ts';
import type { Perfil } from '../data/store';
import { useSesion } from '../data/sesion';

/** Foto (URL firmada, solo con cuenta) o, si no hay, las iniciales sobre el color de la persona. */
export function Avatar({ perfil, tam = 44, className = '' }: { perfil: Pick<Perfil, 'id' | 'nombre' | 'apellido' | 'color'>; tam?: number; className?: string }) {
  const { fotos } = useSesion();
  const url = fotos[perfil.id];
  const estilo = { '--tam': `${tam}px`, background: perfil.color } as CSSProperties;
  return (
    <span className={`avatar-foto ${className}`} style={estilo} aria-hidden="true">
      {url ? <img src={url} alt="" width={tam} height={tam} loading="lazy" decoding="async" /> : iniciales(perfil.nombre, perfil.apellido)}
    </span>
  );
}
