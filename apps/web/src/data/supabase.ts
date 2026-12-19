// Cliente de Supabase. Si faltan la URL o la llave publicable (.env en la raíz del repo), es null y la app sigue en modo local.
// PKCE y no implícito: la app usa rutas con «#», y el flujo implícito devuelve la sesión también en el «#».
// Con PKCE el enlace del correo vuelve con «?code=…» en la consulta y no choca con las rutas.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const llave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && llave
  ? createClient(url, llave, {
    auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
  })
  : null;

/** A dónde vuelven los enlaces de los correos: la raíz de la app (local o publicada), sin «#». */
export const urlDeRegreso = () => `${location.origin}${import.meta.env.BASE_URL}`;

/** Tras canjear el «?code=…» del enlace, lo quita de la barra de direcciones (conserva la ruta «#»). */
export function limpiarCodigoDeLaUrl() {
  if (!location.search) return;
  const p = new URLSearchParams(location.search);
  if (!p.has('code') && !p.has('error') && !p.has('error_description')) return;
  ['code', 'error', 'error_code', 'error_description'].forEach(k => p.delete(k));
  const resto = p.toString();
  history.replaceState(history.state, '', `${location.pathname}${resto ? `?${resto}` : ''}${location.hash}`);
}
