// Forma del estado local y su migración entre versiones (lógica pura, sin navegador ni React).
import type { Actividad, Objetivo, SexoEcuacion } from './energia.ts';
import type { Menu } from './menu.ts';
import type { Ciclo } from './mercado.ts';
import { limpiarCiclo, limpiarFaltantes, limpiarGramos, type CicloHogar, type Despensa, type Faltante } from './ciclo.ts';
import { limpiarEntreno, type Entreno } from './rutina.ts';

export interface Perfil {
  id: string;
  nombre: string;
  apellido: string;
  nacimiento: string; // AAAA-MM-DD
  sexo: SexoEcuacion;
  estaturaCm: number;
  pesoKg: number;
  pesoFecha: string;
  pesoObjetivoKg: number | null;
  actividad: Actividad;
  objetivo: Objetivo;
  condicionEspecial: boolean;
  ocultarNumeros: boolean;
  /** «Lo que no como»: ids del catálogo de ingredientes. Dato privado del perfil. */
  noComo?: string[];
  /** Celular con indicativo (+57…); solo con cuenta. */
  celular?: string | null;
  /** Factor de porción del hogar (0,6–1,8) que guarda el dueño; ver libs/core/factor.ts. */
  factorPorcion?: number | null;
  /** Miembro del hogar que no me comparte su perfil: solo hay su tarjeta (nombre, color, lo que no come, factor). */
  soloTarjeta?: boolean;
  /** «Mi premio cuando lo logre»: texto libre, máximo 120 caracteres. */
  premio?: string | null;
  /** Perfil del modo de prueba que ya se subió a una cuenta: no se vuelve a mostrar en modo de prueba. */
  subido?: boolean;
  color: string;
  creado: string;
  actualizado: string;
}

export type HabitoId = 'verduras' | 'casa' | 'movimiento' | 'agua' | 'descanso';

export type ComidaId = 'desayuno' | 'almuerzo' | 'cena';
export const COMIDA_IDS: ComidaId[] = ['desayuno', 'almuerzo', 'cena'];

/** «Lo comí»: la porción de esa persona en ese momento (receta y nutrientes), como en meal_checks. */
export interface RegistroComida { receta: string; kcal: number; proteina: number; carbohidratos: number; grasa: number; fibra: number; incompleto: boolean }
export type ComidasDelDia = Partial<Record<ComidaId, RegistroComida>>;

/** Un registro de peso: uno por día (si se repite el día, se reemplaza). */
export interface RegistroPeso { fecha: string; pesoKg: number }

export interface Estado {
  version: 5;
  perfiles: Perfil[];
  activo: string | null;
  habitos: Record<string, Record<string, HabitoId[]>>; // perfil → fecha → hábitos
  /** Menú del hogar: uno solo para todos los perfiles. */
  menu: Menu | null;
  mercado: { ciclo: Ciclo; comprados: string[] };
  /** Historial de peso por perfil, ordenado por fecha. El último registro también vive en el perfil (pesoKg, pesoFecha). */
  pesos: Record<string, RegistroPeso[]>;
  /** «Lo comí» por perfil y fecha (solo comidas del menú). */
  comidas: Record<string, Record<string, ComidasDelDia>>;
  /** v4 · CP-04b: ciclo de comida del hogar (abierto o el último terminado), despensa y lo que faltó. */
  ciclo: CicloHogar | null;
  despensa: Despensa;
  faltantes: Faltante[];
  /** v5 · CP-04c: plan de entrenamiento y sesiones, por perfil. */
  entreno: Record<string, Entreno>;
}

const CICLOS: Ciclo[] = ['semanal', 'quincenal', 'mensual'];

export const estadoVacio = (): Estado => ({
  version: 5, perfiles: [], activo: null, habitos: {}, menu: null, mercado: { ciclo: 'semanal', comprados: [] }, pesos: {}, comidas: {},
  ciclo: null, despensa: {}, faltantes: [], entreno: {},
});

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const pesoValido = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 25 && n <= 350;

/** Historial limpio: fechas válidas, pesos en rango, un registro por día (gana el último) y en orden. */
export function limpiarPesos(lista: unknown): RegistroPeso[] {
  const porDia = new Map<string, number>();
  for (const r of Array.isArray(lista) ? lista : []) {
    if (objeto(r) && typeof r.fecha === 'string' && FECHA.test(r.fecha) && pesoValido(r.pesoKg)) porDia.set(r.fecha, r.pesoKg);
  }
  return [...porDia].sort(([a], [b]) => a.localeCompare(b)).map(([fecha, pesoKg]) => ({ fecha, pesoKg }));
}

const RECETA = /^[a-z0-9-]{1,60}$/;
const cifra = (n: unknown, max: number) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max;

/** Un registro de «Lo comí» válido (los mismos límites que meal_checks), o null. */
export function limpiarRegistro(r: unknown): RegistroComida | null {
  if (!objeto(r) || typeof r.receta !== 'string' || !RECETA.test(r.receta)) return null;
  if (!cifra(r.kcal, 5000) || !cifra(r.proteina, 500) || !cifra(r.carbohidratos, 800) || !cifra(r.grasa, 400) || !cifra(r.fibra, 200)) return null;
  const d = (n: number) => Math.round(n * 10) / 10;
  return { receta: r.receta, kcal: d(r.kcal as number), proteina: d(r.proteina as number), carbohidratos: d(r.carbohidratos as number), grasa: d(r.grasa as number), fibra: d(r.fibra as number), incompleto: !!r.incompleto };
}

