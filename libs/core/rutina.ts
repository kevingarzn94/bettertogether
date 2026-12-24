// Rutinas de Movimiento (CP-04c): división semanal, sesión del día según lugar y tiempo, y cambio pequeño cada 4 semanas.
// Reglas generales para personas sanas, con sus fuentes en docs/rutinas.md. No adapta rutinas a condiciones de salud:
// las zonas por cuidar solo quitan ejercicios, y una condición de salud pide el visto bueno de un profesional antes de empezar.
import type { Objetivo } from './energia.ts';
import { EJERCICIOS, ejercicio, HABILIDADES, type Ejercicio, type HabilidadId, type Logro, type Lugar, type Patron, type Zona } from './ejercicios.ts';

export type Experiencia = 1 | 2 | 3;
export const EXPERIENCIAS: { id: Experiencia; nombre: string; detalle: string }[] = [
  { id: 1, nombre: 'Empezando', detalle: 'Nunca he entrenado o llevo meses sin hacerlo' },
  { id: 2, nombre: 'Con algo de práctica', detalle: 'Entreno hace unos meses, 2 o 3 veces por semana' },
  { id: 3, nombre: 'Con experiencia', detalle: 'Más de un año entrenando con constancia' },
];
export type Minutos = 20 | 30 | 45 | 60;
export const MINUTOS: Minutos[] = [20, 30, 45, 60];

export interface PlanEntreno {
  /** Días de la semana que entrena: 0 = lunes … 6 = domingo. */
  dias: number[];
  experiencia: Experiencia;
  logros: Logro[];
  cuidar: Zona[];
  /** Ejercicios que la persona quitó (no los tolera, no le gustan o su profesional los restringió). */
  excluidos: string[];
  lugar: Lugar;
  minutos: Minutos;
  /** La persona dice que un profesional le dio el visto bueno. */
  vistoBueno: boolean;
  habilidad: { id: HabilidadId; etapa: number } | null;
  /** AAAA-MM-DD en que empezó: de aquí salen los bloques de 4 semanas. */
  inicio: string;
}

export interface Serie { reps: number; kg: number | null }
export interface EjercicioSesion {
  id: string;
  series: number;
  /** Rango de repeticiones, o de segundos si es por tiempo. */
  rango: [number, number];
  descanso: number;
  hechas: Serie[];
}
export type EstadoSesion = 'en_curso' | 'hecha' | 'detenida';
export interface Sesion {
  fecha: string;
  foco: FocoId;
  lugar: Lugar;
  minutos: Minutos;
  calentar: string[];
  fuerza: EjercicioSesion[];
  cardio: { id: string; minutos: number; antes: boolean; hecho: boolean };
  estirar: string[];
  estado: EstadoSesion;
  /** Cómo se sintió: 1 suave, 2 bien, 3 muy duro. */
  esfuerzo?: 1 | 2 | 3;
  /** Señal por la que se detuvo. */
  senal?: string;
}
export interface Entreno { plan: PlanEntreno | null; sesiones: Sesion[] }
export const entrenoVacio = (): Entreno => ({ plan: null, sesiones: [] });

