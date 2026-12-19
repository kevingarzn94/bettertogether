// Traducción entre el estado local de la app y las filas de Supabase (lógica pura, sin red ni navegador).
// Tablas: supabase/migrations/20261218000001_cp03a_cuentas_hogar.sql.
import { COMIDA_IDS, limpiarPesos, limpiarRegistro, type ComidaId, type ComidasDelDia, type Estado, type HabitoId, type Perfil, type RegistroComida, type RegistroPeso } from './estado.ts';
import type { Menu } from './menu.ts';
import type { Ciclo } from './mercado.ts';
import { limpiarCiclo, limpiarFaltantes, limpiarGramos, type CicloHogar, type Despensa, type Faltante } from './ciclo.ts';

export interface FilaPerfil {
  user_id: string;
  nombre: string;
  apellido: string;
  celular: string | null;
  nacimiento: string | null;
  sexo: Perfil['sexo'];
  estatura_cm: number | null;
  peso_kg: number | null;
  peso_fecha: string | null;
  peso_objetivo_kg: number | null;
  actividad: Perfil['actividad'];
  objetivo: Perfil['objetivo'];
  no_como: string[];
  factor_porcion: number | null;
  ocultar_numeros: boolean;
  premio?: string | null;
  color: string;
  avatar_path?: string | null;
  creado?: string;
  actualizado?: string;
}

/** Fila de meal_checks (supabase/migrations/20261218000005_comidas_hechas.sql). numeric puede llegar como texto. */
export interface FilaComida {
  user_id: string; fecha: string; comida: ComidaId; receta: string;
  kcal: number | string; proteina_g: number | string; carbohidratos_g: number | string; grasa_g: number | string; fibra_g: number | string;
  incompleto: boolean;
}

export interface FilaSalud { user_id: string; condicion_especial: boolean }
export interface FilaHabito { user_id: string; fecha: string; habitos: HabitoId[] }
export interface FilaPeso { user_id: string; fecha: string; peso_kg: number | string }
export interface Tarjeta { user_id: string; nombre: string | null; color: string | null; rol: Rol; no_como: string[] | null; factor_porcion: number | string | null }
export type Rol = 'admin' | 'integrante' | 'invitado';

const HABITOS: HabitoId[] = ['verduras', 'casa', 'movimiento', 'agua', 'descanso'];
const COLOR = /^#[0-9a-fA-F]{6}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const numero = (n: unknown, min: number, max: number): number | null =>
  typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : null;
const fecha = (s: unknown): string | null => (typeof s === 'string' && FECHA.test(s) ? s : null);
const texto = (s: unknown, max: number): string => (typeof s === 'string' ? s.trim().slice(0, max) : '');

/** Celular con indicativo (+57 por defecto). Vacío → null. Devuelve error si no cumple la regla de profiles.celular. */
export function normalizarCelular(entrada: string | null | undefined, indicativo = '57'): { valor: string | null; error?: string } {
  const limpio = (entrada ?? '').replace(/[\s().-]/g, '');
  if (!limpio) return { valor: null };
  let digitos: string;
  if (limpio.startsWith('+')) digitos = limpio.slice(1);
  else if (limpio.startsWith('00')) digitos = limpio.slice(2);
  else if (limpio.startsWith(indicativo) && limpio.length > 10) digitos = limpio;
  else digitos = indicativo + limpio;
  const valor = `+${digitos}`;
  return /^\+[0-9]{7,15}$/.test(valor) ? { valor } : { valor: null, error: 'Revisa el celular: solo números, con o sin +57.' };
}

/** Perfil local → fila de profiles (sin la salud, que va en health_notes). */
export function perfilAFila(p: Perfil, userId: string, extra: { celular?: string | null; factorPorcion?: number | null } = {}): FilaPerfil {
  return {
    user_id: userId,
    nombre: texto(p.nombre, 60) || 'Sin nombre',
    apellido: texto(p.apellido, 60),
    celular: extra.celular ?? p.celular ?? null,
    nacimiento: fecha(p.nacimiento),
    sexo: p.sexo,
    estatura_cm: numero(p.estaturaCm, 100, 250),
    peso_kg: numero(p.pesoKg, 25, 350),
    peso_fecha: fecha(p.pesoFecha),
    peso_objetivo_kg: numero(p.pesoObjetivoKg, 25, 350),
    actividad: p.actividad,
    objetivo: p.objetivo,
    no_como: [...new Set(p.noComo ?? [])],
    factor_porcion: extra.factorPorcion ?? p.factorPorcion ?? null,
    ocultar_numeros: !!p.ocultarNumeros,
    premio: texto(p.premio, 120) || null,
    color: COLOR.test(p.color) ? p.color : '#ff9aa8',
  };
}

