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
  void _quitado; void _pesos; void _comidas;
  guardar({ ...estado, perfiles, habitos, pesos, comidas, activo: perfiles[0]?.id ?? null });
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

/** Lo que nadie del hogar come (unión de «Lo que no como»). */
export const evitarDelHogar = (perfiles: Perfil[]) => [...new Set(perfiles.flatMap(p => p.noComo ?? []))];

export function exportarJSON(): string {
  return JSON.stringify({ exportado: new Date().toISOString(), origen: nube ? 'Better Together · cuenta' : 'Better Together · modo local', ...estado }, null, 2);
}

/** Modo local: borra todo lo de este navegador. */
export function borrarTodo() { borrarDatosLocales(); }
