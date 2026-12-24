// Almacén de la app con la misma interfaz en los dos modos:
// · local: vive solo en este navegador (localStorage), como en CP-01/CP-02.
// · nube: con sesión de Supabase. El estado se guarda en memoria y cada cambio se escribe en la nube en segundo plano
//   (data/nube.ts). La copia local no se toca: queda como respaldo hasta que la persona la borre.
import { useSyncExternalStore } from 'react';
import { conSubidos, estadoVacio as vacio, marcarSubido as conMarca, migrar, sinSubidos, type ComidaId, type Estado, type HabitoId, type Perfil, type RegistroComida } from '@core/estado.ts';
import { calcularMetas, edadDesde, type Metas } from '@core/energia.ts';
import { factorPorcion, metaDesdeFactor } from '@core/factor.ts';
import type { MetaDiaria } from '@core/porciones.ts';
import { registrarPeso as conPeso, quitarPeso as sinPeso } from '@core/peso.ts';
import type { Ciclo } from '@core/mercado.ts';
import type { Menu } from '@core/menu.ts';
import {
  ajustarDias, cicloDesdeMenu, cocinar, comprar, completar, conFaltante, deshacerCocinado, elegirPlato, marcarTenidos, nuevoCiclo,
  type CicloHogar, type DiasCiclo, type EstadoCiclo, type Filtros, type ItemCiclo, type MercadoCiclo, type MotivoFaltante,
} from '@core/ciclo.ts';
import type { Comida } from '@core/recetas.ts';
import { conSesion, entrenoVacio, type Entreno, type PlanEntreno, type Sesion as SesionEntreno } from '@core/rutina.ts';
import { guardarEnDispositivo } from './entrenoLocal';

export type { Perfil, HabitoId, ComidaId, RegistroComida };
export { migrar };

export const HABITOS: { id: HabitoId; nombre: string; detalle: string }[] = [
  { id: 'verduras', nombre: 'Verduras en 2 comidas', detalle: 'Medio plato, como guía' },
  { id: 'casa', nombre: 'Cociné en casa', detalle: 'Aunque sea algo sencillo' },
  { id: 'movimiento', nombre: 'Me moví 30 min', detalle: 'Caminar, bailar o entrenar' },
  { id: 'agua', nombre: 'Tomé agua', detalle: 'Sin contar vasos' },
  { id: 'descanso', nombre: 'Descansé bien', detalle: 'El descanso también suma' },
];

// La clave se conserva desde la versión 1 para no perder perfiles ni hábitos.
const CLAVE = 'better-together:local:v1';
export const COLORES = ['#ff9aa8', '#151515', '#c2335a', '#8c8c8c'];

