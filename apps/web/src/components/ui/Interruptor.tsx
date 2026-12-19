import type { ReactNode } from 'react';

/** Interruptor accesible (role="switch"). Con «children» la etiqueta es visible; sin ella, pasar «etiqueta» para lectores de pantalla. */
export function Interruptor({ activo, alCambiar, children, etiqueta, deshabilitado }: {
  activo: boolean;
  alCambiar: (activo: boolean) => void;
  children?: ReactNode;
  etiqueta?: string;
  deshabilitado?: boolean;
}) {
  return (
    <label className="interruptor">
      <input type="checkbox" role="switch" checked={activo} disabled={deshabilitado} aria-label={children ? undefined : etiqueta}
        onChange={e => alCambiar(e.target.checked)} />
      {children && <span>{children}</span>}
    </label>
  );
}