export const saludAFila = (p: Perfil, userId: string): FilaSalud => ({ user_id: userId, condicion_especial: !!p.condicionEspecial });

/** Fila de profiles (+ health_notes si la hay) → perfil de la app. El id del perfil es el user_id. */
export function filaAPerfil(f: FilaPerfil, salud?: FilaSalud | null): Perfil {
  const n = (x: number | string | null) => (x == null ? null : Number(x));
  const ahora = new Date().toISOString();
  return {
    id: f.user_id,
    nombre: f.nombre,
    apellido: f.apellido ?? '',
    celular: f.celular,
    nacimiento: f.nacimiento ?? '',
    sexo: f.sexo,
    estaturaCm: n(f.estatura_cm) ?? 0,
    pesoKg: n(f.peso_kg) ?? 0,
    pesoFecha: f.peso_fecha ?? '',
    pesoObjetivoKg: n(f.peso_objetivo_kg),
    actividad: f.actividad,
    objetivo: f.objetivo,
    condicionEspecial: !!salud?.condicion_especial,
    ocultarNumeros: f.ocultar_numeros,
    premio: f.premio ?? null,
    noComo: f.no_como ?? [],
    factorPorcion: n(f.factor_porcion),
    color: f.color,
    creado: f.creado ?? ahora,
    actualizado: f.actualizado ?? ahora,
  };
}

/** Tarjeta mínima de un miembro que no me comparte su perfil → perfil «solo tarjeta» (sin metas ni datos de salud). */
export function tarjetaAPerfil(t: Tarjeta): Perfil {
  return {
    id: t.user_id, nombre: t.nombre ?? 'Miembro', apellido: '', nacimiento: '', sexo: 'unspecified',
    estaturaCm: 0, pesoKg: 0, pesoFecha: '', pesoObjetivoKg: null, actividad: 'light', objetivo: 'bienestar',
    condicionEspecial: false, ocultarNumeros: true, noComo: t.no_como ?? [],
    factorPorcion: t.factor_porcion == null ? null : Number(t.factor_porcion),
    soloTarjeta: true, color: t.color && COLOR.test(t.color) ? t.color : '#8c8c8c', creado: '', actualizado: '',
  };
}

