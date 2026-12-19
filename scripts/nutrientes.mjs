// npm run nutrientes → consulta USDA FoodData Central y guarda libs/core/datos/nutrientes.json.
// Solo tipos de dato Foundation y SR Legacy. Llave: FDC_API_KEY en .env (nunca en Git); sin llave usa DEMO_KEY con pausas.
// Reanudable: conserva lo ya consultado. `--todo` vuelve a consultar todo; `--solo id1,id2` solo esos.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { CATALOGO, coincide } from '../libs/core/datos/catalogo.ts';

const SALIDA = new URL('../libs/core/datos/nutrientes.json', import.meta.url);
const API = 'https://api.nal.usda.gov/fdc/v1/foods/search';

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

function guardar() {
  const orden = Object.fromEntries(CATALOGO.map(i => [i.id, ingredientes[i.id]]).filter(([, v]) => v));
  writeFileSync(SALIDA, JSON.stringify({
    fuente: 'USDA FoodData Central (Foundation, SR Legacy)',
    api: API,
    nota: 'Valores por 100 g de la parte comestible. Generado por scripts/nutrientes.mjs; no editar a mano.',
    ingredientes: orden,
  }, null, 2) + '\n');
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
guardar();

const faltan = CATALOGO.filter(i => i.usda && !(ingredientes[i.id]?.fdcId && coincide(ingredientes[i.id].descripcion, i.usda))).map(i => i.id);
console.log(`\n${consultas} consultas con ${DEMO ? 'DEMO_KEY' : 'FDC_API_KEY'}.`);
if (detenido) console.log(`Detenido: ${detenido}. Faltan: ${faltan.join(', ')}. ${detenido.startsWith('403') ? 'Corrige la llave y vuelve a correrlo.' : 'Vuelve a correrlo más tarde o agrega FDC_API_KEY en .env.'}`);
else if (faltan.length) console.log(`Faltan: ${faltan.join(', ')}`);
