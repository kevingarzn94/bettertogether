// Modelo de ingredientes y recetas. Las cifras nutricionales vienen solo de datos/nutrientes.json (USDA FoodData Central).
// Lo que no tenga cifra verificada queda porVerificar: nunca se inventa un valor.
import { CATALOGO, coincide, porcionCoincide, type IngredienteBase } from './datos/catalogo.ts';
import datos from './datos/nutrientes.json' with { type: 'json' };

export type { Categoria, Rol, Medida, Compra } from './datos/catalogo.ts';

export interface Nutrientes { kcal: number; proteina: number; carbohidratos: number; grasa: number; fibra: number }

export interface Fuente {
  nombre: 'USDA FoodData Central';
  fdcId: number;
  descripcion: string;
  tipoDato: string;
  consultado: string;
}

/** Peso de una unidad según USDA (foodPortions), para «3 a 4 tomates» en el mercado. */
export interface Unidad { singular: string; plural: string; gramos: number; descripcionUsda: string }

export interface Ingrediente extends IngredienteBase {
  /** Por 100 g de la parte comestible, en crudo. null si está por verificar. */
  por100g: Nutrientes | null;
  fuente: Fuente | null;
  porVerificar: boolean;
  /** null si USDA no trae una porción por unidad que sirva: entonces se muestran solo gramos. */
  unidad: Unidad | null;
}

interface Registro {
  fdcId?: number; descripcion?: string; tipoDato?: string; consultado?: string;
  kcal?: number | null; proteina?: number | null; carbohidratos?: number | null; grasa?: number | null; fibra?: number | null;
  porVerificar?: boolean;
  /** Porción por unidad de USDA (foodPortions) que eligió el script según unidadUsda. */
  unidad?: { descripcion: string; gramos: number };
}

function unidadDe(base: IngredienteBase, r: Registro | undefined): Unidad | null {
  const u = r?.unidad;
  // Si el catálogo cambió su unidadUsda y no se volvió a correr el script, mejor solo gramos que una unidad equivocada.
  if (!base.unidadUsda || !u || !(u.gramos > 0) || !porcionCoincide(u.descripcion, base.unidadUsda)) return null;
  return { singular: base.unidadUsda.singular, plural: base.unidadUsda.plural, gramos: u.gramos, descripcionUsda: u.descripcion };
}

const registros = (datos as { ingredientes: Record<string, Registro> }).ingredientes;

function armar(base: IngredienteBase): Ingrediente {
  const r = registros[base.id];
  const completo = r?.fdcId != null && !!base.usda && coincide(r.descripcion ?? '', base.usda) && [r.kcal, r.proteina, r.carbohidratos, r.grasa].every(v => typeof v === 'number');
  if (!r || !completo) return { ...base, por100g: null, fuente: null, porVerificar: true, unidad: null };
  return {
    ...base,
    por100g: { kcal: r.kcal!, proteina: r.proteina!, carbohidratos: r.carbohidratos!, grasa: r.grasa!, fibra: r.fibra ?? 0 },
    fuente: { nombre: 'USDA FoodData Central', fdcId: r.fdcId!, descripcion: r.descripcion!, tipoDato: r.tipoDato!, consultado: r.consultado! },
    porVerificar: false,
    unidad: unidadDe(base, r),
  };
}

export const INGREDIENTES: Record<string, Ingrediente> = Object.fromEntries(CATALOGO.map(b => [b.id, armar(b)]));
export const ingrediente = (id: string): Ingrediente => {
  const i = INGREDIENTES[id];
  if (!i) throw new Error(`Ingrediente desconocido: ${id}`);
  return i;
};

export type Cocina = 'colombiana' | 'mexicana' | 'italiana' | 'griega' | 'oriental' | 'peruana' | 'mediterranea' | 'india' | 'americana';
export const COCINAS: { id: Cocina; nombre: string }[] = [
  { id: 'colombiana', nombre: 'Colombiana' }, { id: 'mexicana', nombre: 'Mexicana' }, { id: 'italiana', nombre: 'Italiana' },
  { id: 'griega', nombre: 'Griega' }, { id: 'oriental', nombre: 'Oriental' }, { id: 'peruana', nombre: 'Peruana' },
  { id: 'mediterranea', nombre: 'Mediterránea' }, { id: 'india', nombre: 'India' }, { id: 'americana', nombre: 'Americana' },
];

export type Comida = 'desayuno' | 'almuerzo' | 'cena';
export const COMIDAS: { id: Comida; nombre: string }[] = [
  { id: 'desayuno', nombre: 'Desayuno' }, { id: 'almuerzo', nombre: 'Almuerzo' }, { id: 'cena', nombre: 'Cena' },
];

export interface Cantidad { id: string; gramos: number }

export interface Receta {
  id: string;
  nombre: string;
  cocina: Cocina;
  comida: Comida;
  /** Minutos totales, máximo 20. */
  minutos: number;
  /** La porción base es para 1 persona; los gramos son crudos y de la parte que se come. */
  ingredientes: Cantidad[];
  pasos: string[];
  etiquetas: string[];
}

export interface Totales extends Nutrientes {
  /** Algún ingrediente no tiene cifra verificada: los totales se quedan cortos. */
  incompleto: boolean;
  sinVerificar: string[];
}

export function totales(lista: Cantidad[]): Totales {
  const t: Totales = { kcal: 0, proteina: 0, carbohidratos: 0, grasa: 0, fibra: 0, incompleto: false, sinVerificar: [] };
  for (const { id, gramos } of lista) {
    const ing = ingrediente(id);
    if (!ing.por100g) { t.incompleto = true; t.sinVerificar.push(id); continue; }
    const f = gramos / 100;
    t.kcal += ing.por100g.kcal * f;
    t.proteina += ing.por100g.proteina * f;
    t.carbohidratos += ing.por100g.carbohidratos * f;
    t.grasa += ing.por100g.grasa * f;
    t.fibra += ing.por100g.fibra * f;
  }
  return t;
}

/** ¿La receta usa alguno de estos ingredientes? */
export const contiene = (r: Receta, ids: readonly string[]) => r.ingredientes.some(c => ids.includes(c.id));