/** Hábitos de un perfil (fecha → lista) → filas de habit_logs. Días vacíos y hábitos desconocidos se omiten. */
export function habitosAFilas(delPerfil: Record<string, HabitoId[]> | undefined, userId: string): FilaHabito[] {
  return Object.entries(delPerfil ?? {})
    .filter(([f]) => FECHA.test(f))
    .map(([f, lista]) => ({ user_id: userId, fecha: f, habitos: [...new Set(lista.filter(h => HABITOS.includes(h)))] }))
    .filter(fila => fila.habitos.length > 0)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export function filasAHabitos(filas: FilaHabito[]): Record<string, Record<string, HabitoId[]>> {
  const r: Record<string, Record<string, HabitoId[]>> = {};
  for (const f of filas) (r[f.user_id] ??= {})[f.fecha] = f.habitos;
  return r;
}

/** «Lo comí» → fila de meal_checks. */
export const comidaAFila = (userId: string, fecha: string, comida: ComidaId, r: RegistroComida): FilaComida => ({
  user_id: userId, fecha, comida, receta: r.receta,
  kcal: r.kcal, proteina_g: r.proteina, carbohidratos_g: r.carbohidratos, grasa_g: r.grasa, fibra_g: r.fibra, incompleto: r.incompleto,
});

/** Filas de meal_checks → perfil → fecha → comida. Filas que no cumplen los límites se descartan. */
export function filasAComidas(filas: FilaComida[]): Record<string, Record<string, ComidasDelDia>> {
  const r: Record<string, Record<string, ComidasDelDia>> = {};
  for (const f of filas) {
    if (!FECHA.test(f.fecha) || !COMIDA_IDS.includes(f.comida)) continue;
    const reg = limpiarRegistro({ receta: f.receta, kcal: Number(f.kcal), proteina: Number(f.proteina_g), carbohidratos: Number(f.carbohidratos_g), grasa: Number(f.grasa_g), fibra: Number(f.fibra_g), incompleto: f.incompleto });
    if (reg) ((r[f.user_id] ??= {})[f.fecha] ??= {})[f.comida] = reg;
  }
  return r;
}

/** Comidas locales de un perfil → filas de meal_checks. */
export function comidasAFilas(delPerfil: Record<string, ComidasDelDia> | undefined, userId: string): FilaComida[] {
  return Object.entries(delPerfil ?? {}).filter(([f]) => FECHA.test(f))
    .flatMap(([f, dia]) => COMIDA_IDS.flatMap(c => { const reg = limpiarRegistro(dia[c]); return reg ? [comidaAFila(userId, f, c, reg)] : []; }));
}

/** Lunes (fecha local, AAAA-MM-DD) de la semana de `d`: llave de meal_plans.inicio. */
export function lunesDe(d: Date = new Date()): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

export interface Subida {
  perfil: FilaPerfil;
  salud: FilaSalud;
  habitos: FilaHabito[];
  pesos: FilaPeso[];
  comidas: FilaComida[];
  /** El menú local solo se sube si el hogar aún no tiene uno. */
  menu: { menu: Menu; ciclo: Ciclo; comprados: string[] } | null;
}

/** Qué se sube al elegir «este perfil soy yo»: ese perfil, su salud y sus hábitos; nada de los demás perfiles locales. */
export function planSubida(estado: Estado, perfilId: string, userId: string, opciones: { factorPorcion?: number | null; celular?: string | null; hogarTieneMenu?: boolean } = {}): Subida {
  const p = estado.perfiles.find(x => x.id === perfilId);
  if (!p) throw new Error('Ese perfil no existe en este navegador');
  return {
    perfil: perfilAFila(p, userId, { factorPorcion: opciones.factorPorcion, celular: opciones.celular }),
    salud: saludAFila(p, userId),
    habitos: habitosAFilas(estado.habitos[perfilId], userId),
    pesos: pesosAFilas(estado.pesos?.[perfilId], userId),
    comidas: comidasAFilas(estado.comidas?.[perfilId], userId),
    menu: estado.menu && !opciones.hogarTieneMenu ? { menu: estado.menu, ciclo: estado.mercado.ciclo, comprados: estado.mercado.comprados } : null,
  };
}

/** Datos del formulario de registro guardados en user_metadata → base del perfil. */
export function datosDeRegistro(meta: Record<string, unknown> | null | undefined): { nombre: string; apellido: string; celular: string | null } {
  const celular = typeof meta?.celular === 'string' ? normalizarCelular(meta.celular).valor : null;
  return { nombre: texto(meta?.nombre, 60), apellido: texto(meta?.apellido, 60), celular };
}

/** A quién puedo compartirle: miembros admin o integrante del hogar, nunca invitados ni yo. */
export const compartiblesDe = (tarjetas: Tarjeta[], yo: string) => tarjetas.filter(t => t.user_id !== yo && t.rol !== 'invitado');

/** Historial de peso local → filas de weight_entries (un registro por día). */
export const pesosAFilas = (lista: RegistroPeso[] | undefined, userId: string): FilaPeso[] =>
  limpiarPesos(lista).map(r => ({ user_id: userId, fecha: r.fecha, peso_kg: r.pesoKg }));

/** Filas de weight_entries (numeric puede llegar como texto) → historial por persona. */
export function filasAPesos(filas: FilaPeso[]): Record<string, RegistroPeso[]> {
  const r: Record<string, { fecha: string; pesoKg: number }[]> = {};
  for (const f of filas) (r[f.user_id] ??= []).push({ fecha: f.fecha, pesoKg: Number(f.peso_kg) });
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, limpiarPesos(v)]));
}

/** Ruta fija de la foto en el bucket «avatars»: <uid>/avatar.webp (ver la migración 20261218000002). */
export const rutaAvatar = (userId: string) => `${userId}/avatar.webp`;

/** Iniciales para cuando no hay foto. */
export function iniciales(nombre: string, apellido = ''): string {
  const letras = [nombre, apellido].map(t => t.trim()[0] ?? '').join('');
  return (letras || '?').toLocaleUpperCase('es');
}

/**
 * Qué ve la persona al tener sesión, en orden:
 * 1. Su perfil: elegir uno del modo de prueba (solo si este navegador tiene perfiles sin subir) o el asistente.
 * 2. Su hogar: con invitación entra al hogar de quien invitó (si es su propio hogar: «Ya estás en este hogar»); si ya tiene un hogar con menú, primero se le avisa
 *    («Vas a dejar tu hogar actual y su menú»); si su hogar tiene más personas, no puede cambiarse.
 *    Sin invitación ni hogar, se le crea el suyo («Hogar de <nombre>»).
 * 3. La app.
 */
