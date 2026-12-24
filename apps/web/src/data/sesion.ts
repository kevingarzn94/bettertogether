// Cuentas y sesión. Sin Supabase configurado (cliente null), fase «sin-nube» y la app es la de siempre (modo local).
// La contraseña solo vive en el estado del formulario: aquí se pasa a Supabase y no se guarda. Supabase guarda en
// el navegador el token de sesión, nunca la contraseña.
import { useSyncExternalStore } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { datosDeRegistro, nombreDeHogar, planSubida, rutaAvatar, type Tarjeta } from '@core/nube.ts';
import { codigoDelEnlace } from '@core/invitacion.ts';
import { factorPorcion } from '@core/factor.ts';
import { limpiarCodigoDeLaUrl, supabase, urlDeRegreso } from './supabase';
import * as nube from './nube';
import { conectarNube, desconectarNube, esperarEscrituras, estadoLocal, marcarSubido, metaParaPorcion } from './store';
import { guardarInvitacion, invitacionPendiente, olvidarInvitacion, tomarInvitacionDeLaUrl } from './invitacion';
import { ir } from '../lib/router';

export type Fase = 'sin-nube' | 'cargando' | 'sin-sesion' | 'con-sesion';
export type TipoCodigo = 'signup' | 'recovery';

export interface Sesion {
  fase: Fase;
  usuario: User | null;
  hogar: nube.Hogar | null;
  tarjetas: Tarjeta[];
  compartoCon: string[];
  meComparten: string[];
  tienePerfil: boolean;
  /** La persona dijo «ninguno de estos soy yo» (o no hay perfiles locales): va directo al asistente. */
  sinElegir: boolean;
  /** Llegó desde el enlace o el código de recuperación: debe poner una contraseña nueva. */
  recuperando: boolean;
  /** Fotos con URL firmada, por user_id. */
  fotos: Record<string, string>;
  aviso: string | null;
  /** No se pudo leer la cuenta: no se muestra nada que pueda sobrescribirla (como subir un perfil local). */
  errorCarga: string | null;
  /** Hay un código de invitación pendiente (enlace «Invitar a mi hogar» o código escrito en Perfil). */
  invitacion: boolean;
  /** La invitación pendiente es de mi propio hogar (null: aún no se sabe o no aplica). */
  invitacionMia: boolean | null;
  /** Acaba de cerrar sesión: se ve la bienvenida, no el modo de prueba, hasta que elija «Probar sin cuenta». */
  salio: boolean;
  /** false si la base todavía no tiene las tablas de ciclos (migración 20261219000006 sin aplicar). */
  ciclosDisponibles: boolean;
  /** false si la base todavía no tiene las tablas de entrenamiento (migración 20261224000007 sin aplicar): queda en el dispositivo. */
  entrenoDisponible: boolean;
}

tomarInvitacionDeLaUrl();

let s: Sesion = {
  fase: supabase ? 'cargando' : 'sin-nube', usuario: null, hogar: null, tarjetas: [], compartoCon: [], meComparten: [],
  tienePerfil: false, sinElegir: false, recuperando: false, fotos: {}, aviso: null, errorCarga: null,
  invitacion: !!invitacionPendiente(), invitacionMia: null, salio: false, ciclosDisponibles: true, entrenoDisponible: true,
};
let planId: string | null = null;
let menuPendiente: ReturnType<typeof planSubida>['menu'] = null;
const oyentes = new Set<() => void>();
const fijar = (cambios: Partial<Sesion>) => { s = { ...s, ...cambios }; oyentes.forEach(f => f()); };

export function useSesion(): Sesion {
  return useSyncExternalStore(f => { oyentes.add(f); return () => oyentes.delete(f); }, () => s);
}

export const avisar = (texto: string | null) => fijar({ aviso: texto });

