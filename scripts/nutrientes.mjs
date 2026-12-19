// npm run nutrientes → consulta USDA FoodData Central y guarda libs/core/datos/nutrientes.json.
// Solo tipos de dato Foundation y SR Legacy. Llave: FDC_API_KEY en .env (nunca en Git); sin llave usa DEMO_KEY con pausas.
// Reanudable: conserva lo ya consultado. `--todo` vuelve a consultar todo; `--solo id1,id2` solo esos.
// Porciones: de cada alimento elegido guarda sus foodPortions completas en libs/core/datos/porciones-usda.json (referencia,
// no entra a la app) y copia a nutrientes.json solo la porción por unidad que pide el catálogo (unidadUsda), para
// «3 a 4 tomates» en el mercado. Si se cambia unidadUsda, basta correr el script otra vez: no vuelve a consultar.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { CATALOGO, coincide, porcionCoincide } from '../libs/core/datos/catalogo.ts';

const SALIDA = new URL('../libs/core/datos/nutrientes.json', import.meta.url);
const PORCIONES = new URL('../libs/core/datos/porciones-usda.json', import.meta.url);
const API = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const DETALLE = 'https://api.nal.usda.gov/fdc/v1/food/';

function llave() {
  if (process.env.FDC_API_KEY) return process.env.FDC_API_KEY;
  const env = new URL('../.env', import.meta.url);
  if (existsSync(env)) {
    const linea = readFileSync(env, 'utf8').split('\n').find(l => /^\s*FDC_API_KEY\s*=/.test(l));
    const valor = linea?.split('=').slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
    if (valor) return valor;
  }
  return 'DEMO_KEY';
}

const KEY = llave();
const DEMO = KEY === 'DEMO_KEY';
const PAUSA_MS = DEMO ? 4000 : 300;
const args = process.argv.slice(2);
const todo = args.includes('--todo');
const solo = args.includes('--solo') ? args[args.indexOf('--solo') + 1].split(',') : null;
// Fecha local (no UTC): de noche en Colombia la UTC ya es el día siguiente.
const hoy = new Date().toLocaleDateString('en-CA');
const dormir = ms => new Promise(r => setTimeout(r, ms));

const previo = existsSync(SALIDA) ? JSON.parse(readFileSync(SALIDA, 'utf8')) : { ingredientes: {} };
const ingredientes = { ...previo.ingredientes };
const porcionesUsda = existsSync(PORCIONES) ? JSON.parse(readFileSync(PORCIONES, 'utf8')).porciones : {};
// Datos de antes de separar los archivos: las porciones vivían dentro de nutrientes.json.
for (const [id, r] of Object.entries(ingredientes)) {
  if (Array.isArray(r.porciones)) { porcionesUsda[id] ??= { fdcId: r.fdcId, porciones: r.porciones }; delete r.porciones; }
}

// Energía: kcal (1008); si un registro Foundation no la trae, Atwater específico (2048) o general (2047).
const valor = (nutrientes, ids) => {
  for (const id of ids) {
    const n = nutrientes.find(x => x.nutrientId === id);
    if (n && typeof n.value === 'number') return { valor: n.value, id };
  }
  return null;
};

function elegir(resultados, b) {
  return resultados.find(f => {
    return coincide(f.description, b)
      && valor(f.foodNutrients, [1008, 2048, 2047]) && valor(f.foodNutrients, [1003]);
  });
}

/** La porción por unidad que pide el catálogo, sacada de las foodPortions de USDA (o nada si no hay una que sirva). */
function elegirUnidad(ing) {
  const r = ingredientes[ing.id];
  if (!r) return;
  delete r.unidad;
  const p = porcionesUsda[ing.id];
  if (!ing.unidadUsda || !r.fdcId || !p || p.fdcId !== r.fdcId) return;
  const u = p.porciones.find(x => (x.cantidad ?? 1) === 1 && x.gramos > 0 && porcionCoincide(x.descripcion, ing.unidadUsda));
  if (u) r.unidad = { descripcion: u.descripcion, gramos: u.gramos };
}

function guardar() {
  for (const ing of CATALOGO) elegirUnidad(ing);
  writeFileSync(PORCIONES, JSON.stringify({
    fuente: 'USDA FoodData Central (foodPortions)',
    api: DETALLE,
    nota: 'Todas las porciones de cada alimento elegido, como referencia. La app solo usa la que pide unidadUsda (copiada en nutrientes.json). Generado por scripts/nutrientes.mjs; no editar a mano.',
    porciones: Object.fromEntries(CATALOGO.map(i => [i.id, porcionesUsda[i.id]]).filter(([, v]) => v)),
  }, null, 1) + '\n');
  const orden = Object.fromEntries(CATALOGO.map(i => [i.id, ingredientes[i.id]]).filter(([, v]) => v));
  writeFileSync(SALIDA, JSON.stringify({
    fuente: 'USDA FoodData Central (Foundation, SR Legacy)',
    api: API,
    nota: 'Valores por 100 g de la parte comestible. Generado por scripts/nutrientes.mjs; no editar a mano.',
    ingredientes: orden,
  }, null, 2) + '\n');
}