/** Lo que el adaptador de la nube sabe escribir (data/nube.ts). Cada método rechaza la promesa si falla. */
export interface Escritor {
  yo: string;
  guardarPerfil(p: Perfil): Promise<void>;
  guardarHabitos(fecha: string, lista: HabitoId[]): Promise<void>;
  /** «Lo comí»: registro de la porción, o null para desmarcar. */
  guardarComida(fecha: string, comida: ComidaId, registro: RegistroComida | null): Promise<void>;
  guardarPeso(fecha: string, pesoKg: number): Promise<void>;
  quitarPeso(fecha: string): Promise<void>;
  guardarMenu(menu: Menu, ciclo: Ciclo, comprados: string[], nuevo: boolean): Promise<void>;
  marcarComprado(item: string, comprado: boolean): Promise<string[] | null>;
  fijarMercado(ciclo: Ciclo, comprados: string[]): Promise<void>;
  // Ciclos (CP-04b)
  empezarCiclo(dias: DiasCiclo, inicio: string): Promise<string>;
  ajustarCiclo(id: string, cambios: { dias?: DiasCiclo; inicio?: string }): Promise<void>;
  elegirPlatos(id: string, cambios: { dia: number; comida: Comida; receta: string | null }[]): Promise<void>;
  fijarEstadoCiclo(id: string, estado: EstadoCiclo, mercado?: MercadoCiclo, faltantes?: string[]): Promise<void>;
  marcarCompra(ciclo: string, ingrediente: string, gramos: number, comprado: boolean): Promise<Record<string, number>>;
  cocinarPlato(ciclo: string, dia: number, comida: Comida, receta: string, personas: number, fecha: string, pedido: Record<string, number>): Promise<Record<string, number>>;
  deshacerCocinado(ciclo: string, dia: number, comida: Comida): Promise<void>;
  agregarFaltante(ciclo: string | null, ingrediente: string, motivo: MotivoFaltante, gramos: number | null, nota: string | null): Promise<string>;
  quitarFaltante(id: string): Promise<void>;
  fijarDespensa(ingrediente: string, gramos: number): Promise<void>;
  // Entrenamiento (CP-04c). Si la base aún no tiene sus tablas, `entrenoDisponible` es false y queda en este dispositivo.
  entrenoDisponible: boolean;
  guardarPlanEntreno(plan: PlanEntreno): Promise<void>;
  guardarSesionEntreno(sesion: SesionEntreno): Promise<void>;
  quitarSesionEntreno(fecha: string): Promise<void>;
}

/** Todo lo guardado en este navegador, incluidos los perfiles ya subidos a una cuenta. */
function leerGuardado(): Estado {
  try {
    const crudo = localStorage.getItem(CLAVE);
    if (!crudo) return vacio();
    return migrar(JSON.parse(crudo));
  } catch {
    return vacio();
  }
}

/** Modo de prueba: sin los perfiles que ya se subieron a una cuenta. */
const leerLocal = (): Estado => sinSubidos(leerGuardado());

let estado: Estado = leerLocal();
let nube: Escritor | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach(f => f());

function guardar(siguiente: Estado) {
  estado = siguiente;
  if (!nube) { try { localStorage.setItem(CLAVE, JSON.stringify(conSubidos(estado, leerGuardado()))); } catch { /* sin almacenamiento: sigue en memoria */ } }
  avisar();
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', ev => { if (ev.key === CLAVE && !nube) { estado = leerLocal(); avisar(); } });
}

export function useEstado(): Estado {
  return useSyncExternalStore(f => { oyentes.add(f); return () => oyentes.delete(f); }, () => estado);
}

// ───────────── Modo nube ─────────────
let alFallar: (motivo: unknown) => void = motivo => console.error(motivo);

/** data/sesion.ts conecta la nube con el estado ya cargado, y decide qué hacer si una escritura falla (avisar y volver a leer). */
export function conectarNube(escritor: Escritor, cargado: Estado, siFalla: (motivo: unknown) => void) {
  nube = escritor;
  alFallar = siFalla;
  const activo = cargado.perfiles.some(p => p.id === estado.activo) ? estado.activo : cargado.perfiles.some(p => p.id === escritor.yo) ? escritor.yo : cargado.perfiles[0]?.id ?? null;
  estado = { ...cargado, activo };
  avisar();
}

/** Sin sesión: se olvida en memoria todo lo de la cuenta y queda el modo de prueba de este navegador (sin perfiles subidos). */
export function desconectarNube() {
  nube = null;
  pendientes.clear();
  estado = leerLocal();
  avisar();
}

export const enNube = () => nube !== null;
export const yo = () => nube?.yo ?? null;
const pendientes = new Set<Promise<unknown>>();
const enviar = (p: Promise<unknown>) => {
  const q = p.catch(alFallar).finally(() => pendientes.delete(q));
  pendientes.add(q);
};

/** Espera a que terminen las escrituras en curso (por ejemplo, el perfil recién creado antes de volver a leer la cuenta). */
export const esperarEscrituras = () => Promise.allSettled([...pendientes]).then(() => undefined);