const mensaje = (e: unknown) => {
  const t = e instanceof Error ? e.message : String(e);
  if (/invalid login credentials/i.test(t)) return 'Correo o contraseña incorrectos.';
  if (/email not confirmed/i.test(t)) return 'Falta confirmar tu correo.';
  if (/token has expired|invalid.*otp|otp.*invalid/i.test(t)) return 'El código no es válido o ya venció. Pide uno nuevo.';
  if (/rate limit|too many/i.test(t)) return 'Demasiados intentos. Espera un momento y vuelve a intentar.';
  if (/password.*(at least|characters)/i.test(t)) return 'La contraseña es muy corta.';
  if (/failed to fetch|network/i.test(t)) return 'Sin conexión con el servidor. Revisa tu internet.';
  if (/invitación no válida|vencida/i.test(t)) return 'La invitación no es válida, ya se usó o venció. Pide un enlace nuevo.';
  if (/más integrantes/i.test(t)) return 'Tu hogar actual tiene más personas: por ahora no puedes cambiarte a otro hogar.';
  return t;
};

// ───────────── Carga ─────────────
let cargando: Promise<void> | null = null;

export function recargar(): Promise<void> {
  const sb = supabase;
  const usuario = s.usuario;
  if (!sb || !usuario) return Promise.resolve();
  cargando ??= (async () => {
    try {
      const c = await nube.cargar(sb, usuario.id);
      planId = c.planId;
      const yo = usuario.id;
      conectarNube(
        nube.escritor(sb, yo, { entrenoDisponible: c.entrenoDisponible, hogarId: () => s.hogar?.id ?? null, planId: () => planId, fijarPlan: id => { planId = id; } }),
        c.estado,
        e => { avisar(`No se pudo guardar: ${mensaje(e)}. Vuelvo a cargar lo último.`); void recargar(); },
      );
      fijar({ fase: 'con-sesion', hogar: c.hogar, tarjetas: c.tarjetas, compartoCon: c.compartoCon, meComparten: c.meComparten, tienePerfil: c.tienePerfil, errorCarga: null, ciclosDisponibles: c.ciclosDisponibles, entrenoDisponible: c.entrenoDisponible });
      void cargarFotos(c.tarjetas.map(t => t.user_id).concat(yo));
      await revisarInvitacion();
    } catch (e) {
      fijar({ fase: 'con-sesion', errorCarga: mensaje(e) });
    } finally {
      cargando = null;
    }
  })();
  return cargando;
}

/** Con hogar y una invitación pendiente: ¿es de mi propio hogar? Así se dice «Ya estás en este hogar» y no «vas a dejar tu hogar». */
async function revisarInvitacion() {
  const codigo = invitacionPendiente();
  if (!supabase || !codigo || !s.hogar) { if (s.invitacionMia !== null) fijar({ invitacionMia: null }); return; }
  fijar({ invitacionMia: null });
  try { fijar({ invitacionMia: await nube.invitacionEsDeMiHogar(supabase, codigo) }); }
  catch { fijar({ invitacionMia: false }); } // si no se puede saber, sigue el camino normal: la base no hace nada si ya está ahí
}

async function cargarFotos(ids: string[]) {
  if (!supabase) return;
  const unicos = [...new Set(ids)];
  const urls = await nube.urlsDeFotos(supabase, unicos.map(rutaAvatar));
  fijar({ fotos: Object.fromEntries(unicos.filter(id => urls[rutaAvatar(id)]).map(id => [id, urls[rutaAvatar(id)]])) });
}

function alCambiarSesion(sesion: Session | null) {
  const antes = s.usuario?.id;
  if (!sesion) {
    planId = null;
    if (s.fase !== 'sin-sesion') desconectarNube();
    fijar({ fase: 'sin-sesion', usuario: null, hogar: null, tarjetas: [], compartoCon: [], meComparten: [], tienePerfil: false, sinElegir: false, recuperando: false, fotos: {}, errorCarga: null });
    return;
  }
  const nueva = antes !== sesion.user.id;
  // Cuenta recién abierta (por ejemplo, al crearla desde el modo local): «Cargando…» hasta tener sus datos.
  fijar({ usuario: sesion.user, ...(nueva ? { fase: 'cargando' as Fase } : {}) });
  if (nueva || s.fase === 'cargando') void recargar();
}