// ───────────── División semanal ─────────────
export type FocoId = 'completo-a' | 'completo-b' | 'pierna-abdomen' | 'pecho-biceps' | 'espalda-triceps' | 'gluteo-abdomen' | 'hombro-brazo' | 'suave';
interface Foco { nombre: string; corto: string; /** En orden de importancia: si hay poco tiempo se cortan los últimos. */ patrones: Patron[] }
export const FOCOS: Record<FocoId, Foco> = {
  'completo-a': { nombre: 'Cuerpo completo A', corto: 'Completo A', patrones: ['rodilla', 'empuje-h', 'halar-h', 'abdomen', 'cadera', 'empuje-v', 'pantorrilla'] },
  'completo-b': { nombre: 'Cuerpo completo B', corto: 'Completo B', patrones: ['cadera', 'halar-v', 'empuje-h', 'abdomen', 'rodilla', 'halar-h', 'hombro'] },
  // Cada día lleva al final un movimiento de otra zona, para que cada grupo grande se trabaje al menos 2 veces por semana.
  'pierna-abdomen': { nombre: 'Pierna y abdomen', corto: 'Pierna', patrones: ['rodilla', 'cadera', 'abdomen', 'halar-h', 'rodilla', 'pantorrilla', 'abdomen'] },
  'pecho-biceps': { nombre: 'Pecho y bíceps', corto: 'Pecho', patrones: ['empuje-h', 'empuje-v', 'biceps', 'rodilla', 'empuje-h', 'abdomen', 'hombro'] },
  'espalda-triceps': { nombre: 'Espalda y tríceps', corto: 'Espalda', patrones: ['halar-v', 'halar-h', 'triceps', 'cadera', 'empuje-h', 'abdomen', 'halar-h'] },
  'gluteo-abdomen': { nombre: 'Glúteo y abdomen', corto: 'Glúteo', patrones: ['cadera', 'rodilla', 'abdomen', 'empuje-h', 'cadera', 'pantorrilla', 'abdomen'] },
  'hombro-brazo': { nombre: 'Hombro y brazo', corto: 'Hombro', patrones: ['empuje-v', 'halar-h', 'hombro', 'biceps', 'triceps', 'abdomen', 'halar-v'] },
  suave: { nombre: 'Día suave', corto: 'Suave', patrones: [] },
};

const DIVISION: Record<number, FocoId[]> = {
  1: ['completo-a', 'completo-b'], 2: ['completo-a', 'completo-b'],
  3: ['pierna-abdomen', 'pecho-biceps', 'espalda-triceps'],
  4: ['pierna-abdomen', 'pecho-biceps', 'gluteo-abdomen', 'espalda-triceps'],
  5: ['pierna-abdomen', 'pecho-biceps', 'espalda-triceps', 'gluteo-abdomen', 'hombro-brazo'],
  6: ['pierna-abdomen', 'pecho-biceps', 'espalda-triceps', 'gluteo-abdomen', 'hombro-brazo', 'suave'],
  7: ['pierna-abdomen', 'pecho-biceps', 'espalda-triceps', 'suave', 'gluteo-abdomen', 'hombro-brazo', 'suave'],
};
export const divisionDe = (dias: number) => DIVISION[Math.min(7, Math.max(1, dias))];

const aFecha = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const sumar = (iso: string, d: number) => new Date(aFecha(iso) + d * 86400000).toISOString().slice(0, 10);
/** 0 = lunes. */
export const diaSemana = (iso: string) => (new Date(aFecha(iso)).getUTCDay() + 6) % 7;

/** Bloque de 4 semanas en el que va la persona y la semana dentro de él (1–4). */
export function bloqueDe(inicio: string, hoy: string): { bloque: number; semana: number } {
  const semanas = Math.max(0, Math.floor((aFecha(hoy) - aFecha(inicio)) / (7 * 86400000)));
  return { bloque: Math.floor(semanas / 4), semana: (semanas % 4) + 1 };
}

const contadas = (e: Entreno) => e.sesiones.filter(s => s.estado === 'hecha');
/** El foco que sigue: rota según las sesiones hechas, así faltar un día no salta ningún músculo. */
export function focoSiguiente(e: Entreno): FocoId {
  const d = divisionDe(e.plan?.dias.length ?? 1);
  const ultima = contadas(e).at(-1);
  if (!ultima) return d[0];
  const i = d.lastIndexOf(ultima.foco);
  if (i < 0) return d[0];
  // Con dos días suaves en la división, se mira también la sesión anterior para saber cuál de los dos fue.
  if (d.indexOf(ultima.foco) !== i) { const previa = contadas(e).at(-2); const j = d.findIndex((f, n) => f === ultima.foco && n > 0 && d[n - 1] === previa?.foco); return d[((j < 0 ? i : j) + 1) % d.length]; }
  return d[(i + 1) % d.length];
}