/** Perfiles de prueba de este navegador aún sin subir (aunque haya sesión): para «¿Cuál de estos perfiles eres tú?». */
export const estadoLocal = (): Estado => leerLocal();

/** Tras subirlo a una cuenta, el perfil queda marcado en la copia de este navegador y ya no aparece en modo de prueba. */
export function marcarSubido(id: string) {
  try { localStorage.setItem(CLAVE, JSON.stringify(conMarca(leerGuardado(), id))); } catch { /* sin almacenamiento */ }
  if (!nube) { estado = leerLocal(); avisar(); }
}

/** Borra la copia de este navegador. Con sesión, no toca nada de la cuenta. */
export function borrarDatosLocales() {
  try { localStorage.removeItem(CLAVE); } catch { /* nada */ }
  if (!nube) { estado = vacio(); avisar(); }
}

export const hayDatosLocales = () => {
  try { return !!localStorage.getItem(CLAVE); } catch { return false; }
};

// ───────────── Utilidades ─────────────
export const hoyISO = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

const nuevoId = () => (crypto.randomUUID?.() ?? `p-${Date.now()}-${Math.random().toString(36).slice(2)}`);

/** Metas completas del perfil (null si faltan datos o el perfil es solo una tarjeta del hogar). */
export function metasDe(p: Omit<Perfil, 'id' | 'creado' | 'actualizado' | 'color'>): Metas | null {
  if ((p as Perfil).soloTarjeta) return null;
  try {
    return calcularMetas({ ...p, edad: edadDesde(p.nacimiento) });
  } catch {
    return null;
  }
}

/** Meta para repartir porciones: la completa si la tengo; si solo hay tarjeta del hogar, la aproximada por su factor. */
export function metaParaPorcion(p: Perfil): MetaDiaria | null {
  if (p.soloTarjeta) return metaDesdeFactor(p.factorPorcion);
  const m = metasDe(p);
  return m ? { kcal: m.kcal, proteinaG: m.proteinaG } : null;
}

/** El dueño recalcula su factor de porción cada vez que guarda su perfil. */
const conFactor = (p: Perfil): Perfil => ({ ...p, factorPorcion: factorPorcion(metaParaPorcion({ ...p, soloTarjeta: false })) });

// ───────────── Perfiles ─────────────
export function crearPerfil(datos: Omit<Perfil, 'id' | 'creado' | 'actualizado' | 'color'>): Perfil {
  const ahora = new Date().toISOString();
  const id = nube ? nube.yo : nuevoId();
  const perfil: Perfil = conFactor({ ...datos, id, color: COLORES[estado.perfiles.length % COLORES.length], creado: ahora, actualizado: ahora });
  const pesos = perfil.pesoFecha ? { ...estado.pesos, [id]: conPeso(estado.pesos[id] ?? [], perfil.pesoFecha, perfil.pesoKg) } : estado.pesos;
  guardar({ ...estado, perfiles: [...estado.perfiles.filter(p => p.id !== id), perfil], activo: id, pesos });
  if (nube) {
    const n = nube;
    enviar(n.guardarPerfil(perfil).then(() => (perfil.pesoFecha ? n.guardarPeso(perfil.pesoFecha, perfil.pesoKg) : undefined)));
  }
  return perfil;
}

export function actualizarPerfil(id: string, cambios: Partial<Perfil>) {
  if (nube && id !== nube.yo) return; // con cuenta, cada quien edita solo lo suyo
  const antes = estado.perfiles.find(p => p.id === id);
  if (!antes) return;
  const despues = conFactor({ ...antes, ...cambios, actualizado: new Date().toISOString() });
  // Si cambió el peso, también queda en el historial con su fecha.
  const cambioPeso = despues.pesoKg !== antes.pesoKg || despues.pesoFecha !== antes.pesoFecha;
  const fechaPeso = despues.pesoFecha || hoyISO();
  const pesos = cambioPeso ? { ...estado.pesos, [id]: conPeso(estado.pesos[id] ?? [], fechaPeso, despues.pesoKg) } : estado.pesos;
  guardar({ ...estado, perfiles: estado.perfiles.map(p => (p.id === id ? despues : p)), pesos });
  if (nube) {
    const n = nube;
    enviar(n.guardarPerfil(despues).then(() => (cambioPeso ? n.guardarPeso(fechaPeso, despues.pesoKg) : undefined)));
  }
}