if (supabase) {
  // No llamar a Supabase dentro del oyente (puede bloquearse): se difiere con setTimeout.
  supabase.auth.onAuthStateChange((evento, sesion) => {
    setTimeout(() => {
      limpiarCodigoDeLaUrl();
      if (evento === 'PASSWORD_RECOVERY') { fijar({ recuperando: true }); ir('/nueva-clave'); }
      if (evento === 'SIGNED_IN' && sesion && ['/entrar', '/crear-cuenta', '/codigo'].includes(location.hash.slice(1))) ir('/');
      alCambiarSesion(sesion);
    }, 0);
  });
  // Un enlace de invitación abierto con la app ya abierta.
  addEventListener('hashchange', () => { if (tomarInvitacionDeLaUrl()) { fijar({ invitacion: !!invitacionPendiente() }); void revisarInvitacion(); } });
  // Al volver a la pestaña se lee lo último (el menú usa «gana la última escritura»).
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && s.fase === 'con-sesion') void recargar(); });
}

// ───────────── Cuenta ─────────────
let correoPendiente = '';
let tipoPendiente: TipoCodigo = 'signup';
export const codigoPendiente = () => ({ correo: correoPendiente, tipo: tipoPendiente });

const requerido = () => {
  if (!supabase) throw new Error('Las cuentas no están configuradas en esta versión.');
  return supabase;
};

export async function crearCuenta(d: { nombre: string; apellido: string; celular: string | null; correo: string; clave: string }): Promise<string | null> {
  try {
    const { data, error } = await requerido().auth.signUp({
      email: d.correo.trim(), password: d.clave,
      options: { emailRedirectTo: urlDeRegreso(), data: { nombre: d.nombre.trim(), apellido: d.apellido.trim(), celular: d.celular } },
    });
    if (error) throw error;
    correoPendiente = d.correo.trim();
    tipoPendiente = 'signup';
    // Con «Confirm email» apagado, signUp devuelve sesión: el oyente de sesión lleva al primer inicio
    // («¿Cuál de estos perfiles eres tú?» o el asistente). Si algún día se enciende, no hay sesión: «Revisa tu correo».
    if (!data.session) ir('/codigo');
    return null;
  } catch (e) { return mensaje(e); }
}

export async function entrar(correo: string, clave: string): Promise<string | null> {
  try {
    const { error } = await requerido().auth.signInWithPassword({ email: correo.trim(), password: clave });
    if (error) {
      if (/email not confirmed/i.test(error.message)) {
        correoPendiente = correo.trim();
        tipoPendiente = 'signup';
        await requerido().auth.resend({ type: 'signup', email: correoPendiente, options: { emailRedirectTo: urlDeRegreso() } });
        ir('/codigo');
        return null;
      }
      throw error;
    }
    return null;
  } catch (e) { return mensaje(e); }
}

export async function verificarCodigo(tipo: TipoCodigo, correo: string, codigo: string): Promise<string | null> {
  try {
    const { error } = await requerido().auth.verifyOtp({ email: correo.trim(), token: codigo.replace(/\s/g, ''), type: tipo });
    if (error) throw error;
    if (tipo === 'recovery') { fijar({ recuperando: true }); ir('/nueva-clave'); } else ir('/');
    return null;
  } catch (e) { return mensaje(e); }
}

export async function reenviar(tipo: TipoCodigo, correo: string): Promise<string | null> {
  try {
    const sb = requerido();
    const { error } = tipo === 'signup'
      ? await sb.auth.resend({ type: 'signup', email: correo.trim(), options: { emailRedirectTo: urlDeRegreso() } })
      : await sb.auth.resetPasswordForEmail(correo.trim(), { redirectTo: urlDeRegreso() });
    if (error) throw error;
    return null;
  } catch (e) { return mensaje(e); }
}

/** Envía el correo de recuperación. Se queda en la pantalla: el camino principal es el enlace (en este mismo navegador);
 *  el código es secundario, para cuando haya correo propio con {{ .Token }} en la plantilla (CP-05). */
export async function olvide(correo: string): Promise<string | null> {
  correoPendiente = correo.trim();
  tipoPendiente = 'recovery';
  return reenviar('recovery', correo);
}

/** «¿Te llegó un código?»: abre la pantalla de código para recuperar la contraseña. */
export function irACodigoDeRecuperacion(correo: string) {
  correoPendiente = correo.trim();
  tipoPendiente = 'recovery';
  ir('/codigo');
}

