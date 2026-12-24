// Catálogo de ingredientes SIN cifras nutricionales.
// Los valores por 100 g salen de USDA FoodData Central mediante `npm run nutrientes`
// (scripts/nutrientes.mjs → libs/core/datos/nutrientes.json). Nunca se escriben a mano.
// Convención de pesos: gramos crudos de la parte que se come (ver docs/calculos.md §7).
// Medidas caseras, unidades de compra y rendimiento cocido son equivalencias aproximadas de cocina, no datos nutricionales.

export type Categoria =
  | 'proteinas' | 'huevos' | 'lacteos' | 'verduras' | 'frutas' | 'granos' | 'panaderia' | 'enlatados' | 'despensa';

export type Rol = 'proteina' | 'carbohidrato' | 'verdura' | 'grasa' | 'otro';

export interface Medida { singular: string; plural: string; gramos: number }

export type Compra =
  | { tipo: 'unidad'; singular: string; plural: string; gramos: number }   // se compra por unidades (huevos, aguacates…)
  | { tipo: 'paquete'; tamanos: number[] }                                   // paquetes de 500 g, 1 kg…
  | { tipo: 'peso'; paso: number }                                          // a granel, redondeado hacia arriba al paso
  | { tipo: 'despensa' };                                                   // se revisa en casa; se compra un frasco si falta

export interface BusquedaUsda {
  /** Texto de búsqueda en FoodData Central. */
  consulta: string;
  /** Palabras que debe contener la descripción de USDA (minúsculas) para aceptarla. */
  requiere: string[];
  /** Palabras que descartan un resultado. */
  excluir?: string[];
}

export interface IngredienteBase {
  id: string;
  nombre: string;
  categoria: Categoria;
  rol: Rol;
  medida: Medida;
  compra: Compra;
  /** Gramos cocidos por cada gramo crudo, solo para mostrar el peso en el plato. */
  rendimientoCocido?: number;
  /** Tope en gramos por persona y por comida (por ejemplo, 3 huevos). */
  topeComida?: number;
  /** Sin búsqueda: USDA no tiene un equivalente fiel (productos locales). */
  usda: BusquedaUsda | null;
  /** Para mostrar unidades aproximadas en el mercado («3 a 4 tomates»): qué porción de USDA (foodPortions) usar.
   *  El peso sale de USDA, nunca de aquí; si USDA no trae una porción que cumpla `requiere`, se muestran solo gramos. */
  unidadUsda?: UnidadUsda;
}

export interface UnidadUsda {
  singular: string;
  plural: string;
  /** Palabras que debe tener la descripción de la porción en USDA (minúsculas). */
  requiere: string[];
  excluir?: string[];
}

/** ¿La descripción de una porción de USDA es la que pide el catálogo? */
export function porcionCoincide(descripcion: string, u: UnidadUsda): boolean {
  const d = descripcion.toLowerCase();
  return u.requiere.every(p => d.includes(p)) && !(u.excluir ?? []).some(p => d.includes(p));
}

/** ¿La descripción de USDA cumple la búsqueda del catálogo? Se usa al consultar y al leer el JSON (un cambio de búsqueda invalida datos viejos). */
export function coincide(descripcion: string, b: BusquedaUsda): boolean {
  const d = descripcion.toLowerCase();
  return b.requiere.every(p => d.includes(p)) && !(b.excluir ?? []).some(p => d.includes(p));
}

const u = (singular: string, plural: string, gramos: number): Medida => ({ singular, plural, gramos });
const porUnidad = (singular: string, plural: string, gramos: number): Compra => ({ tipo: 'unidad', singular, plural, gramos });
const paquete = (...tamanos: number[]): Compra => ({ tipo: 'paquete', tamanos });
const peso = (paso: number): Compra => ({ tipo: 'peso', paso });
const despensa: Compra = { tipo: 'despensa' };
const un = (singular: string, plural: string, requiere: string[], excluir?: string[]): UnidadUsda => ({ singular, plural, requiere, excluir });

