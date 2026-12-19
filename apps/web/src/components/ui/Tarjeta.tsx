import type { CSSProperties, ReactNode } from 'react';

/** Tarjeta del panel oscuro. «destacada» la invierte (blanca con tinta) para lo más importante de la pantalla. */
export function Tarjeta({ como: Como = 'section', destacada, ancha, className = '', style, children, ...aria }: {
  como?: 'section' | 'article' | 'div';
  destacada?: boolean;
  ancha?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  'aria-labelledby'?: string;
  'aria-label'?: string;
}) {
  const clases = ['tarjeta', destacada && 'tarjeta--destacada', ancha && 'tarjeta--ancha', className].filter(Boolean).join(' ');
  return <Como className={clases} style={style} {...aria}>{children}</Como>;
}
