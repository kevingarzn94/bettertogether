// Comida y mercado por ciclos (CP-04b). Lógica pura: la usan el modo local y la nube por igual.
// Ciclo de 7, 15 o 30 días → día por día se eligen desayuno, almuerzo y cena → mercado de esos días (descontando la
// despensa y sumando lo que faltó antes) → compras que entran a la despensa → platos cocinados que descuentan de ella.
// Las mismas reglas viven en SQL (supabase/migrations/20261219000006): nunca se descuenta más de lo que hay,
// cocinar o comprar dos veces no cuenta dos veces y «deshacer» devuelve exactamente lo descontado.
import { RECETAS } from './recetario.ts';
import { COMIDAS, contiene, ingrediente, type Categoria, type Cocina, type Comida, type Receta, type Unidad } from './recetas.ts';
import { porcion, type MetaDiaria } from './porciones.ts';
import { FRESCAS, NOMBRE_CATEGORIA, ORDEN_CATEGORIAS, consolidar, formatoPeso, redondearCompra } from './mercado.ts';
import type { Menu } from './menu.ts';

export type DiasCiclo = 7 | 15 | 30;
export const DIAS_CICLO: DiasCiclo[] = [7, 15, 30];
export type EstadoCiclo = 'armando' | 'en_curso' | 'terminado';

/** Platos elegidos de un día (ids de receta). */
export type DiaCiclo = Partial<Record<Comida, string>>;

export interface Cocinado {
  receta: string;
  personas: number;
  fecha: string;
  /** Gramos que de verdad salieron de la despensa. */
  descontado: Record<string, number>;
}

export interface ItemCiclo {
  id: string;
  nombre: string;
  categoria: Categoria;
  /** Gramos que piden las recetas del ciclo para todas las personas. */
  necesita: number;
  /** Lo que ya había en la despensa al generar la lista. */
  enDespensa: number;
  /** Extra por lo que faltó o se acabó en ciclos anteriores. */
  extra: number;
  /** Lo que hay que comprar (necesita − despensa + extra). */
  gramos: number;
  compra: string;
  gramosCompra: number | null;
  /** «3 a 4 tomates», con el peso por unidad de USDA; null si no hay dato. */
  unidades: string | null;
  /** Frescos en ciclos de más de una semana: gramos por cada semana del ciclo. */
  porSemana: number[] | null;
  notas: string[];
}

export interface MercadoCiclo {
  generado: string;
  personas: number;
  /** Menú y personas con que se generó: si cambian, la lista se puede actualizar. */
  firma: string;
  secciones: { id: Categoria; nombre: string; items: ItemCiclo[] }[];
  /** Lo que la despensa ya cubre: no se compra. */
  yaHay: { id: string; nombre: string; necesita: number; enDespensa: number }[];
  /** Faltantes que esta lista tuvo en cuenta. */
  faltantes: string[];
}

export interface CicloHogar {
  id: string;
  dias: DiasCiclo;
  /** AAAA-MM-DD: el día 1 del ciclo. */
  inicio: string;
  estado: EstadoCiclo;
  /** Un elemento por día (largo = dias). */
  menu: DiaCiclo[];
  mercado: MercadoCiclo | null;
  /** Ingrediente → gramos que entraron a la despensa al marcarlo comprado. */
  comprados: Record<string, number>;
  /** `${dia}:${comida}` (día desde 1) → plato cocinado. */
  cocinados: Record<string, Cocinado>;
}

export type MotivoFaltante = 'se_acabo' | 'falto';
export interface Faltante {
  id: string;
  ciclo: string | null;
  ingrediente: string;
  motivo: MotivoFaltante;
  gramos: number | null;
  nota: string | null;
  creado: string;
  /** Ciclo cuyo mercado ya lo sumó; null = pendiente para el próximo mercado. */
  tenidoEnCuenta: string | null;
}

export type Despensa = Record<string, number>;

// ───────────── Fechas ─────────────
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const aUTC = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));