/** Registra el peso del día (uno por día). El perfil guarda el más reciente como «último peso». */
export function registrarPeso(id: string, fecha: string, pesoKg: number) {
  if (nube && id !== nube.yo) return;
  const lista = conPeso(estado.pesos[id] ?? [], fecha, pesoKg);
  const ultimo = lista[lista.length - 1];
  const perfiles = estado.perfiles.map(p => (p.id === id && ultimo ? conFactor({ ...p, pesoKg: ultimo.pesoKg, pesoFecha: ultimo.fecha, actualizado: new Date().toISOString() }) : p));
  guardar({ ...estado, perfiles, pesos: { ...estado.pesos, [id]: lista } });
  if (nube) {
    const n = nube;
    const mio = perfiles.find(p => p.id === id);
    // El trigger de weight_entries actualiza el último peso; el factor de porción lo guarda el dueño.
    enviar(n.guardarPeso(fecha, Math.round(pesoKg * 10) / 10).then(() => (mio ? n.guardarPerfil(mio) : undefined)));
  }
}

export function quitarPeso(id: string, fecha: string) {
  if (nube && id !== nube.yo) return;
  const lista = sinPeso(estado.pesos[id] ?? [], fecha);
  if (!lista.length) return; // siempre queda al menos un peso: el del perfil
  const ultimo = lista[lista.length - 1];
  const perfiles = estado.perfiles.map(p => (p.id === id ? conFactor({ ...p, pesoKg: ultimo.pesoKg, pesoFecha: ultimo.fecha }) : p));
  guardar({ ...estado, perfiles, pesos: { ...estado.pesos, [id]: lista } });
  if (nube) {
    const n = nube;
    const mio = perfiles.find(p => p.id === id);
    enviar(n.quitarPeso(fecha).then(() => (mio ? n.guardarPerfil(mio) : undefined)));
  }
}

/** Solo en modo local: con cuenta, el perfil se borra con la cuenta (todavía no disponible). */
export function borrarPerfil(id: string) {
  if (nube) return;
  const perfiles = estado.perfiles.filter(p => p.id !== id);
  const { [id]: _quitado, ...habitos } = estado.habitos;
  const { [id]: _pesos, ...pesos } = estado.pesos;
  const { [id]: _comidas, ...comidas } = estado.comidas;
  const { [id]: _entreno, ...entreno } = estado.entreno;
  void _quitado; void _pesos; void _comidas; void _entreno;
  guardar({ ...estado, perfiles, habitos, pesos, comidas, entreno, activo: perfiles[0]?.id ?? null });
}

export function elegirPerfil(id: string) { guardar({ ...estado, activo: id }); }

export function alternarHabito(perfilId: string, fecha: string, habito: HabitoId) {
  if (nube && perfilId !== nube.yo) return;
  const delPerfil = estado.habitos[perfilId] ?? {};
  const delDia = delPerfil[fecha] ?? [];
  const siguiente = delDia.includes(habito) ? delDia.filter(h => h !== habito) : [...delDia, habito];
  guardar({ ...estado, habitos: { ...estado.habitos, [perfilId]: { ...delPerfil, [fecha]: siguiente } } });
  if (nube) enviar(nube.guardarHabitos(fecha, siguiente));
}