export async function nuevaClave(clave: string): Promise<string | null> {
  try {
    const { error } = await requerido().auth.updateUser({ password: clave });
    if (error) throw error;
    fijar({ recuperando: false });
    ir('/');
    return null;
  } catch (e) { return mensaje(e); }
}

/** Cierra sesión: se olvida en memoria todo lo de la cuenta (y la invitación pendiente) y se vuelve a la bienvenida. */
export async function salir() {
  if (!supabase) return;
  olvidarInvitacion();
  fijar({ salio: true, invitacion: false });
  await supabase.auth.signOut({ scope: 'local' });
  ir('/');
}

/** «Probar sin cuenta» desde la bienvenida: vuelve el modo de prueba de este navegador. */
export const seguirSinCuenta = () => fijar({ salio: false });

/** Nombre, apellido y celular que la persona escribió al crear la cuenta. */
export const datosDeLaCuenta = () => datosDeRegistro(s.usuario?.user_metadata);

// ───────────── Primer inicio de sesión ─────────────
export const ningunoSoyYo = () => fijar({ sinElegir: true });

/** «Este perfil soy yo»: sube solo ese perfil, su salud, sus hábitos y su peso, y registra el consentimiento. */
export async function subirPerfilLocal(perfilId: string): Promise<string | null> {
  const sb = supabase;
  const usuario = s.usuario;
  if (!sb || !usuario) return 'Sin sesión';
  try {
    const local = estadoLocal();
    const p = local.perfiles.find(x => x.id === perfilId);
    const cuenta = datosDeLaCuenta();
    const subida = planSubida(local, perfilId, usuario.id, {
      factorPorcion: p ? factorPorcion(metaParaPorcion(p)) : null,
      celular: cuenta.celular,
      hogarTieneMenu: false,
    });
    sinError(await sb.from('profiles').upsert(subida.perfil, { onConflict: 'user_id' }));
    sinError(await sb.from('health_notes').upsert(subida.salud, { onConflict: 'user_id' }));
    if (subida.habitos.length) sinError(await sb.from('habit_logs').upsert(subida.habitos, { onConflict: 'user_id,fecha' }));
    if (subida.pesos.length) sinError(await sb.from('weight_entries').upsert(subida.pesos, { onConflict: 'user_id,fecha' }));
    if (subida.comidas.length) sinError(await sb.from('meal_checks').upsert(subida.comidas, { onConflict: 'user_id,fecha,comida' }));
    await nube.consentir(sb, usuario.id, ['subir_datos_locales'], true);
    marcarSubido(perfilId);
    menuPendiente = subida.menu;
    if (menuPendiente && s.hogar) { await nube.subirMenuSiNoHay(sb, usuario.id, s.hogar.id, menuPendiente); menuPendiente = null; }
    await recargar();
    return null;
  } catch (e) { return mensaje(e); }
}

function sinError(r: { error: { message: string } | null }) { if (r.error) throw new Error(r.error.message); }

// ───────────── Hogar ─────────────
async function despuesDeEntrarAlHogar(hogarId: string) {
  const sb = supabase!;
  if (menuPendiente && s.usuario) { await nube.subirMenuSiNoHay(sb, s.usuario.id, hogarId, menuPendiente); menuPendiente = null; }
  await recargar();
}

let preparando: Promise<void> | null = null;

/**
 * Paso automático del alta (ver primerPaso en libs/core/nube.ts):
 * · «unirse»: entra al hogar de la invitación pendiente (si estaba sola en su hogar, ese hogar se borra en la base).
 * · «crear-hogar»: crea su hogar, «Hogar de <nombre>».
 */
export function prepararHogar(paso: 'unirse' | 'crear-hogar', nombre: string): Promise<void> {
  const sb = supabase;
  if (!sb) return Promise.resolve();
  preparando ??= (async () => {
    try {
      await esperarEscrituras(); // el perfil recién creado debe estar guardado antes de volver a leer la cuenta
      if (paso === 'unirse') {
        const codigo = invitacionPendiente();
        olvidarInvitacion();
        fijar({ invitacion: false });
        if (!codigo) return;
        try {
          await despuesDeEntrarAlHogar(await nube.unirme(sb, codigo));
        } catch (e) {
          avisar(mensaje(e)); // sin hogar, el siguiente paso le crea el suyo
          await recargar();
        }
        return;
      }
      try {
        await despuesDeEntrarAlHogar(await nube.crearHogar(sb, nombreDeHogar(nombre)));
      } catch (e) {
        if (/ya tienes un hogar/i.test(String(e))) await recargar(); // lo creó otra pestaña
        else throw e;
      }
    } catch (e) {
      fijar({ errorCarga: mensaje(e) });
    } finally {
      preparando = null;
    }
  })();
  return preparando;
}

