import type { ReactNode } from 'react';

/** Botón tipo píldora que se activa y desactiva. El estado se anuncia con aria-pressed y se ve invertido (no solo por color). */
export function Chip({ activo, alCambiar, children, deshabilitado }: {
  activo: boolean;
  alCambiar: (activo: boolean) => void;
  children: ReactNode;
  deshabilitado?: boolean;
}) {
  return (
    <button type="button" className="chip chip--boton" aria-pressed={activo} disabled={deshabilitado} onClick={() => alCambiar(!activo)}>
      {children}
    </button>
  );
}