/** Fecha del día `d` del ciclo (d desde 0). */
export function fechaDelDia(inicio: string, d: number): string {
  return new Date(aUTC(inicio) + d * 86400000).toISOString().slice(0, 10);
}

/** Índice (desde 0) de `hoy` dentro del ciclo, o null si cae fuera. */
export function indiceDeHoy(c: Pick<CicloHogar, 'inicio' | 'dias'>, hoy: string): number | null {
  if (!FECHA.test(hoy) || !FECHA.test(c.inicio)) return null;
  const d = Math.round((aUTC(hoy) - aUTC(c.inicio)) / 86400000);
  return d >= 0 && d < c.dias ? d : null;
}

const NOMBRES_DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** «lunes 21 dic». */
export function textoFecha(iso: string): string {
  const f = new Date(aUTC(iso));
  return `${NOMBRES_DIA[f.getUTCDay()]} ${f.getUTCDate()} ${MESES[f.getUTCMonth()]}`;
}

// ───────────── Armar el ciclo ─────────────
export const claveCocinado = (dia: number, comida: Comida) => `${dia}:${comida}`;

export function nuevoCiclo(id: string, dias: DiasCiclo, inicio: string): CicloHogar {
  return { id, dias, inicio, estado: 'armando', menu: Array.from({ length: dias }, () => ({})), mercado: null, comprados: {}, cocinados: {} };
}

/** Cambia los días mientras se arma: lo elegido en los días que quedan se conserva. */
export function ajustarDias(c: CicloHogar, dias: DiasCiclo): CicloHogar {
  const menu = Array.from({ length: dias }, (_, i) => c.menu[i] ?? {});
  return { ...c, dias, menu };
}

export const diaListo = (d: DiaCiclo | undefined) => !!d && COMIDAS.every(({ id }) => !!d[id]);
export const diasListos = (c: CicloHogar) => c.menu.filter(diaListo).length;
export const cicloCompleto = (c: CicloHogar) => diasListos(c) === c.dias;
/** Primer día (desde 0) que aún no tiene sus 3 comidas, o null. */
export const primerDiaPendiente = (c: CicloHogar) => { const i = c.menu.findIndex(d => !diaListo(d)); return i < 0 ? null : i; };

export function elegirPlato(c: CicloHogar, d: number, comida: Comida, receta: string | null): CicloHogar {
  if (d < 0 || d >= c.dias) return c;
  const menu = c.menu.map((dia, i) => {
    if (i !== d) return dia;
    const { [comida]: _antes, ...resto } = dia;
    void _antes;
    return receta ? { ...resto, [comida]: receta } : resto;
  });
  return { ...c, menu };
}

/** `evitar` es estricto. Los demás son gustos: ponen primero lo que coincide, sin esconder el resto. */
export interface Filtros { evitar: readonly string[]; cocinas?: readonly Cocina[]; rapidos?: boolean; vegetarianos?: boolean }

export const MINUTOS_RAPIDO = 15;
export const esVegetariana = (r: Receta) => r.etiquetas.includes('vegetariana');
export const coincide = (r: Receta, f: Filtros) =>
  (!f.cocinas?.length || f.cocinas.includes(r.cocina)) && (!f.rapidos || r.minutos <= MINUTOS_RAPIDO) && (!f.vegetarianos || esVegetariana(r));

/** Hash pequeño y estable: desempata sin que la lista cambie de orden en cada render. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * Opciones para un día y una comida, de la más recomendable a la menos: primero lo que no se comió el día antes
 * ni el después, lo que menos se repite en el ciclo y lo que no repite cocina en el mismo día.
 * Lo que coincide con los gustos va antes, hasta que se haya usado unas 3 veces en el ciclo: así pocos platos no llenan el mes.
 * Nunca incluye recetas con ingredientes que alguien del hogar no come.
 */