/** «Lo comí»: cada quien marca solo su porción (en modo de prueba, el perfil que se está viendo). null = desmarcar. */
export function marcarComida(perfilId: string, fecha: string, comida: ComidaId, registro: RegistroComida | null) {
  if (nube && perfilId !== nube.yo) return;
  const delPerfil = estado.comidas[perfilId] ?? {};
  const { [comida]: _antes, ...resto } = delPerfil[fecha] ?? {};
  void _antes;
  const dia = registro ? { ...resto, [comida]: registro } : resto;
  guardar({ ...estado, comidas: { ...estado.comidas, [perfilId]: { ...delPerfil, [fecha]: dia } } });
  if (nube) enviar(nube.guardarComida(fecha, comida, registro));
}

// ───────────── Entrenamiento (CP-04c) ─────────────
/** Una escritura a la vez y en orden: marcar series rápido no puede dejar guardada una versión vieja de la sesión. */
let colaEntreno: Promise<unknown> = Promise.resolve();
function guardarEntreno(perfilId: string, e: Entreno, escribir: (n: Escritor) => Promise<void>) {
  guardar({ ...estado, entreno: { ...estado.entreno, [perfilId]: e } });
  if (!nube) return;
  if (!nube.entrenoDisponible) { guardarEnDispositivo(perfilId, e); return; }
  const n = nube;
  colaEntreno = colaEntreno.catch(() => undefined).then(() => escribir(n));
  enviar(colaEntreno);
}
export const entrenoDe = (e: Estado, perfilId: string): Entreno => e.entreno[perfilId] ?? entrenoVacio();
const puedeEntreno = (perfilId: string) => !nube || perfilId === nube.yo;

export function guardarPlanEntreno(perfilId: string, plan: PlanEntreno) {
  if (puedeEntreno(perfilId)) guardarEntreno(perfilId, { ...entrenoDe(estado, perfilId), plan }, n => n.guardarPlanEntreno(plan));
}
export function guardarSesionEntreno(perfilId: string, s: SesionEntreno) {
  if (puedeEntreno(perfilId)) guardarEntreno(perfilId, conSesion(entrenoDe(estado, perfilId), s), n => n.guardarSesionEntreno(s));
}
export function quitarSesionEntreno(perfilId: string, fecha: string) {
  if (!puedeEntreno(perfilId)) return;
  const e = entrenoDe(estado, perfilId);
  guardarEntreno(perfilId, { ...e, sesiones: e.sesiones.filter(s => s.fecha !== fecha) }, n => n.quitarSesionEntreno(fecha));
}

// ───────────── Menú y mercado del hogar ─────────────
export function guardarMenu(menu: Menu, reiniciarComprados = false) {
  const mercado = reiniciarComprados ? { ...estado.mercado, comprados: [] } : estado.mercado;
  guardar({ ...estado, menu, mercado });
  if (nube) enviar(nube.guardarMenu(menu, mercado.ciclo, mercado.comprados, reiniciarComprados));
}

export function elegirCiclo(ciclo: Ciclo) {
  guardar({ ...estado, mercado: { ciclo, comprados: [] } });
  if (nube) enviar(nube.fijarMercado(ciclo, []));
}

export function alternarComprado(id: string) {
  const { comprados } = estado.mercado;
  const marcar = !comprados.includes(id);
  guardar({ ...estado, mercado: { ...estado.mercado, comprados: marcar ? [...comprados, id] : comprados.filter(c => c !== id) } });
  // En la nube se marca un solo ítem de forma atómica (marcar_comprado): dos personas pueden marcar a la vez.
  if (nube) {
    enviar(nube.marcarComprado(id, marcar).then(lista => {
      if (lista) guardar({ ...estado, mercado: { ...estado.mercado, comprados: lista } });
    }));
  }
}

export function limpiarComprados() {
  guardar({ ...estado, mercado: { ...estado.mercado, comprados: [] } });
  if (nube) enviar(nube.fijarMercado(estado.mercado.ciclo, []));
}

