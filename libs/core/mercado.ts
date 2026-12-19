// Lista de mercado consolidada desde el menú.
// Suma ingredientes repetidos, agrupa por categoría y redondea hacia arriba a unidades de compra.
// En ciclo quincenal o mensual, frutas, verduras, lácteos y pan van aparte («Frescos: comprar por semana») con la cantidad semanal.
import { ingrediente, type Cantidad, type Categoria, type Compra } from './recetas.ts';
import { platos, type Menu } from './menu.ts';
import { porcion, type MetaDiaria } from './porciones.ts';

export type Ciclo = 'semanal' | 'quincenal' | 'mensual';
export const SEMANAS: Record<Ciclo, number> = { semanal: 1, quincenal: 2, mensual: 4 };
export const FRESCAS: Categoria[] = ['frutas', 'verduras', 'lacteos', 'panaderia'];

export const NOMBRE_CATEGORIA: Record<Categoria | 'frescos', string> = {
  proteinas: 'Carnes y pescado', huevos: 'Huevos', granos: 'Granos y harinas', enlatados: 'Enlatados',
  despensa: 'Despensa', frutas: 'Frutas', verduras: 'Verduras y hierbas', lacteos: 'Lácteos', panaderia: 'Pan y arepas',
  frescos: 'Frescos: comprar por semana',
};
export const ORDEN_CATEGORIAS: Categoria[] = ['proteinas', 'huevos', 'verduras', 'frutas', 'lacteos', 'panaderia', 'granos', 'enlatados', 'despensa'];
const ORDEN = ORDEN_CATEGORIAS;

export interface ItemMercado {
  id: string;
  nombre: string;
  categoria: Categoria;
  /** Gramos que piden las recetas en el periodo (o en la semana, si es fresco por semana). */
  gramos: number;
  /** Lo que se compra, redondeado hacia arriba. */
  compra: string;
  /** Cantidad comprada en gramos (o null si es de despensa). */
  gramosCompra: number | null;
  porSemana: boolean;
}

export interface SeccionMercado { id: Categoria | 'frescos'; nombre: string; items: ItemMercado[] }
export interface ListaMercado { ciclo: Ciclo; semanas: number; secciones: SeccionMercado[]; total: number }

export const formatoPeso = (g: number) =>
  g >= 1000 ? `${(g / 1000).toLocaleString('es-CO', { maximumFractionDigits: 2 })} kg` : `${Math.round(g)} g`;

const EPS = 1e-6;

export function redondearCompra(gramos: number, compra: Compra): { texto: string; gramos: number | null } {
  if (!(gramos > 0)) return { texto: '—', gramos: 0 };
  switch (compra.tipo) {
    case 'unidad': {
      const n = Math.max(1, Math.ceil(gramos / compra.gramos - EPS));
      return { texto: `${n} ${n === 1 ? compra.singular : compra.plural}`, gramos: n * compra.gramos };
    }
    case 'paquete': {
      const tamanos = [...compra.tamanos].sort((a, b) => a - b);
      const mayor = tamanos[tamanos.length - 1];
      const enteros = gramos > mayor ? Math.floor(gramos / mayor) : 0;
      const resto = gramos - enteros * mayor;
      const extra = resto > EPS ? tamanos.find(t => t >= resto - EPS) ?? mayor : 0;
      const partes = [...Array(enteros).fill(mayor), ...(extra ? [extra] : [])] as number[];
      const conteo = new Map<number, number>();
      partes.forEach(p => conteo.set(p, (conteo.get(p) ?? 0) + 1));
      const texto = [...conteo].sort((a, b) => b[0] - a[0]).map(([t, n]) => `${n} × ${formatoPeso(t)}`).join(' + ');
      return { texto, gramos: partes.reduce((a, b) => a + b, 0) };
    }
    case 'peso': {
      const g = Math.ceil(gramos / compra.paso - EPS) * compra.paso;
      return { texto: formatoPeso(g), gramos: g };
    }
    case 'despensa':
      return { texto: `Revisar en casa (≈ ${formatoPeso(Math.ceil(gramos))})`, gramos: null };
  }
}

/** Suma cantidades repetidas. */
export function consolidar(cantidades: Cantidad[]): Map<string, number> {
  const suma = new Map<string, number>();
  for (const { id, gramos } of cantidades) if (gramos > 0) suma.set(id, (suma.get(id) ?? 0) + gramos);
  return suma;
}

/** `semana`: cantidades de UNA semana de menú (todas las personas). */
export function listaMercado(semana: Cantidad[], ciclo: Ciclo): ListaMercado {
  const semanas = SEMANAS[ciclo];
  const secciones = new Map<Categoria | 'frescos', ItemMercado[]>();
  for (const [id, gramosSemana] of consolidar(semana)) {
    const ing = ingrediente(id);
    const porSemana = semanas > 1 && FRESCAS.includes(ing.categoria);
    const gramos = porSemana ? gramosSemana : gramosSemana * semanas;
    const r = redondearCompra(gramos, ing.compra);
    const clave = porSemana ? 'frescos' : ing.categoria;
    const item: ItemMercado = { id, nombre: ing.nombre, categoria: ing.categoria, gramos, compra: r.texto, gramosCompra: r.gramos, porSemana };
    secciones.set(clave, [...(secciones.get(clave) ?? []), item]);
  }
  const orden = (a: ItemMercado, b: ItemMercado) =>
    ORDEN.indexOf(a.categoria) - ORDEN.indexOf(b.categoria) || a.nombre.localeCompare(b.nombre, 'es');
  const lista: SeccionMercado[] = [...ORDEN, 'frescos' as const]
    .filter(c => secciones.has(c))
    .map(c => ({ id: c, nombre: NOMBRE_CATEGORIA[c], items: secciones.get(c)!.sort(orden) }));
  return { ciclo, semanas, secciones: lista, total: lista.reduce((n, s) => n + s.items.length, 0) };
}

/** Cantidades de una semana de menú, sumando la porción de cada persona en cada plato. */
export function cantidadesSemana(menu: Menu, metas: (MetaDiaria | null)[]): Cantidad[] {
  return platos(menu).flatMap(({ receta }) =>
    receta ? metas.flatMap(m => porcion(receta, m, undefined, menu.evitar).ingredientes.map(({ id, gramos }) => ({ id, gramos }))) : []);
}