export function opciones(c: CicloHogar, d: number, comida: Comida, f: Filtros, recetas: Receta[] = RECETAS): Receta[] {
  const permitidas = recetas.filter(r => r.comida === comida && !contiene(r, f.evitar));
  const usos = new Map<string, number>();
  c.menu.forEach((dia, i) => { if (i !== d) Object.values(dia).forEach(id => id && usos.set(id, (usos.get(id) ?? 0) + 1)); });
  const vecinos = [c.menu[d - 1]?.[comida], c.menu[d + 1]?.[comida]];
  const porId = new Map(recetas.map(r => [r.id, r]));
  const cocinasDelDia = COMIDAS.filter(x => x.id !== comida).map(x => c.menu[d]?.[x.id]).map(id => (id ? porId.get(id)?.cocina : undefined));
  const puntaje = (r: Receta) =>
    (vecinos.includes(r.id) ? 1000 : 0) + (usos.get(r.id) ?? 0) * 10 + (cocinasDelDia.includes(r.cocina) ? 5 : 0) + (coincide(r, f) ? 0 : 28);
  return permitidas.sort((a, b) => puntaje(a) - puntaje(b) || hash(`${c.id}:${d}:${comida}:${a.id}`) - hash(`${c.id}:${d}:${comida}:${b.id}`));
}

/** Completa con la primera opción todo lo que falte (no cambia lo ya elegido). */
export function completar(c: CicloHogar, f: Filtros, recetas: Receta[] = RECETAS): CicloHogar {
  let r = c;
  for (let d = 0; d < r.dias; d++) {
    for (const { id: comida } of COMIDAS) {
      if (r.menu[d]?.[comida]) continue;
      const mejor = opciones(r, d, comida, f, recetas)[0];
      if (mejor) r = elegirPlato(r, d, comida, mejor.id);
    }
  }
  return r;
}

/** El menú semanal de antes (meal_plans / estado local v3) como un ciclo de 7 días para revisar. */
export function cicloDesdeMenu(id: string, menu: Menu, inicio: string): CicloHogar {
  const c = nuevoCiclo(id, 7, inicio);
  // menu.dias va de lunes a domingo: el día 1 del ciclo es el día de la semana de `inicio`.
  const lunesA = (new Date(aUTC(inicio)).getUTCDay() + 6) % 7;
  const dias = c.menu.map((_, i) => {
    const d = menu.dias[(lunesA + i) % 7];
    const r: DiaCiclo = {};
    if (d) for (const { id: comida } of COMIDAS) if (d[comida]) r[comida] = d[comida]!;
    return r;
  });
  return { ...c, menu: dias };
}

// ───────────── Cantidades y mercado ─────────────
const recetaPorId = new Map(RECETAS.map(r => [r.id, r]));
export const receta = (id: string | undefined | null) => (id ? recetaPorId.get(id) ?? null : null);

/** Gramos de cada ingrediente para cocinar un plato para todas las personas (lo que se descuenta al cocinarlo). */
export function pedidoDePlato(r: Receta, metas: (MetaDiaria | null)[], evitar: readonly string[] = []): Record<string, number> {
  const suma = consolidar(metas.flatMap(m => porcion(r, m, undefined, evitar).ingredientes.map(({ id, gramos }) => ({ id, gramos }))));
  return Object.fromEntries([...suma].map(([id, g]) => [id, Math.round(g * 10) / 10]));
}

/** Unidades aproximadas con el peso por unidad de USDA: «3 a 4 tomates». */
export function unidadesAprox(gramos: number, u: Unidad | null): string | null {
  if (!u || !(gramos > 0) || !(u.gramos > 0)) return null;
  const n = gramos / u.gramos;
  if (n < 0.75) return `menos de 1 ${u.singular}`;
  const bajo = Math.max(1, Math.floor(n + 0.15));
  const alto = Math.max(bajo, Math.ceil(n - 0.15));
  if (bajo === alto) return `≈ ${bajo} ${bajo === 1 ? u.singular : u.plural}`;
  return `${bajo} a ${alto} ${u.plural}`;
}

export interface EntradaMercado {
  ciclo: CicloHogar;
  metas: (MetaDiaria | null)[];
  evitar: readonly string[];
  despensa: Despensa;
  faltantes: Faltante[];
  ahora: string;
}