export type PrimerPaso = 'elegir-perfil' | 'asistente' | 'revisando' | 'ya-en-hogar' | 'unirse' | 'confirmar-cambio' | 'hogar-ocupado' | 'crear-hogar' | 'app';
export function primerPaso(d: {
  tienePerfil: boolean;
  /** Perfiles del modo de prueba en este navegador que aún no se subieron a ninguna cuenta. */
  perfilesLocales: number;
  ningunoSoyYo: boolean;
  tieneHogar: boolean;
  invitacion: boolean;
  /** La invitación es de mi propio hogar (null: todavía no se sabe). */
  invitacionDeMiHogar: boolean | null;
  hogarConOtros: boolean;
  hogarConMenu: boolean;
}): PrimerPaso {
  if (!d.tienePerfil) return d.perfilesLocales > 0 && !d.ningunoSoyYo ? 'elegir-perfil' : 'asistente';
  if (d.invitacion) {
    if (!d.tieneHogar) return 'unirse';
    if (d.invitacionDeMiHogar === null) return 'revisando';
    if (d.invitacionDeMiHogar) return 'ya-en-hogar';
    if (d.hogarConOtros) return 'hogar-ocupado';
    return d.hogarConMenu ? 'confirmar-cambio' : 'unirse';
  }
  return d.tieneHogar ? 'app' : 'crear-hogar';
}

/** Sin sesión: justo después de cerrar sesión, o sin perfiles de prueba, se ve la bienvenida; nunca datos de la cuenta. */
export const vistaSinSesion = (d: { salio: boolean; perfilesDePrueba: number }): 'bienvenida' | 'modo-prueba' =>
  d.salio || d.perfilesDePrueba === 0 ? 'bienvenida' : 'modo-prueba';

/** «Salir del hogar»: si no queda nadie más, el hogar se borra con su menú. En los dos casos queda un hogar propio nuevo y vacío. */
export const alSalirDelHogar = (otrosIntegrantes: number): 'se-borra' | 'sigue' => (otrosIntegrantes > 0 ? 'sigue' : 'se-borra');

/** Nombre del hogar que se crea solo: «Hogar de <nombre>» (máximo 60 caracteres, como households.nombre). */
export const nombreDeHogar = (nombre: string) => `Hogar de ${nombre.trim() || 'mi familia'}`.slice(0, 60).trim();

// ───────────── Ciclos de comida (supabase/migrations/20261219000006) ─────────────
export interface FilaCiclo { id: string; dias: number; inicio: string; estado: string; mercado: unknown }
export interface FilaPlatoCiclo { dia: number; comida: string; receta: string }
export interface FilaCompra { ingrediente: string; gramos: number | string }
export interface FilaCocinado { dia: number; comida: string; receta: string; personas: number; fecha: string; descontado: unknown }
export interface FilaDespensa { ingrediente: string; gramos: number | string }
export interface FilaFaltante {
  id: string; cycle_id: string | null; ingrediente: string; motivo: string; gramos: number | string | null;
  nota: string | null; creado: string; tenido_en_cuenta: string | null;
}

const aNumero = (x: unknown) => (typeof x === 'string' ? Number(x) : x);

/** Filas del ciclo y sus tablas → CicloHogar (pasa por limpiarCiclo: lo que no cumpla la forma se descarta). */
export function filasACiclo(c: FilaCiclo, platos: FilaPlatoCiclo[], compras: FilaCompra[], cocinados: FilaCocinado[]): CicloHogar | null {
  const menu: Record<string, string>[] = Array.from({ length: c.dias }, () => ({}));
  for (const p of platos) if (p.dia >= 1 && p.dia <= c.dias) menu[p.dia - 1][p.comida] = p.receta;
  return limpiarCiclo({
    id: c.id, dias: c.dias, inicio: c.inicio, estado: c.estado, menu, mercado: c.mercado,
    comprados: Object.fromEntries(compras.map(x => [x.ingrediente, aNumero(x.gramos)])),
    cocinados: Object.fromEntries(cocinados.map(x => [`${x.dia}:${x.comida}`, { receta: x.receta, personas: x.personas, fecha: x.fecha, descontado: x.descontado }])),
  });
}

export const filasADespensa = (filas: FilaDespensa[]): Despensa =>
  limpiarGramos(Object.fromEntries(filas.map(f => [f.ingrediente, aNumero(f.gramos)])));

export const filasAFaltantes = (filas: FilaFaltante[]): Faltante[] =>
  limpiarFaltantes(filas.map(f => ({
    id: f.id, ciclo: f.cycle_id, ingrediente: f.ingrediente, motivo: f.motivo, gramos: f.gramos === null ? null : aNumero(f.gramos),
    nota: f.nota, creado: f.creado, tenidoEnCuenta: f.tenido_en_cuenta,
  })));

/** ¿El error dice que la tabla no existe? (la migración 20261219000006 aún no se aplicó). */
export const faltaTabla = (mensaje: string, codigo?: string) =>
  codigo === 'PGRST205' || codigo === '42P01' || codigo === 'PGRST202' || /could not find the (table|function)|does not exist|schema cache/i.test(mensaje);