// ───────────── Ciclos de comida (CP-04b) ─────────────
// Mismas reglas en los dos modos: libs/core/ciclo.ts las aplica aquí y la base las repite en SQL.
// En la nube, lo que devuelve la base (comprados, lo descontado) reemplaza al cálculo local.

/** Cambios de platos entre dos versiones del ciclo, para escribir solo lo que cambió. */
function cambiosDePlatos(antes: CicloHogar | null, despues: CicloHogar) {
  const r: { dia: number; comida: Comida; receta: string | null }[] = [];
  despues.menu.forEach((d, i) => {
    for (const comida of ['desayuno', 'almuerzo', 'cena'] as Comida[]) {
      const a = antes?.id === despues.id ? antes.menu[i]?.[comida] ?? null : null;
      const b = d[comida] ?? null;
      if (a !== b) r.push({ dia: i + 1, comida, receta: b });
    }
  });
  return r;
}

/** Empieza un ciclo nuevo (cierra el anterior). Con `desdeMenu`, arranca con el menú semanal que ya tenían. */
export async function empezarCiclo(dias: DiasCiclo, inicio: string, desdeMenu?: Menu | null) {
  const id = nube ? await nube.empezarCiclo(dias, inicio) : nuevoId();
  const ciclo = desdeMenu ? cicloDesdeMenu(id, desdeMenu, inicio) : nuevoCiclo(id, dias, inicio);
  guardar({ ...estado, ciclo });
  if (nube && desdeMenu) enviar(nube.elegirPlatos(id, cambiosDePlatos(null, ciclo)));
}

/** Mientras se arma: cambiar los días o la fecha de inicio. */
export function ajustarCiclo(cambios: { dias?: DiasCiclo; inicio?: string }) {
  const c = estado.ciclo;
  if (!c || c.estado !== 'armando') return;
  let siguiente = cambios.dias && cambios.dias !== c.dias ? ajustarDias(c, cambios.dias) : c;
  if (cambios.inicio) siguiente = { ...siguiente, inicio: cambios.inicio };
  guardar({ ...estado, ciclo: siguiente });
  if (nube) enviar(nube.ajustarCiclo(c.id, cambios));
}

export function elegirPlatoCiclo(d: number, comida: Comida, receta: string | null) {
  const c = estado.ciclo;
  if (!c || c.estado === 'terminado') return;
  const siguiente = elegirPlato(c, d, comida, receta);
  guardar({ ...estado, ciclo: siguiente });
  if (nube) enviar(nube.elegirPlatos(c.id, cambiosDePlatos(c, siguiente)));
}

/** Llena lo que falte con la primera opción de cada día. */
export function completarCiclo(filtros: Filtros) {
  const c = estado.ciclo;
  if (!c || c.estado === 'terminado') return;
  const siguiente = completar(c, filtros);
  guardar({ ...estado, ciclo: siguiente });
  if (nube) enviar(nube.elegirPlatos(c.id, cambiosDePlatos(c, siguiente)));
}

/** Guarda la lista de mercado generada y pone el ciclo en curso. Los faltantes que sumó quedan «tenidos en cuenta». */
export function fijarMercadoCiclo(mercado: MercadoCiclo) {
  const c = estado.ciclo;
  if (!c || c.estado === 'terminado') return;
  const faltantes = marcarTenidos(estado.faltantes, mercado.faltantes, c.id);
  guardar({ ...estado, ciclo: { ...c, estado: 'en_curso', mercado }, faltantes });
  if (nube) enviar(nube.fijarEstadoCiclo(c.id, 'en_curso', mercado, mercado.faltantes));
}

export function terminarCiclo() {
  const c = estado.ciclo;
  if (!c || c.estado === 'terminado') return;
  guardar({ ...estado, ciclo: { ...c, estado: 'terminado' } });
  if (nube) enviar(nube.fijarEstadoCiclo(c.id, 'terminado'));
}