/** Lista de mercado del ciclo: lo que piden sus platos menos lo que ya hay, más lo que faltó antes. */
export function generarMercado({ ciclo, metas, evitar, despensa, faltantes, ahora }: EntradaMercado): MercadoCiclo {
  const semanas = Math.ceil(ciclo.dias / 7);
  const total = new Map<string, number>();
  const porSemana = new Map<string, number[]>();
  ciclo.menu.forEach((dia, d) => {
    for (const { id: comida } of COMIDAS) {
      const r = receta(dia[comida]);
      if (!r) continue;
      for (const [id, g] of Object.entries(pedidoDePlato(r, metas, evitar))) {
        total.set(id, (total.get(id) ?? 0) + g);
        const s = porSemana.get(id) ?? Array(semanas).fill(0);
        s[Math.floor(d / 7)] += g;
        porSemana.set(id, s);
      }
    }
  });

  const pendientes = faltantes.filter(f => !f.tenidoEnCuenta);
  const extra = new Map<string, { gramos: number; notas: string[] }>();
  for (const f of pendientes) {
    const e = extra.get(f.ingrediente) ?? { gramos: 0, notas: [] };
    e.gramos += f.gramos ?? 0;
    e.notas.push(`${f.motivo === 'se_acabo' ? 'Se acabó' : 'Faltó'}${f.nota ? `: ${f.nota}` : ''}`);
    extra.set(f.ingrediente, e);
  }

  const secciones = new Map<Categoria, ItemCiclo[]>();
  const yaHay: MercadoCiclo['yaHay'] = [];
  for (const id of new Set([...total.keys(), ...extra.keys()])) {
    let ing;
    try { ing = ingrediente(id); } catch { continue; } // un faltante de un ingrediente que ya no existe
    const necesita = total.get(id) ?? 0;
    const enDespensa = Math.max(0, despensa[id] ?? 0);
    const e = extra.get(id);
    let gramos = Math.max(0, necesita - enDespensa) + (e?.gramos ?? 0);
    if (gramos <= 0.5 && !e) { if (necesita > 0) yaHay.push({ id, nombre: ing.nombre, necesita, enDespensa }); continue; }
    if (gramos <= 0.5) gramos = 1; // solo hay una nota: se compra lo mínimo
    const r = redondearCompra(gramos, ing.compra);
    const unidades = ing.compra.tipo === 'unidad' || ing.compra.tipo === 'despensa' ? null : unidadesAprox(r.gramos ?? gramos, ing.unidad);
    const fresco = semanas > 1 && FRESCAS.includes(ing.categoria);
    const item: ItemCiclo = {
      id, nombre: ing.nombre, categoria: ing.categoria, necesita, enDespensa: Math.min(enDespensa, necesita), extra: e?.gramos ?? 0,
      gramos, compra: r.texto, gramosCompra: r.gramos, unidades,
      porSemana: fresco ? (porSemana.get(id) ?? null) : null, notas: e?.notas ?? [],
    };
    secciones.set(ing.categoria, [...(secciones.get(ing.categoria) ?? []), item]);
  }
  return {
    generado: ahora,
    personas: metas.length,
    firma: firmaMercado(ciclo, metas.length),
    secciones: ORDEN_CATEGORIAS.filter(c => secciones.has(c))
      .map(c => ({ id: c, nombre: NOMBRE_CATEGORIA[c], items: secciones.get(c)!.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) })),
    yaHay: yaHay.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    faltantes: pendientes.map(f => f.id),
  };
}

/** Lo que define la lista: los platos de cada día y cuántas personas comen. */
export const firmaMercado = (c: Pick<CicloHogar, 'menu'>, personas: number) =>
  `${personas}|${c.menu.map(d => COMIDAS.map(x => d[x.id] ?? '-').join(',')).join(';')}`;

export const itemsDelMercado = (m: MercadoCiclo | null) => (m ? m.secciones.flatMap(s => s.items) : []);

/** Gramos que entran a la despensa al marcar un producto como comprado. */
export const gramosAlComprar = (i: ItemCiclo) => Math.max(1, Math.round((i.gramosCompra ?? i.gramos) * 10) / 10);