/** foodPortions → [{ descripcion, gramos }]. SR Legacy describe la porción en «modifier»; Foundation en portionDescription/measureUnit. */
function porciones(detalle) {
  return (detalle.foodPortions ?? [])
    .filter(p => typeof p.gramWeight === 'number' && p.gramWeight > 0)
    .map(p => {
      const unidad = p.measureUnit?.name && p.measureUnit.name !== 'undetermined' ? p.measureUnit.name : '';
      const partes = [p.amount ?? '', unidad, p.modifier ?? '', p.portionDescription && p.portionDescription !== 'Quantity not specified' ? p.portionDescription : ''];
      return { descripcion: partes.map(String).map(x => x.trim()).filter(Boolean).join(' '), gramos: p.gramWeight, cantidad: p.amount ?? 1 };
    })
    .filter(p => p.descripcion);
}

async function traerPorciones(id, fdcId) {
  if (consultas++) await dormir(PAUSA_MS);
  let r = await fetch(`${DETALLE}${fdcId}?${new URLSearchParams({ api_key: KEY })}`);
  if (r.status === 400 || r.status >= 500) { await dormir(PAUSA_MS + 1000); r = await fetch(`${DETALLE}${fdcId}?${new URLSearchParams({ api_key: KEY })}`); }
  if (r.status === 429 || r.status === 403) return r.status;
  if (!r.ok) { console.error(`  ✗ porciones de ${id}: HTTP ${r.status}`); return null; }
  porcionesUsda[id] = { fdcId, porciones: porciones(await r.json()) };
  console.log(`  ✓ porciones de ${id}: ${porcionesUsda[id].porciones.length}`);
  guardar();
  return null;
}

let consultas = 0;
let detenido = null;
for (const ing of CATALOGO) {
  if (solo && !solo.includes(ing.id)) continue;
  if (!ing.usda) {
    ingredientes[ing.id] = { porVerificar: true, motivo: 'Producto local sin equivalente fiel en USDA', consultado: hoy };
    continue;
  }
  if (!todo && !solo && ingredientes[ing.id]?.fdcId && coincide(ingredientes[ing.id].descripcion, ing.usda)) continue;

  const url = `${API}?${new URLSearchParams({ api_key: KEY, query: ing.usda.consulta, dataType: 'Foundation,SR Legacy', pageSize: '25' })}`;
  if (consultas++) await dormir(PAUSA_MS);
  let r = await fetch(url);
  // USDA a veces responde 400 pasajeros a una consulta válida: se reintenta una vez.
  if (r.status === 400) { await dormir(PAUSA_MS + 1000); r = await fetch(url); }
  if (r.status === 429) { detenido = `429 en «${ing.id}» (límite de la llave)`; break; }
  if (r.status === 403) { detenido = `403 en «${ing.id}» (llave inválida: revisa FDC_API_KEY en .env)`; break; }
  if (!r.ok) { console.error(`  ✗ ${ing.id}: HTTP ${r.status}`); continue; }
  const datos = await r.json();
  const f = elegir(datos.foods ?? [], ing.usda);
  if (!f) {
    ingredientes[ing.id] = { porVerificar: true, motivo: `Sin coincidencia fiel para «${ing.usda.consulta}»`, consultado: hoy };
    console.log(`  ? ${ing.id}: sin coincidencia → por verificar`);
    continue;
  }
  const n = f.foodNutrients;
  const energia = valor(n, [1008, 2048, 2047]);
  const g = id => valor(n, [id])?.valor ?? null;
  ingredientes[ing.id] = {
    fdcId: f.fdcId,
    descripcion: f.description,
    tipoDato: f.dataType,
    publicado: f.publishedDate ?? null,
    consultado: hoy,
    kcal: energia.valor,
    energiaNutriente: energia.id,
    proteina: g(1003),
    carbohidratos: g(1005),
    grasa: g(1004),
    fibra: g(1079),
  };
  console.log(`  ✓ ${ing.id} → ${f.fdcId} · ${f.description} (${f.dataType})`);
  guardar();
}

// Porciones de lo que aún no las tiene (incluye lo consultado antes de que el script las guardara).
if (!detenido) {
  for (const ing of CATALOGO) {
    if (solo && !solo.includes(ing.id)) continue;
    const reg = ingredientes[ing.id];
    if (!reg?.fdcId || porcionesUsda[ing.id]?.fdcId === reg.fdcId) continue;
    const st = await traerPorciones(ing.id, reg.fdcId);
    if (st) { detenido = `${st} en porciones de «${ing.id}»`; break; }
  }
}
guardar();

const faltan = CATALOGO.filter(i => i.usda && !(ingredientes[i.id]?.fdcId && coincide(ingredientes[i.id].descripcion, i.usda))).map(i => i.id);
console.log(`\n${consultas} consultas con ${DEMO ? 'DEMO_KEY' : 'FDC_API_KEY'}.`);
if (detenido) console.log(`Detenido: ${detenido}. Faltan: ${faltan.join(', ')}. ${detenido.startsWith('403') ? 'Corrige la llave y vuelve a correrlo.' : 'Vuelve a correrlo más tarde o agrega FDC_API_KEY en .env.'}`);
else if (faltan.length) console.log(`Faltan: ${faltan.join(', ')}`);