export const CATALOGO: IngredienteBase[] = [
  // Proteínas
  { id: 'huevo', nombre: 'Huevo', categoria: 'huevos', rol: 'proteina', medida: u('unidad', 'unidades', 50), compra: porUnidad('huevo', 'huevos', 50), topeComida: 150,
    usda: { consulta: 'Egg, whole, raw, fresh', requiere: ['egg', 'whole', 'raw', 'fresh'], excluir: ['duck', 'goose', 'quail', 'turkey'] }, unidadUsda: un('huevo', 'huevos', ['1 large'], ['cup', 'extra']) },
  { id: 'pechuga', nombre: 'Pechuga de pollo sin piel', categoria: 'proteinas', rol: 'proteina', medida: u('palma', 'palmas', 120), compra: paquete(500, 1000), rendimientoCocido: 0.75,
    usda: { consulta: 'Chicken, broilers or fryers, breast, meat only, raw', requiere: ['chicken', 'breast', 'meat only', 'raw'], excluir: ['with skin', 'meat and skin', 'cooked', 'roasted', 'enhanced'] } },
  { id: 'res', nombre: 'Carne de res magra (solomito o lomo)', categoria: 'proteinas', rol: 'proteina', medida: u('palma', 'palmas', 120), compra: paquete(500, 1000), rendimientoCocido: 0.75,
    usda: { consulta: 'Beef tenderloin steak separable lean only trimmed raw', requiere: ['beef', 'tenderloin', 'lean only', 'raw'], excluir: ['cooked', 'broiled', 'roasted'] } },
  { id: 'tilapia', nombre: 'Filete de tilapia', categoria: 'proteinas', rol: 'proteina', medida: u('palma', 'palmas', 120), compra: paquete(500, 1000), rendimientoCocido: 0.8,
    usda: { consulta: 'Fish, tilapia, raw', requiere: ['tilapia', 'raw'], excluir: ['cooked'] } },
  { id: 'salmon', nombre: 'Filete de salmón', categoria: 'proteinas', rol: 'proteina', medida: u('palma', 'palmas', 120), compra: paquete(250, 500), rendimientoCocido: 0.8,
    usda: { consulta: 'Fish, salmon, Atlantic, farmed, raw', requiere: ['salmon', 'atlantic', 'farmed', 'raw'], excluir: ['cooked', 'smoked', 'canned'] } },
  { id: 'cerdo', nombre: 'Lomo de cerdo magro', categoria: 'proteinas', rol: 'proteina', medida: u('palma', 'palmas', 120), compra: paquete(500, 1000), rendimientoCocido: 0.75,
    usda: { consulta: 'Pork, fresh, loin, tenderloin, separable lean only, raw', requiere: ['pork', 'tenderloin', 'lean only', 'raw'], excluir: ['cooked', 'roasted', 'broiled', 'enhanced'] } },
  { id: 'res-molida', nombre: 'Carne de res molida (90 % magra)', categoria: 'proteinas', rol: 'proteina', medida: u('palma', 'palmas', 120), compra: paquete(500, 1000), rendimientoCocido: 0.75,
    usda: { consulta: 'Beef, ground, 90% lean meat 10% fat raw', requiere: ['beef', 'ground', '90% lean', 'raw'], excluir: ['cooked', 'patty', 'grass'] } },
  { id: 'camaron', nombre: 'Camarón pelado', categoria: 'proteinas', rol: 'proteina', medida: u('palma', 'palmas', 120), compra: paquete(500), rendimientoCocido: 0.8,
    usda: { consulta: 'Crustaceans, shrimp, raw', requiere: ['shrimp', 'raw'], excluir: ['cooked', 'canned', 'breaded', 'imitation'] } },
  { id: 'tofu', nombre: 'Tofu firme', categoria: 'proteinas', rol: 'proteina', medida: u('palma', 'palmas', 120), compra: paquete(250, 500),
    usda: { consulta: 'Tofu, raw, firm, prepared with calcium sulfate', requiere: ['tofu', 'raw', 'firm', 'calcium sulfate'], excluir: ['fried', 'extra', 'silken', 'dried', 'magnesium'] } },
  { id: 'muslo', nombre: 'Muslo de pollo sin piel', categoria: 'proteinas', rol: 'proteina', medida: u('palma', 'palmas', 120), compra: paquete(500, 1000), rendimientoCocido: 0.75,
    usda: { consulta: 'Chicken, broilers or fryers, drumstick, meat only, raw', requiere: ['chicken', 'drumstick', 'meat only', 'raw'], excluir: ['cooked', 'roasted', 'fried', 'stewed', 'skin'] },
    unidadUsda: un('muslo', 'muslos', ['drumstick without skin']) },
  { id: 'contramuslo', nombre: 'Contramuslo de pollo sin piel', categoria: 'proteinas', rol: 'proteina', medida: u('palma', 'palmas', 120), compra: paquete(500, 1000), rendimientoCocido: 0.75,
    usda: { consulta: 'Chicken, broilers or fryers, thigh, meat only, raw', requiere: ['chicken', 'thigh', 'meat only', 'raw'], excluir: ['cooked', 'roasted', 'fried', 'stewed', 'skin'] },
    unidadUsda: un('contramuslo', 'contramuslos', ['thigh without skin']) },
  { id: 'atun', nombre: 'Atún en agua (escurrido)', categoria: 'enlatados', rol: 'proteina', medida: u('lata', 'latas', 120), compra: porUnidad('lata', 'latas', 120),
    usda: { consulta: 'Fish, tuna, light, canned in water, drained solids', requiere: ['tuna', 'canned in water', 'drained'], excluir: ['salt', 'without'] } },
  { id: 'frijol-negro', nombre: 'Fríjol negro en lata (escurrido)', categoria: 'enlatados', rol: 'proteina', medida: u('taza', 'tazas', 170), compra: porUnidad('lata', 'latas', 240),
    usda: { consulta: 'Beans, black, canned, drained solids', requiere: ['beans', 'black', 'canned', 'drained'], excluir: ['turtle', 'soup'] } }, // «drained» con o sin «rinsed», igual que el garbanzo
  { id: 'garbanzo', nombre: 'Garbanzo en lata (escurrido)', categoria: 'enlatados', rol: 'proteina', medida: u('taza', 'tazas', 160), compra: porUnidad('lata', 'latas', 240),
    usda: { consulta: 'Chickpeas (garbanzo beans, bengal gram), mature seeds, canned, drained solids', requiere: ['chickpeas', 'canned', 'drained'] } }, // «drained» con o sin «rinsed», igual que el fríjol
  { id: 'lenteja', nombre: 'Lenteja roja o común (cruda)', categoria: 'granos', rol: 'proteina', medida: u('taza', 'tazas', 190), compra: paquete(500, 1000), rendimientoCocido: 2.5,
    usda: { consulta: 'Lentils, raw', requiere: ['lentils', 'raw'], excluir: ['sprouted', 'pink', 'cooked'] } },

  // Granos y harinas
  { id: 'arroz', nombre: 'Arroz blanco (crudo)', categoria: 'granos', rol: 'carbohidrato', medida: u('taza', 'tazas', 185), compra: paquete(500, 1000), rendimientoCocido: 2.8,
    usda: { consulta: 'Rice, white, long-grain, regular, raw, enriched', requiere: ['rice', 'white', 'long-grain', 'raw'], excluir: ['cooked', 'parboiled', 'instant', 'precooked'] } },
  { id: 'quinua', nombre: 'Quinua (cruda)', categoria: 'granos', rol: 'carbohidrato', medida: u('taza', 'tazas', 170), compra: paquete(500), rendimientoCocido: 2.7,
    usda: { consulta: 'Quinoa, uncooked', requiere: ['quinoa', 'uncooked'] } },
  { id: 'pasta', nombre: 'Pasta seca', categoria: 'granos', rol: 'carbohidrato', medida: u('taza', 'tazas', 100), compra: paquete(250, 500), rendimientoCocido: 2.3,
    usda: { consulta: 'Pasta, dry, enriched', requiere: ['pasta', 'dry'], excluir: ['whole', 'fresh', 'cooked', 'gluten', 'corn'] } },
  { id: 'avena', nombre: 'Avena en hojuelas', categoria: 'granos', rol: 'carbohidrato', medida: u('taza', 'tazas', 80), compra: paquete(500, 1000),
    usda: { consulta: 'Oats, whole grain, rolled, old fashioned', requiere: ['oats', 'rolled'], excluir: ['bran', 'instant', 'flour', 'cooked', 'beverage', 'milk', 'granola', 'puffed'] } },
  { id: 'papa', nombre: 'Papa', categoria: 'verduras', rol: 'carbohidrato', medida: u('papa mediana', 'papas medianas', 150), compra: peso(500),
    usda: { consulta: 'Potatoes, flesh and skin, raw', requiere: ['potatoes', 'flesh', 'raw'], excluir: ['sweet', 'baked', 'boiled', 'microwaved', 'mashed', 'fried', 'red', 'russet', 'white', 'hash'] }, unidadUsda: un('papa', 'papas', ['medium'], ['slice']) },
  { id: 'arepa', nombre: 'Arepa de maíz blanco', categoria: 'panaderia', rol: 'carbohidrato', medida: u('arepa', 'arepas', 80), compra: porUnidad('arepa', 'arepas', 80),
    usda: null },
  { id: 'tortilla', nombre: 'Tortilla de maíz', categoria: 'panaderia', rol: 'carbohidrato', medida: u('tortilla', 'tortillas', 25), compra: porUnidad('tortilla', 'tortillas', 25),
    usda: { consulta: 'Tortillas, ready-to-bake or -fry, corn', requiere: ['tortilla', 'corn'], excluir: ['flour', 'chips', 'salt', 'beef', 'blue'] } },
  { id: 'pan-integral', nombre: 'Pan integral tajado', categoria: 'panaderia', rol: 'carbohidrato', medida: u('tajada', 'tajadas', 30), compra: porUnidad('tajada', 'tajadas', 30),
    usda: { consulta: 'Bread, whole-wheat, commercially prepared', requiere: ['bread', 'whole-wheat', 'commercially prepared'], excluir: ['toasted'] }, unidadUsda: un('tajada', 'tajadas', ['slice'], ['thin', 'thick', 'toasted']) },
  { id: 'pan-pita', nombre: 'Pan árabe (pita)', categoria: 'panaderia', rol: 'carbohidrato', medida: u('pan', 'panes', 60), compra: porUnidad('pan', 'panes', 60),
    usda: { consulta: 'Bread, pita, white, enriched', requiere: ['bread', 'pita', 'white'] }, unidadUsda: un('pan', 'panes', ['pita'], ['small']) },

  // Verduras y hierbas
  { id: 'tomate', nombre: 'Tomate', categoria: 'verduras', rol: 'verdura', medida: u('tomate', 'tomates', 120), compra: peso(250),
    usda: { consulta: 'Tomatoes, red, ripe, raw, year round average', requiere: ['tomatoes', 'red', 'ripe', 'raw'], excluir: ['cherry', 'green', 'canned', 'cooked', 'juice'] }, unidadUsda: un('tomate', 'tomates', ['medium'], ['slice', 'cherry']) },
  { id: 'cebolla', nombre: 'Cebolla cabezona', categoria: 'verduras', rol: 'verdura', medida: u('cebolla mediana', 'cebollas medianas', 110), compra: peso(250),
    usda: { consulta: 'Onions, raw', requiere: ['onions', 'raw'], excluir: ['spring', 'scallions', 'welsh', 'sweet', 'young', 'dehydrated', 'rings', 'cooked'] }, unidadUsda: un('cebolla', 'cebollas', ['medium'], ['slice', 'ring']) },
  { id: 'cebolla-larga', nombre: 'Cebolla larga', categoria: 'verduras', rol: 'verdura', medida: u('tallo', 'tallos', 15), compra: peso(100),
    usda: { consulta: 'Onions, welsh, raw', requiere: ['onions', 'welsh', 'raw'] } }, // Allium fistulosum
  { id: 'zanahoria', nombre: 'Zanahoria', categoria: 'verduras', rol: 'verdura', medida: u('zanahoria', 'zanahorias', 70), compra: peso(250),
    usda: { consulta: 'Carrots, raw', requiere: ['carrots', 'raw'], excluir: ['baby', 'juice', 'cooked', 'canned', 'frozen', 'dehydrated'] }, unidadUsda: un('zanahoria', 'zanahorias', ['medium'], ['slice', 'strip']) },
  { id: 'lechuga', nombre: 'Lechuga', categoria: 'verduras', rol: 'verdura', medida: u('taza', 'tazas', 50), compra: peso(250),
    usda: { consulta: 'Lettuce, green leaf, raw', requiere: ['lettuce', 'green leaf', 'raw'] } },
  { id: 'pepino', nombre: 'Pepino cohombro', categoria: 'verduras', rol: 'verdura', medida: u('pepino', 'pepinos', 200), compra: porUnidad('pepino', 'pepinos', 200),
    usda: { consulta: 'Cucumber, with peel, raw', requiere: ['cucumber', 'with peel', 'raw'] } },
  { id: 'brocoli', nombre: 'Brócoli', categoria: 'verduras', rol: 'verdura', medida: u('taza', 'tazas', 90), compra: peso(250),
    usda: { consulta: 'Broccoli, raw', requiere: ['broccoli', 'raw'], excluir: ['raab', 'chinese', 'leaves', 'stalks', 'flower', 'frozen', 'cooked'] } },
  { id: 'espinaca', nombre: 'Espinaca', categoria: 'verduras', rol: 'verdura', medida: u('taza', 'tazas', 30), compra: peso(250),
    usda: { consulta: 'Spinach, raw', requiere: ['spinach', 'raw'], excluir: ['mustard', 'water', 'new zealand', 'frozen', 'cooked', 'canned'] } },
  { id: 'pimenton', nombre: 'Pimentón', categoria: 'verduras', rol: 'verdura', medida: u('pimentón', 'pimentones', 120), compra: porUnidad('pimentón', 'pimentones', 120),
    usda: { consulta: 'Peppers, sweet, red, raw', requiere: ['peppers', 'sweet', 'red', 'raw'], excluir: ['cooked', 'frozen', 'canned', 'sauteed'] }, unidadUsda: un('pimentón', 'pimentones', ['medium'], ['slice', 'ring', 'strip', 'small', 'large']) },
  { id: 'maiz', nombre: 'Maíz tierno en lata (escurrido)', categoria: 'enlatados', rol: 'carbohidrato', medida: u('taza', 'tazas', 160), compra: porUnidad('lata', 'latas', 200),
    usda: { consulta: 'Corn, sweet, yellow, canned, whole kernel, drained solids', requiere: ['corn', 'sweet', 'canned', 'whole kernel', 'drained'], excluir: ['no salt', 'cream', 'vacuum'] } },
  { id: 'champinon', nombre: 'Champiñones', categoria: 'verduras', rol: 'verdura', medida: u('taza', 'tazas', 70), compra: paquete(250, 500),
    usda: { consulta: 'Mushrooms, white, raw', requiere: ['mushrooms', 'white', 'raw'], excluir: ['cooked', 'stir-fried', 'microwaved', 'exposed', 'canned'] },
    unidadUsda: un('champiñón', 'champiñones', ['1 medium']) },
  { id: 'calabacin', nombre: 'Calabacín (zucchini)', categoria: 'verduras', rol: 'verdura', medida: u('taza', 'tazas', 120), compra: peso(250),
    usda: { consulta: 'Squash, summer, zucchini, includes skin, raw', requiere: ['zucchini', 'includes skin', 'raw'], excluir: ['cooked', 'baby', 'frozen'] },
    unidadUsda: un('calabacín', 'calabacines', ['medium'], ['slice', 'cup']) },
  { id: 'berenjena', nombre: 'Berenjena', categoria: 'verduras', rol: 'verdura', medida: u('taza', 'tazas', 80), compra: peso(250),
    usda: { consulta: 'Eggplant, raw', requiere: ['eggplant', 'raw'], excluir: ['cooked', 'pickled'] } },
  { id: 'ahuyama', nombre: 'Ahuyama (sin cáscara)', categoria: 'verduras', rol: 'carbohidrato', medida: u('taza', 'tazas', 140), compra: peso(500),
    usda: { consulta: 'Squash, winter, butternut, raw', requiere: ['squash', 'butternut', 'raw'], excluir: ['cooked', 'frozen'] } },
  { id: 'jengibre', nombre: 'Jengibre fresco', categoria: 'verduras', rol: 'otro', medida: u('cucharadita rallada', 'cucharaditas ralladas', 2), compra: peso(50),
    usda: { consulta: 'Ginger root, raw', requiere: ['ginger root', 'raw'] } },
  { id: 'cilantro', nombre: 'Cilantro', categoria: 'verduras', rol: 'verdura', medida: u('cucharada picada', 'cucharadas picadas', 2), compra: peso(50),
    usda: { consulta: 'Coriander (cilantro) leaves, raw', requiere: ['cilantro', 'raw'] } },
  { id: 'albahaca', nombre: 'Albahaca fresca', categoria: 'verduras', rol: 'verdura', medida: u('cucharada picada', 'cucharadas picadas', 2), compra: peso(50),
    usda: { consulta: 'Basil, fresh', requiere: ['basil', 'fresh'] } },
  { id: 'ajo', nombre: 'Ajo', categoria: 'verduras', rol: 'otro', medida: u('diente', 'dientes', 3), compra: peso(50),
    usda: { consulta: 'Garlic, raw', requiere: ['garlic', 'raw'] } },

  // Frutas
  { id: 'aguacate', nombre: 'Aguacate (pulpa)', categoria: 'frutas', rol: 'grasa', medida: u('aguacate', 'aguacates', 150), compra: porUnidad('aguacate', 'aguacates', 150),
    usda: { consulta: 'Avocados, raw, California', requiere: ['avocados', 'raw', 'california'] }, unidadUsda: un('aguacate', 'aguacates', ['fruit'], ['cup', 'slice']) },
  { id: 'banano', nombre: 'Banano (pelado)', categoria: 'frutas', rol: 'carbohidrato', medida: u('banano', 'bananos', 100), compra: porUnidad('banano', 'bananos', 100),
    usda: { consulta: 'Bananas, raw', requiere: ['bananas', 'raw'], excluir: ['dehydrated', 'powder'] }, unidadUsda: un('banano', 'bananos', ['medium'], ['slice', 'cup']) },
  { id: 'fresa', nombre: 'Fresa', categoria: 'frutas', rol: 'carbohidrato', medida: u('taza', 'tazas', 150), compra: peso(250),
    usda: { consulta: 'Strawberries, raw', requiere: ['strawberries', 'raw'] }, unidadUsda: un('fresa', 'fresas', ['medium'], ['cup', 'slice']) },
  { id: 'platano', nombre: 'Plátano maduro', categoria: 'frutas', rol: 'carbohidrato', medida: u('plátano', 'plátanos', 180), compra: peso(500),
    usda: { consulta: 'Plantains, yellow, raw', requiere: ['plantains', 'yellow', 'raw'], excluir: ['fried', 'baked', 'cooked', 'green'] },
    unidadUsda: un('plátano', 'plátanos', ['1 plantain']) },
  { id: 'manzana', nombre: 'Manzana', categoria: 'frutas', rol: 'carbohidrato', medida: u('manzana', 'manzanas', 150), compra: porUnidad('manzana', 'manzanas', 150),
    usda: { consulta: 'Apples, raw, with skin', requiere: ['apples', 'raw', 'with skin'], excluir: ['cooked', 'dried'] }, unidadUsda: un('manzana', 'manzanas', ['medium'], ['slice', 'cup']) },
  { id: 'mango', nombre: 'Mango (pulpa)', categoria: 'frutas', rol: 'carbohidrato', medida: u('taza', 'tazas', 165), compra: peso(500),
    usda: { consulta: 'Mangos, raw', requiere: ['mango', 'raw'], excluir: ['dried', 'juice', 'nectar'] } },
  { id: 'arandanos', nombre: 'Arándanos', categoria: 'frutas', rol: 'carbohidrato', medida: u('taza', 'tazas', 148), compra: paquete(125, 250),
    usda: { consulta: 'Blueberries, raw', requiere: ['blueberries', 'raw'], excluir: ['wild', 'dried', 'frozen'] } },
  { id: 'limon', nombre: 'Limón (jugo)', categoria: 'frutas', rol: 'otro', medida: u('limón', 'limones', 30), compra: porUnidad('limón', 'limones', 30),
    usda: { consulta: 'Lime juice, raw', requiere: ['lime juice', 'raw'] }, unidadUsda: un('limón', 'limones', ['lime yields']) },

  // Lácteos
  { id: 'leche', nombre: 'Leche entera', categoria: 'lacteos', rol: 'otro', medida: u('taza', 'tazas', 244), compra: paquete(1000),
    usda: { consulta: 'Milk, whole, 3.25% milkfat, with added vitamin D', requiere: ['milk', 'whole', '3.25%'], excluir: ['dry', 'canned', 'chocolate', 'buttermilk', 'human', 'goat', 'indian', 'sheep'] } },
  { id: 'mozzarella', nombre: 'Queso mozzarella', categoria: 'lacteos', rol: 'proteina', medida: u('tajada', 'tajadas', 20), compra: paquete(250, 500),
    usda: { consulta: 'Cheese, mozzarella, part skim milk', requiere: ['cheese', 'mozzarella', 'part skim'], excluir: ['low moisture', 'low sodium', 'substitute'] } },
  { id: 'feta', nombre: 'Queso feta', categoria: 'lacteos', rol: 'proteina', medida: u('cucharada', 'cucharadas', 10), compra: paquete(200),
    usda: { consulta: 'Cheese, feta', requiere: ['cheese', 'feta'] } },
  { id: 'queso-campesino', nombre: 'Queso campesino', categoria: 'lacteos', rol: 'proteina', medida: u('tajada', 'tajadas', 30), compra: paquete(250, 500),
    usda: null },
  { id: 'ricotta', nombre: 'Queso ricotta', categoria: 'lacteos', rol: 'proteina', medida: u('cucharada', 'cucharadas', 15), compra: paquete(250, 500),
    usda: { consulta: 'Cheese, ricotta, part skim milk', requiere: ['cheese', 'ricotta', 'part skim'] } },
  { id: 'yogur-griego', nombre: 'Yogur griego natural', categoria: 'lacteos', rol: 'proteina', medida: u('taza', 'tazas', 240), compra: paquete(500, 1000),
    usda: { consulta: 'Yogurt, Greek, plain, whole milk', requiere: ['yogurt', 'greek', 'plain', 'whole milk'], excluir: ['nonfat', 'lowfat', 'vanilla', 'strawberry', 'fruit'] } }, // en casa: griego entero natural
  { id: 'yogur', nombre: 'Yogur natural', categoria: 'lacteos', rol: 'otro', medida: u('cucharada', 'cucharadas', 15), compra: paquete(500, 1000),
    usda: { consulta: 'Yogurt, plain, whole milk', requiere: ['yogurt', 'plain', 'whole milk'], excluir: ['greek'] } },

  // Despensa
  { id: 'aceite', nombre: 'Aceite vegetal', categoria: 'despensa', rol: 'grasa', medida: u('cucharadita', 'cucharaditas', 4.5), compra: despensa,
    usda: { consulta: 'Oil, canola', requiere: ['oil', 'canola'], excluir: ['industrial', 'high oleic', 'margarine'] } },
  { id: 'aceite-oliva', nombre: 'Aceite de oliva', categoria: 'despensa', rol: 'grasa', medida: u('cucharadita', 'cucharaditas', 4.5), compra: despensa,
    usda: { consulta: 'Oil, olive, salad or cooking', requiere: ['oil', 'olive'] } },
  { id: 'mani', nombre: 'Mantequilla de maní', categoria: 'despensa', rol: 'grasa', medida: u('cucharada', 'cucharadas', 16), compra: despensa,
    usda: { consulta: 'Peanut butter, smooth style, without salt', requiere: ['peanut butter', 'smooth', 'without salt'], excluir: ['reduced', 'fortified'] } },
  { id: 'chia', nombre: 'Semillas de chía', categoria: 'despensa', rol: 'otro', medida: u('cucharada', 'cucharadas', 12), compra: despensa,
    usda: { consulta: 'Seeds, chia seeds, dried', requiere: ['chia', 'dried'] } },
  { id: 'leche-coco', nombre: 'Leche de coco en lata', categoria: 'enlatados', rol: 'grasa', medida: u('cucharada', 'cucharadas', 15), compra: porUnidad('lata', 'latas', 400),
    usda: { consulta: 'Nuts, coconut milk, canned', requiere: ['coconut milk', 'canned'], excluir: ['sweetened', 'beverage'] } },
  { id: 'soya', nombre: 'Salsa de soya', categoria: 'despensa', rol: 'otro', medida: u('cucharada', 'cucharadas', 16), compra: despensa,
    usda: { consulta: 'Soy sauce made from soy and wheat (shoyu)', requiere: ['soy sauce', 'shoyu'], excluir: ['low sodium'] } },
  { id: 'hummus', nombre: 'Hummus', categoria: 'despensa', rol: 'proteina', medida: u('cucharada', 'cucharadas', 15), compra: paquete(250),
    usda: { consulta: 'Hummus, commercial', requiere: ['hummus', 'commercial'] } },
  { id: 'curry', nombre: 'Curry en polvo', categoria: 'despensa', rol: 'otro', medida: u('cucharadita', 'cucharaditas', 2), compra: despensa,
    usda: { consulta: 'Spices, curry powder', requiere: ['curry powder'] } },
];