export const textoGramos = formatoPeso;

// ───────────── Comprar, cocinar, faltantes (espejo de las funciones SQL) ─────────────
const redondear = (n: number) => Math.round(n * 10) / 10;
const TOPE = 1000000;

export function comprar(c: CicloHogar, despensa: Despensa, id: string, gramos: number, comprado: boolean): { ciclo: CicloHogar; despensa: Despensa } {
  if (c.estado === 'terminado') return { ciclo: c, despensa };
  const ya = c.comprados[id];
  if (comprado) {
    if (ya !== undefined || !(gramos > 0)) return { ciclo: c, despensa };
    const g = redondear(Math.min(gramos, 100000));
    return { ciclo: { ...c, comprados: { ...c.comprados, [id]: g } }, despensa: { ...despensa, [id]: Math.min(TOPE, (despensa[id] ?? 0) + g) } };
  }
  if (ya === undefined) return { ciclo: c, despensa };
  const { [id]: _quitado, ...comprados } = c.comprados;
  void _quitado;
  return { ciclo: { ...c, comprados }, despensa: id in despensa ? { ...despensa, [id]: Math.max(0, redondear(despensa[id] - ya)) } : despensa };
}

export function cocinar(c: CicloHogar, despensa: Despensa, d: number, comida: Comida, plato: { receta: string; personas: number; fecha: string; pedido: Record<string, number> }):
  { ciclo: CicloHogar; despensa: Despensa; descontado: Record<string, number> } {
  const clave = claveCocinado(d + 1, comida);
  if (c.estado !== 'en_curso' || d < 0 || d >= c.dias) return { ciclo: c, despensa, descontado: {} };
  if (c.cocinados[clave]) return { ciclo: c, despensa, descontado: c.cocinados[clave].descontado };
  const nueva = { ...despensa };
  const descontado: Record<string, number> = {};
  for (const id of Object.keys(plato.pedido).sort()) {
    const sale = redondear(Math.min(Math.max(0, nueva[id] ?? 0), Math.max(0, plato.pedido[id])));
    if (sale > 0) { nueva[id] = redondear(nueva[id] - sale); descontado[id] = sale; }
  }
  const cocinado: Cocinado = { receta: plato.receta, personas: plato.personas, fecha: plato.fecha, descontado };
  return { ciclo: { ...c, cocinados: { ...c.cocinados, [clave]: cocinado } }, despensa: nueva, descontado };
}

export function deshacerCocinado(c: CicloHogar, despensa: Despensa, d: number, comida: Comida): { ciclo: CicloHogar; despensa: Despensa } {
  const clave = claveCocinado(d + 1, comida);
  const hecho = c.cocinados[clave];
  if (!hecho || c.estado === 'terminado') return { ciclo: c, despensa };
  const { [clave]: _quitado, ...cocinados } = c.cocinados;
  void _quitado;
  const nueva = { ...despensa };
  for (const [id, g] of Object.entries(hecho.descontado)) nueva[id] = Math.min(TOPE, redondear((nueva[id] ?? 0) + g));
  return { ciclo: { ...c, cocinados }, despensa: nueva };
}

/** «Se acabó» deja ese ingrediente en 0 en la despensa. */
export function conFaltante(despensa: Despensa, f: Pick<Faltante, 'ingrediente' | 'motivo'>): Despensa {
  return f.motivo === 'se_acabo' && f.ingrediente in despensa ? { ...despensa, [f.ingrediente]: 0 } : despensa;
}

/** Al generar el mercado: los faltantes que sumó quedan «tenidos en cuenta» por ese ciclo. */
export const marcarTenidos = (faltantes: Faltante[], ids: string[], ciclo: string): Faltante[] =>
  faltantes.map(f => (ids.includes(f.id) && !f.tenidoEnCuenta ? { ...f, tenidoEnCuenta: ciclo } : f));