export function marcarCompra(item: ItemCiclo, gramos: number, comprado: boolean) {
  const c = estado.ciclo;
  if (!c) return;
  const r = comprar(c, estado.despensa, item.id, gramos, comprado);
  guardar({ ...estado, ciclo: r.ciclo, despensa: r.despensa });
  if (nube) {
    enviar(nube.marcarCompra(c.id, item.id, gramos, comprado).then(lista => {
      if (estado.ciclo?.id === c.id) guardar({ ...estado, ciclo: { ...estado.ciclo, comprados: lista } });
    }));
  }
}

export function cocinarPlato(d: number, comida: Comida, plato: { receta: string; personas: number; fecha: string; pedido: Record<string, number> }) {
  const c = estado.ciclo;
  if (!c) return;
  const r = cocinar(c, estado.despensa, d, comida, plato);
  guardar({ ...estado, ciclo: r.ciclo, despensa: r.despensa });
  if (nube) {
    enviar(nube.cocinarPlato(c.id, d + 1, comida, plato.receta, plato.personas, plato.fecha, plato.pedido).then(descontado => {
      const actual = estado.ciclo;
      const clave = `${d + 1}:${comida}`;
      if (actual?.id === c.id && actual.cocinados[clave]) {
        guardar({ ...estado, ciclo: { ...actual, cocinados: { ...actual.cocinados, [clave]: { ...actual.cocinados[clave], descontado } } } });
      }
    }));
  }
}

export function deshacerPlato(d: number, comida: Comida) {
  const c = estado.ciclo;
  if (!c) return;
  const r = deshacerCocinado(c, estado.despensa, d, comida);
  guardar({ ...estado, ciclo: r.ciclo, despensa: r.despensa });
  if (nube) enviar(nube.deshacerCocinado(c.id, d + 1, comida));
}

export async function agregarFaltante(ingrediente: string, motivo: MotivoFaltante, gramos: number | null, nota: string | null) {
  const ciclo = estado.ciclo && estado.ciclo.estado !== 'terminado' ? estado.ciclo.id : null;
  const limpia = nota?.trim() ? nota.trim().slice(0, 200) : null;
  const id = nube ? await nube.agregarFaltante(ciclo, ingrediente, motivo, gramos, limpia) : nuevoId();
  const faltante = { id, ciclo, ingrediente, motivo, gramos, nota: limpia, creado: new Date().toISOString(), tenidoEnCuenta: null };
  guardar({ ...estado, faltantes: [faltante, ...estado.faltantes], despensa: conFaltante(estado.despensa, faltante) });
}

export function quitarFaltante(id: string) {
  guardar({ ...estado, faltantes: estado.faltantes.filter(f => f.id !== id) });
  if (nube) enviar(nube.quitarFaltante(id));
}

export function fijarDespensa(ingrediente: string, gramos: number) {
  const g = Math.max(0, Math.min(1000000, Math.round(gramos * 10) / 10));
  guardar({ ...estado, despensa: { ...estado.despensa, [ingrediente]: g } });
  if (nube) enviar(nube.fijarDespensa(ingrediente, g));
}

/** Lo que nadie del hogar come (unión de «Lo que no como»). */
/** Quien no come carne de res tampoco come molida, aunque haya hecho su lista antes de que existiera ese ingrediente. */
export const evitarDelHogar = (perfiles: Perfil[]) => [...new Set(perfiles.flatMap(p => p.noComo ?? []).flatMap(id => (id === 'res' ? ['res', 'res-molida'] : [id])))];

export function exportarJSON(): string {
  return JSON.stringify({ exportado: new Date().toISOString(), origen: nube ? 'Better Together · cuenta' : 'Better Together · modo local', ...estado }, null, 2);
}

/** Modo local: borra todo lo de este navegador. */
export function borrarTodo() { borrarDatosLocales(); }