export interface DiaPlan { fecha: string; entrena: boolean; foco: FocoId | null; sesion: Sesion | null }
/** Lunes a domingo de la semana de `hoy`: lo hecho, y lo que sigue proyectado sobre los días elegidos. */
export function semanaDeEntreno(e: Entreno, hoy: string): DiaPlan[] {
  const lunes = sumar(hoy, -diaSemana(hoy));
  const d = divisionDe(e.plan?.dias.length ?? 1);
  let i = d.indexOf(focoSiguiente(e));
  return Array.from({ length: 7 }, (_, n) => {
    const fecha = sumar(lunes, n), sesion = e.sesiones.find(s => s.fecha === fecha) ?? null;
    const entrena = !!e.plan?.dias.includes(n);
    if (sesion) return { fecha, entrena, foco: sesion.foco, sesion };
    if (!entrena || fecha < hoy) return { fecha, entrena, foco: null, sesion };
    return { fecha, entrena, foco: d[i++ % d.length], sesion };
  });
}

// ───────────── Qué ejercicios puede hacer ─────────────
/** ¿Se propone solo? Lugar, zonas por cuidar, lo que quitó, experiencia y logros. */
export function permitido(e: Ejercicio, p: PlanEntreno, lugar: Lugar): boolean {
  return e.lugares.includes(lugar) && !p.excluidos.includes(e.id) && !e.carga.some(z => p.cuidar.includes(z))
    && e.nivel <= p.experiencia && (!e.requiere || p.logros.includes(e.requiere));
}
export const candidatos = (patron: Patron, p: PlanEntreno, lugar: Lugar) => EJERCICIOS.filter(e => e.patron === patron && permitido(e, p, lugar));

/** Hoy, un ejercicio equivalente (mismo patrón) que no esté ya en la sesión. */
export function alternativas(id: string, p: PlanEntreno, lugar: Lugar, enSesion: readonly string[]): Ejercicio[] {
  const e = ejercicio(id);
  return e ? candidatos(e.patron, p, lugar).filter(x => x.id !== id && !enSesion.includes(x.id)) : [];
}

/** Orden de preferencia: lo más exigente que la persona ya puede hacer primero. El catálogo va de fácil a difícil. */
function preferidos(patron: Patron, p: PlanEntreno, lugar: Lugar): Ejercicio[] {
  const l = candidatos(patron, p, lugar);
  const valor = (e: Ejercicio) => e.nivel * 2 + (e.requiere ? 2 : 0) + (lugar === 'gimnasio' && e.conPeso ? 1 : 0);
  return l.map((e, i) => ({ e, i })).sort((a, b) => valor(b.e) - valor(a.e) || a.i - b.i).map(x => x.e);
}

/** Lo que se sabe del perfil y pide un visto bueno profesional antes de generar una rutina. */
export const pideVistoBueno = (perfil: { condicionEspecial: boolean; edad: number }) => perfil.condicionEspecial || perfil.edad < 18 || perfil.edad >= 65;

const SERIES: Record<Experiencia, number> = { 1: 2, 2: 3, 3: 3 };
/** Repeticiones: 8–12 como base. Los accesorios cambian un poco en cada bloque; el principal no, para poder medir el progreso. */
const RANGOS_ACCESORIO: [number, number][] = [[10, 12], [12, 15], [8, 12]];
const redondear5 = (n: number) => Math.round(n / 5) * 5;