/** Comidas guardadas → solo perfiles, fechas y comidas conocidas con registros válidos. */
export function limpiarComidas(x: unknown): Estado['comidas'] {
  const r: Estado['comidas'] = {};
  if (!objeto(x)) return r;
  for (const [perfil, dias] of Object.entries(x)) {
    if (!objeto(dias)) continue;
    for (const [fecha, dia] of Object.entries(dias)) {
      if (!FECHA.test(fecha) || !objeto(dia)) continue;
      for (const c of COMIDA_IDS) {
        const reg = limpiarRegistro(dia[c]);
        if (reg) ((r[perfil] ??= {})[fecha] ??= {})[c] = reg;
      }
    }
  }
  return r;
}

const objeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** Migra datos guardados por versiones anteriores (1 → … → 5) sin perder perfiles, hábitos ni pesos. Desconocido → estado vacío.
 *  v4 agrega ciclo, despensa y faltantes; el menú semanal de antes se conserva (la app lo ofrece como primer ciclo).
 *  v5 agrega el entrenamiento de cada perfil. */
export function migrar(e: unknown): Estado {
  const base = estadoVacio();
  if (!objeto(e) || ![1, 2, 3, 4, 5].includes(e.version as number)) return base;
  const perfiles = (Array.isArray(e.perfiles) ? e.perfiles : []).filter(objeto)
    .map(p => ({ ...p, noComo: Array.isArray(p.noComo) ? p.noComo.filter(x => typeof x === 'string') : [] }) as Perfil);
  const activo = typeof e.activo === 'string' && perfiles.some(p => p.id === e.activo) ? e.activo : perfiles[0]?.id ?? null;
  const habitos = objeto(e.habitos) ? (e.habitos as Estado['habitos']) : {};
  // v3: historial de peso. Desde v1/v2 arranca con el peso que ya tenía cada perfil.
  const pesos: Estado['pesos'] = {};
  const guardados = (e.version as number) >= 3 && objeto(e.pesos) ? e.pesos : {};
  for (const p of perfiles) {
    const lista = limpiarPesos(guardados[p.id]);
    if (!lista.length && typeof p.pesoFecha === 'string' && FECHA.test(p.pesoFecha) && pesoValido(p.pesoKg)) lista.push({ fecha: p.pesoFecha, pesoKg: p.pesoKg });
    if (lista.length) pesos[p.id] = lista;
  }
  if (e.version === 1) return { ...base, perfiles, activo, habitos, pesos };
  const m = objeto(e.mercado) ? e.mercado : {};
  const ids = new Set(perfiles.map(p => p.id));
  const comidas = Object.fromEntries(Object.entries(limpiarComidas(e.comidas)).filter(([id]) => ids.has(id)));
  const v4 = (e.version as number) >= 4;
  const entreno = e.version === 5 && objeto(e.entreno) ? Object.fromEntries(Object.entries(e.entreno).filter(([id]) => ids.has(id)).map(([id, x]) => [id, limpiarEntreno(x)])) : {};
  return {
    ...base, perfiles, activo, habitos, pesos, comidas, entreno,
    ciclo: v4 ? limpiarCiclo(e.ciclo) : null,
    despensa: v4 ? limpiarGramos(e.despensa) : {},
    faltantes: v4 ? limpiarFaltantes(e.faltantes) : [],
    menu: objeto(e.menu) && Array.isArray(e.menu.dias) && e.menu.dias.length === 7 ? (e.menu as unknown as Menu) : null,
    mercado: {
      ciclo: CICLOS.includes(m.ciclo as Ciclo) ? (m.ciclo as Ciclo) : 'semanal',
      comprados: Array.isArray(m.comprados) ? m.comprados.filter(x => typeof x === 'string') : [],
    },
  };
}

/** Lo que se ve en modo de prueba: sin los perfiles ya subidos a una cuenta (ni sus hábitos ni sus pesos). */
export function sinSubidos(e: Estado): Estado {
  const ocultos = new Set(e.perfiles.filter(p => p.subido).map(p => p.id));
  if (!ocultos.size) return e;
  const perfiles = e.perfiles.filter(p => !ocultos.has(p.id));
  const fuera = <T>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([id]) => !ocultos.has(id)));
  return {
    ...e, perfiles, habitos: fuera(e.habitos), pesos: fuera(e.pesos), comidas: fuera(e.comidas ?? {}), entreno: fuera(e.entreno ?? {}),
    activo: e.activo && !ocultos.has(e.activo) ? e.activo : perfiles[0]?.id ?? null,
  };
}

/** Al guardar el modo de prueba se conservan los perfiles subidos que estaban guardados (con sus hábitos y pesos). */
export function conSubidos(visible: Estado, guardado: Estado): Estado {
  const subidos = guardado.perfiles.filter(p => p.subido && !visible.perfiles.some(v => v.id === p.id));
  if (!subidos.length) return visible;
  const habitos = { ...visible.habitos };
  const pesos = { ...visible.pesos };
  const comidas = { ...visible.comidas };
  const entreno = { ...visible.entreno };
  for (const p of subidos) {
    if (guardado.habitos[p.id]) habitos[p.id] = guardado.habitos[p.id];
    if (guardado.pesos[p.id]) pesos[p.id] = guardado.pesos[p.id];
    if (guardado.comidas?.[p.id]) comidas[p.id] = guardado.comidas[p.id];
    if (guardado.entreno?.[p.id]) entreno[p.id] = guardado.entreno[p.id];
  }
  return { ...visible, perfiles: [...visible.perfiles, ...subidos], habitos, pesos, comidas, entreno };
}

/** Marca un perfil local como subido a una cuenta. */
export const marcarSubido = (e: Estado, id: string): Estado =>
  ({ ...e, perfiles: e.perfiles.map(p => (p.id === id ? { ...p, subido: true } : p)) });
