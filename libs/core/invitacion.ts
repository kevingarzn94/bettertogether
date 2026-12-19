// Enlaces de invitación y de recomendación (lógica pura, sin navegador).
// El código lo crea crear_invitacion (18 bytes en base64 para URL: 24 caracteres). Sirve una vez y vence en 7 días.

const CODIGO = /^[A-Za-z0-9_-]{16,64}$/;

/** Mientras la persona crea su cuenta, el código se guarda en la pestaña como máximo este tiempo. */
export const VIDA_INVITACION_MS = 24 * 60 * 60 * 1000;

/** Código de «…#/unirme?codigo=…», de un enlace pegado completo o del código solo. Null si no parece un código. */
export function codigoDelEnlace(texto: string | null | undefined): string | null {
  const t = (texto ?? '').trim();
  if (!t) return null;
  const m = t.match(/[?&]codigo=([^&#\s]*)/);
  let crudo = m ? m[1] : t;
  try { crudo = decodeURIComponent(crudo); } catch { return null; }
  return CODIGO.test(crudo) ? crudo : null;
}

/** «Invitar a mi hogar»: abre la app en «Te invitaron a un hogar». `base` es la raíz de la app, sin «#». */
export const enlaceDeInvitacion = (base: string, codigo: string) => `${base}#/unirme?codigo=${encodeURIComponent(codigo)}`;

/** «Recomendar Better Together»: la bienvenida, sin código. Esa persona arma su propio hogar. */
export const enlaceDeRecomendacion = (base: string) => base;

/** Lo que se guarda en la pestaña: el código y cuándo llegó. */
export const invitacionGuardable = (codigo: string, ahora: number) => JSON.stringify({ codigo, guardado: ahora });

/** Lee lo guardado. Vencido, dañado o sin código válido → null (y quien llama lo borra). */
export function invitacionGuardada(crudo: string | null, ahora: number): string | null {
  if (!crudo) return null;
  try {
    const d = JSON.parse(crudo) as { codigo?: unknown; guardado?: unknown };
    if (typeof d.guardado !== 'number' || ahora - d.guardado > VIDA_INVITACION_MS || ahora < d.guardado) return null;
    return typeof d.codigo === 'string' ? codigoDelEnlace(d.codigo) : null;
  } catch {
    return null;
  }
}