function dosis(e: Ejercicio, p: PlanEntreno, principal: boolean, objetivo: Objetivo, bloque: number): Omit<EjercicioSesion, 'id' | 'hechas'> {
  const series = SERIES[p.experiencia];
  if (e.porTiempo) { const base = p.logros.includes('plancha') || p.experiencia > 1 ? 30 : 15; return { series, rango: [base, base + 15], descanso: 45 }; }
  if (e.id === 'dominada-negativa' || e.id === 'dominada') return { series, rango: [3, 6], descanso: 120 };
  if (principal && objetivo === 'fuerza' && p.experiencia > 1 && e.conPeso) return { series, rango: [5, 8], descanso: 150 };
  if (principal) return { series, rango: [8, 12], descanso: 90 };
  return { series, rango: RANGOS_ACCESORIO[bloque % RANGOS_ACCESORIO.length], descanso: 60 };
}
/** Minutos que toma un ejercicio: ~40 s por serie (doble si es por lado), más descanso y medio minuto para acomodarse. */
export function minutosDe(x: Pick<EjercicioSesion, 'id' | 'series' | 'descanso'>): number {
  return (x.series * ((ejercicio(x.id)?.porLado ? 70 : 40) + x.descanso) + 30) / 60;
}

const CARDIO_MIN: Record<Minutos, number> = { 20: 6, 30: 8, 45: 12, 60: 15 };
const CARDIO_ORDEN: Record<Lugar, string[]> = {
  gimnasio: ['bicicleta', 'trotar', 'caminar', 'subir-escaleras'], calle: ['trotar', 'caminar', 'bicicleta', 'saltar-lazo'], casa: ['subir-escaleras', 'saltar-lazo', 'caminar'],
};

export interface PedidoSesion { entreno: Entreno; objetivo: Objetivo; fecha: string; lugar: Lugar; minutos: Minutos; foco?: FocoId }

/** Arma la sesión de un día. Es determinista: con los mismos datos sale siempre la misma. */
export function armarSesion({ entreno, objetivo, fecha, lugar, minutos, foco = focoSiguiente(entreno) }: PedidoSesion): Sesion {
  const p = entreno.plan!;
  const { bloque } = bloqueDe(p.inicio, fecha);
  const permitidos = (ids: string[]) => ids.filter(id => permitido(ejercicio(id)!, p, lugar));
  const calentar = permitidos(minutos >= 30 ? ['marcha', 'circulos-brazos', 'gato-vaca'] : ['marcha', 'circulos-brazos']);
  const estirar = permitidos(minutos >= 45 ? ['estirar-isquios', 'estirar-cuadriceps', 'nino'] : ['estirar-isquios', 'nino']);
  const suave = foco === 'suave';
  // Cardio siempre. Va después de la fuerza, salvo que la meta sea resistencia.
  const opciones = permitidos(CARDIO_ORDEN[lugar]);
  const cardioId = opciones[bloque % Math.max(1, Math.min(2, opciones.length))] ?? 'caminar';
  const calentarMin = calentar.length, estirarMin = estirar.length * 0.75;
  let cardioMin = objetivo === 'resistencia' ? Math.round(CARDIO_MIN[minutos] * 1.5) : CARDIO_MIN[minutos];
  let libre = minutos - calentarMin - estirarMin - cardioMin;

  const fuerza: EjercicioSesion[] = [];
  const usados = new Set<string>();
  const vistos = new Map<Patron, number>();
  const habilidad = p.habilidad && HABILIDADES.find(h => h.id === p.habilidad!.id);
  for (const [i, patron] of (suave ? (['abdomen'] as Patron[]) : FOCOS[foco].patrones).entries()) {
    const lista = preferidos(patron, p, lugar);
    const vez = vistos.get(patron) ?? 0;
    vistos.set(patron, vez + 1);
    const principal = i < 2 && !suave;
    // El principal es siempre el mismo; los accesorios corren un puesto en cada bloque de 4 semanas.
    const orden = principal ? lista : lista.map((_, n) => lista[(n + bloque + vez) % lista.length]);
    let e = orden.find(x => !usados.has(x.id));
    // Con una meta de habilidad activa, su etapa ocupa el primer lugar de ese patrón (si no carga una zona por cuidar).
    const et = habilidad && ejercicio(habilidad.etapas[Math.min(p.habilidad!.etapa, habilidad.etapas.length - 1)].ejercicio)!;
    if (et && et.patron === patron && vez === 0) {
      if (et.lugares.includes(lugar) && !p.excluidos.includes(et.id) && !et.carga.some(z => p.cuidar.includes(z)) && !usados.has(et.id)) e = et;
    }
    if (!e) continue;
    const x: EjercicioSesion = { id: e.id, ...dosis(e, p, principal, objetivo, bloque), hechas: [] };
    // Con poco tiempo: dos series y descansos cortos, antes que quitar un movimiento.
    if (minutos === 20) { x.series = Math.min(2, x.series); x.descanso = Math.min(60, x.descanso); }
    else if (minutosDe(x) > libre) x.series = Math.min(2, x.series);
    if (fuerza.length >= 2 && libre < minutosDe(x)) break;
    libre -= minutosDe(x);
    usados.add(e.id); fuerza.push(x);
  }
  // Lo que sobra va al cardio, sin pasar de la mitad del tiempo (el día suave es casi todo cardio).
  if (libre > 0) cardioMin = Math.min(suave ? minutos : Math.floor(minutos / 2), cardioMin + Math.floor(libre));
  return { fecha, foco, lugar, minutos, calentar, fuerza, cardio: { id: cardioId, minutos: suave ? redondear5(cardioMin) : cardioMin, antes: objetivo === 'resistencia', hecho: false }, estirar, estado: 'en_curso' };
}

