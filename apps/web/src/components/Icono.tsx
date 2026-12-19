import { ICONOS, type NombreIcono } from './iconos';

/**
 * Íconos de la app: una sola familia (Tabler Icons, MIT), mismo trazo y mismo grosor en todas partes.
 * Para agregar uno: scripts/iconos-tabler.mjs. Nada de emojis en la interfaz.
 */
export function Icono({ nombre, tam = 24, grosor = 1.75, className }: { nombre: NombreIcono; tam?: number; grosor?: number; className?: string }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={grosor}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className}>
      <path d={ICONOS[nombre]} />
    </svg>
  );
}

export type { NombreIcono };