/** Avance de la despensa para mostrar: ingredientes con algo guardado, de más a menos. */
export function despensaVisible(despensa: Despensa): { id: string; nombre: string; gramos: number; categoria: Categoria }[] {
  return Object.entries(despensa)
    .filter(([, g]) => g > 0.5)
    .flatMap(([id, gramos]) => { try { const i = ingrediente(id); return [{ id, nombre: i.nombre, gramos, categoria: i.categoria }]; } catch { return []; } })
    .sort((a, b) => ORDEN_CATEGORIAS.indexOf(a.categoria) - ORDEN_CATEGORIAS.indexOf(b.categoria) || a.nombre.localeCompare(b.nombre, 'es'));
}

// ───────────── Datos guardados (localStorage o nube) → forma válida ─────────────
const objeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const ID_RECETA = /^[a-z0-9-]{1,60}$/;
const ID_ING = /^[a-z0-9-]{1,40}$/;
const gramosOk = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= TOPE;

export function limpiarGramos(x: unknown): Record<string, number> {
  const r: Record<string, number> = {};
  if (objeto(x)) for (const [k, v] of Object.entries(x)) if (ID_ING.test(k) && gramosOk(v)) r[k] = v;
  return r;
}

export function limpiarCiclo(x: unknown): CicloHogar | null {
  if (!objeto(x) || typeof x.id !== 'string' || !DIAS_CICLO.includes(x.dias as DiasCiclo) || typeof x.inicio !== 'string' || !FECHA.test(x.inicio)) return null;
  const estado: EstadoCiclo = x.estado === 'en_curso' || x.estado === 'terminado' ? x.estado : 'armando';
  const dias = x.dias as DiasCiclo;
  const crudo = Array.isArray(x.menu) ? x.menu : [];
  const menu = Array.from({ length: dias }, (_, i) => {
    const d = crudo[i];
    const r: DiaCiclo = {};
    if (objeto(d)) for (const { id } of COMIDAS) if (typeof d[id] === 'string' && ID_RECETA.test(d[id] as string)) r[id] = d[id] as string;
    return r;
  });
  const cocinados: Record<string, Cocinado> = {};
  if (objeto(x.cocinados)) {
    for (const [k, v] of Object.entries(x.cocinados)) {
      const [dia, comida] = k.split(':');
      if (!objeto(v) || !(+dia >= 1 && +dia <= dias) || !COMIDAS.some(c => c.id === comida)) continue;
      if (typeof v.receta !== 'string' || !ID_RECETA.test(v.receta) || typeof v.fecha !== 'string' || !FECHA.test(v.fecha)) continue;
      cocinados[k] = { receta: v.receta, personas: typeof v.personas === 'number' ? v.personas : 1, fecha: v.fecha, descontado: limpiarGramos(v.descontado) };
    }
  }
  const mercado = objeto(x.mercado) && Array.isArray(x.mercado.secciones) ? (x.mercado as unknown as MercadoCiclo) : null;
  return { id: x.id, dias, inicio: x.inicio, estado, menu, mercado, comprados: limpiarGramos(x.comprados), cocinados };
}

export function limpiarFaltantes(x: unknown): Faltante[] {
  if (!Array.isArray(x)) return [];
  return x.flatMap(f => {
    if (!objeto(f) || typeof f.id !== 'string' || typeof f.ingrediente !== 'string' || !ID_ING.test(f.ingrediente)) return [];
    if (f.motivo !== 'se_acabo' && f.motivo !== 'falto') return [];
    return [{
      id: f.id, ciclo: typeof f.ciclo === 'string' ? f.ciclo : null, ingrediente: f.ingrediente, motivo: f.motivo,
      gramos: typeof f.gramos === 'number' && f.gramos >= 1 && f.gramos <= 100000 ? f.gramos : null,
      nota: typeof f.nota === 'string' && f.nota.trim() ? f.nota.trim().slice(0, 200) : null,
      creado: typeof f.creado === 'string' ? f.creado : '', tenidoEnCuenta: typeof f.tenidoEnCuenta === 'string' ? f.tenidoEnCuenta : null,
    } satisfies Faltante];
  });
}