/** Cambia un ejercicio de la sesión por otro, con sus propias series y rango. */
export function reemplazar(s: Sesion, i: number, nuevo: string, p: PlanEntreno, objetivo: Objetivo): Sesion {
  const e = ejercicio(nuevo);
  if (!e || !s.fuerza[i]) return s;
  const d = dosis(e, p, i < 2, objetivo, bloqueDe(p.inicio, s.fecha).bloque);
  const x: EjercicioSesion = { id: nuevo, ...d, series: Math.min(d.series, s.fuerza[i].series), descanso: s.minutos === 20 ? Math.min(60, d.descanso) : d.descanso, hechas: [] };
  return { ...s, fuerza: s.fuerza.map((f, n) => (n === i ? x : f)) };
}

/** Sesiones de días anteriores que quedaron abiertas: con series hechas cuentan como hechas; vacías, se descartan. */
export function abiertasViejas(e: Entreno, hoy: string): { cerrar: Sesion[]; quitar: string[] } {
  const l = e.sesiones.filter(s => s.estado === 'en_curso' && s.fecha < hoy);
  const hizo = (s: Sesion) => s.cardio.hecho || s.fuerza.some(f => f.hechas.length);
  return { cerrar: l.filter(hizo).map(s => ({ ...s, estado: 'hecha' as const })), quitar: l.filter(s => !hizo(s)).map(s => s.fecha) };
}

/** Qué cambió frente al bloque anterior, para contarlo en pantalla. Vacío en el primer bloque. */
export function novedades(ent: Entreno, objetivo: Objetivo, hoy: string): { sale: string; entra: string }[] {
  const p = ent.plan;
  if (!p || bloqueDe(p.inicio, hoy).bloque === 0) return [];
  const r = new Map<string, string>();
  for (const foco of new Set(divisionDe(p.dias.length))) {
    const de = (fecha: string) => armarSesion({ entreno: ent, objetivo, fecha, lugar: p.lugar, minutos: p.minutos, foco });
    const antes = de(sumar(hoy, -28)), ahora = de(hoy);
    const ids = new Set(ahora.fuerza.map(x => x.id)), previos = new Set(antes.fuerza.map(x => x.id));
    const salen = antes.fuerza.filter(x => !ids.has(x.id)), entran = ahora.fuerza.filter(x => !previos.has(x.id));
    for (const s of salen) { const n = entran.findIndex(x => ejercicio(x.id)!.patron === ejercicio(s.id)!.patron); if (n >= 0) r.set(s.id, entran.splice(n, 1)[0].id); }
  }
  return [...r].map(([sale, entra]) => ({ sale, entra }));
}