/** Perfil → «Unirme al hogar de alguien»: acepta el código o el enlace completo. La app avisa antes si hay que dejar un hogar. */
export function usarCodigo(texto: string): string | null {
  const codigo = codigoDelEnlace(texto);
  if (!codigo) return 'Ese código no se ve bien. Pega el enlace completo o el código que te enviaron.';
  guardarInvitacion(codigo);
  fijar({ invitacion: true });
  void revisarInvitacion();
  return null;
}

/** «Quedarme en mi hogar»: descarta la invitación pendiente. */
export function descartarInvitacion() {
  olvidarInvitacion();
  fijar({ invitacion: false, invitacionMia: null });
}

/** «Salir del hogar»: queda en un hogar propio nuevo y vacío. Si era la última persona, el anterior se borra con su menú. */
export async function salirDelHogar(nombre: string): Promise<string | null> {
  try {
    await nube.salirDelHogar(requerido(), nombreDeHogar(nombre));
    await recargar();
    return null;
  } catch (e) { return mensaje(e); }
}

export async function renombrarHogar(nombre: string): Promise<string | null> {
  try {
    const limpio = nombre.trim().slice(0, 60);
    if (!limpio) throw new Error('Escribe un nombre para el hogar.');
    if (!s.hogar) throw new Error('Sin hogar');
    await nube.renombrarHogar(requerido(), s.hogar.id, limpio);
    fijar({ hogar: { ...s.hogar, nombre: limpio } });
    return null;
  } catch (e) { return mensaje(e); }
}

export async function invitar(rol: 'integrante' | 'invitado', correo?: string): Promise<{ codigo?: string; error?: string }> {
  try {
    if (!s.hogar) throw new Error('Sin hogar');
    return { codigo: await nube.invitar(requerido(), s.hogar.id, rol, correo) };
  } catch (e) { return { error: mensaje(e) }; }
}

export async function compartirCon(otro: string, activo: boolean): Promise<string | null> {
  try {
    if (!s.usuario) throw new Error('Sin sesión');
    await nube.compartir(requerido(), s.usuario.id, otro, activo);
    await recargar();
    return null;
  } catch (e) { return mensaje(e); }
}

// ───────────── Foto ─────────────
export async function subirFoto(imagen: Blob): Promise<string | null> {
  try {
    const sb = requerido();
    const yo = s.usuario?.id;
    if (!yo) throw new Error('Sin sesión');
    const ruta = rutaAvatar(yo);
    // La ruta se llama avatar.webp siempre (la usa profiles.avatar_path), pero el archivo puede ser JPEG: Storage lo sirve con su tipo real.
    const { error } = await sb.storage.from('avatars').upload(ruta, imagen, { upsert: true, contentType: imagen.type || 'image/jpeg', cacheControl: '3600' });
    if (error) throw error;
    sinError(await sb.from('profiles').update({ avatar_path: ruta }).eq('user_id', yo));
    await cargarFotos([...Object.keys(s.fotos), yo]);
    return null;
  } catch (e) { return mensaje(e); }
}

export async function quitarFoto(): Promise<string | null> {
  try {
    const sb = requerido();
    const yo = s.usuario?.id;
    if (!yo) throw new Error('Sin sesión');
    const { error } = await sb.storage.from('avatars').remove([rutaAvatar(yo)]);
    if (error) throw error;
    sinError(await sb.from('profiles').update({ avatar_path: null }).eq('user_id', yo));
    const { [yo]: _quitada, ...resto } = s.fotos;
    void _quitada;
    fijar({ fotos: resto });
    return null;
  } catch (e) { return mensaje(e); }
}