/** Lo último que hizo en un ejercicio (sesiones anteriores a `fecha`). */
export function ultimaVez(e: Entreno, id: string, fecha: string): EjercicioSesion | null {
  for (let i = e.sesiones.length - 1; i >= 0; i--) {
    const s = e.sesiones[i];
    if (s.fecha >= fecha || s.estado === 'detenida') continue;
    const x = s.fuerza.find(f => f.id === id && f.hechas.length);
    if (x) return x;
  }
  return null;
}
/** Progresión doble: primero llegar al tope del rango en todas las series; después, subir un poco la carga. */
export function consejo(e: Entreno, x: EjercicioSesion, fecha: string): 'primera' | 'subir' | 'sumar' {
  const u = ultimaVez(e, x.id, fecha);
  if (!u) return 'primera';
  return u.hechas.length >= u.series && u.hechas.every(h => h.reps >= u.rango[1]) ? 'subir' : 'sumar';
}

/** Señales para detener la sesión. Las graves piden ayuda médica ya. */
export const SENALES: { id: string; nombre: string; grave: boolean }[] = [
  { id: 'pecho', nombre: 'Dolor o presión en el pecho, o me falta mucho el aire', grave: true },
  { id: 'desmayo', nombre: 'Mareo fuerte o siento que me desmayo', grave: true },
  { id: 'irradiado', nombre: 'Dolor que se corre por el brazo o la pierna', grave: false },
  { id: 'hormigueo', nombre: 'Hormigueo o adormecimiento', grave: false },
  { id: 'debilidad', nombre: 'Debilidad repentina en un brazo o una pierna', grave: true },
  { id: 'agudo', nombre: 'Dolor agudo en una articulación', grave: false },
];

/** Minutos de actividad de la semana de `hoy` (sesiones hechas) y días de fuerza, frente a la guía de la OMS. */
export function resumenSemana(e: Entreno, hoy: string): { sesiones: number; diasFuerza: number; cardio: number } {
  const lunes = sumar(hoy, -diaSemana(hoy)), dom = sumar(lunes, 6);
  const l = contadas(e).filter(s => s.fecha >= lunes && s.fecha <= dom);
  return { sesiones: l.length, diasFuerza: l.filter(s => s.fuerza.some(x => x.hechas.length)).length, cardio: l.reduce((n, s) => n + (s.cardio.hecho ? s.cardio.minutos : 0), 0) };
}

// ───────────── Limpieza de lo guardado ─────────────
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const lista = (x: unknown) => (Array.isArray(x) ? x : []);
const num = (x: unknown, a: number, b: number): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b ? x : null);
const LUGAR_IDS: Lugar[] = ['gimnasio', 'calle', 'casa'];
const ZONA_IDS: Zona[] = ['espalda-baja', 'rodillas', 'hombros', 'munecas', 'cuello', 'cadera', 'impacto'];
const LOGRO_IDS: Logro[] = ['sentadillas', 'flexiones', 'plancha', 'trote', 'barra', 'dominada'];
const conocidos = (x: unknown) => [...new Set(lista(x).filter((i): i is string => typeof i === 'string' && !!ejercicio(i)))];
const MAX_SESIONES = 400;

export function limpiarPlan(x: unknown): PlanEntreno | null {
  if (!obj(x) || typeof x.inicio !== 'string' || !FECHA.test(x.inicio)) return null;
  const dias = [...new Set(lista(x.dias).filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
  if (!dias.length) return null;
  const h = obj(x.habilidad) ? HABILIDADES.find(k => k.id === (x.habilidad as { id?: unknown }).id) : null;
  return {
    dias, inicio: x.inicio, experiencia: (num(x.experiencia, 1, 3) ?? 1) as Experiencia,
    logros: LOGRO_IDS.filter(l => lista(x.logros).includes(l)), cuidar: ZONA_IDS.filter(z => lista(x.cuidar).includes(z)), excluidos: conocidos(x.excluidos),
    lugar: LUGAR_IDS.includes(x.lugar as Lugar) ? (x.lugar as Lugar) : 'casa', minutos: MINUTOS.includes(x.minutos as Minutos) ? (x.minutos as Minutos) : 30,
    vistoBueno: x.vistoBueno === true,
    habilidad: h ? { id: h.id, etapa: Math.floor(num((x.habilidad as { etapa?: unknown }).etapa, 0, h.etapas.length - 1) ?? 0) } : null,
  };
}
export function limpiarSesion(x: unknown): Sesion | null {
  if (!obj(x) || typeof x.fecha !== 'string' || !FECHA.test(x.fecha) || !Object.hasOwn(FOCOS, String(x.foco)) || !obj(x.cardio) || !ejercicio(String(x.cardio.id))) return null;
  const fuerza = lista(x.fuerza).flatMap((f): EjercicioSesion[] => {
    if (!obj(f) || !ejercicio(String(f.id))) return [];
    const r = lista(f.rango), a = num(r[0], 1, 600), b = num(r[1], 1, 600);
    if (a === null || b === null) return [];
    const hechas = lista(f.hechas).flatMap((h): Serie[] => { const reps = obj(h) ? num(h.reps, 0, 1000) : null; return reps === null ? [] : [{ reps, kg: num((h as { kg?: unknown }).kg, 0, 500) }]; }).slice(0, 10);
    return [{ id: String(f.id), series: num(f.series, 1, 10) ?? 2, rango: [a, b], descanso: num(f.descanso, 0, 600) ?? 60, hechas }];
  }).slice(0, 20);
  const s: Sesion = {
    fecha: x.fecha, foco: x.foco as FocoId, lugar: LUGAR_IDS.includes(x.lugar as Lugar) ? (x.lugar as Lugar) : 'casa', minutos: MINUTOS.includes(x.minutos as Minutos) ? (x.minutos as Minutos) : 30,
    calentar: conocidos(x.calentar), fuerza, cardio: { id: String(x.cardio.id), minutos: num(x.cardio.minutos, 0, 300) ?? 0, antes: x.cardio.antes === true, hecho: x.cardio.hecho === true },
    estirar: conocidos(x.estirar), estado: x.estado === 'hecha' || x.estado === 'detenida' ? x.estado : 'en_curso',
  };
  const esf = num(x.esfuerzo, 1, 3); if (esf) s.esfuerzo = Math.round(esf) as 1 | 2 | 3;
  if (SENALES.some(k => k.id === x.senal)) s.senal = String(x.senal);
  return s;
}
/** Sesiones válidas, una por fecha (gana la última) y en orden. */
export function limpiarSesiones(x: unknown): Sesion[] {
  const m = new Map<string, Sesion>();
  for (const s of lista(x)) { const l = limpiarSesion(s); if (l) m.set(l.fecha, l); }
  return [...m.values()].sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(-MAX_SESIONES);
}
export const limpiarEntreno = (x: unknown): Entreno => (obj(x) ? { plan: limpiarPlan(x.plan), sesiones: limpiarSesiones(x.sesiones) } : entrenoVacio());
/** Pone o reemplaza la sesión de su fecha. */
export const conSesion = (e: Entreno, s: Sesion): Entreno => ({ ...e, sesiones: [...e.sesiones.filter(x => x.fecha !== s.fecha), s].sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(-MAX_SESIONES) });
