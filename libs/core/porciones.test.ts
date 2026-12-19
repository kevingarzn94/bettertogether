// Metas inventadas: nunca usar valores reales de ningún integrante.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FACTOR_MAX, FACTOR_MIN, REPARTO_BASE, fraccion, gramosVisibles, medidaCasera, porcion } from './porciones.ts';
import { RECETAS } from './recetario.ts';
import { ingrediente, type Receta } from './recetas.ts';

const METAS = [
  null,
  { kcal: 1200, proteinaG: 90 },
  { kcal: 1800, proteinaG: 110 },
  { kcal: 2600, proteinaG: 170 },
  { kcal: 4500, proteinaG: 250 },
  { kcal: 0, proteinaG: 0 },
  { kcal: Number.NaN, proteinaG: 100 },
];

test('reparto base 25/40/35', () => {
  assert.equal(REPARTO_BASE.desayuno + REPARTO_BASE.almuerzo + REPARTO_BASE.cena, 1);
});

test('sin NaN y factores entre 0,6 y 1,8 en todas las recetas y metas', () => {
  for (const r of RECETAS) for (const m of METAS) {
    const p = porcion(r, m);
    for (const f of Object.values(p.factores)) assert.ok(f >= FACTOR_MIN && f <= FACTOR_MAX, `${r.id}: factor ${f}`);
    for (const i of p.ingredientes) {
      assert.ok(Number.isFinite(i.gramos) && i.gramos > 0, `${r.id}/${i.id}: ${i.gramos}`);
      assert.ok(!i.medida.includes('NaN'), i.medida);
      if (i.gramosCocidos !== null) assert.ok(Number.isFinite(i.gramosCocidos));
    }
    for (const v of [p.totales.kcal, p.totales.proteina, p.totales.carbohidratos, p.totales.grasa, p.totales.fibra]) assert.ok(Number.isFinite(v));
  }
});

test('las verduras nunca bajan de la porción base', () => {
  for (const r of RECETAS) {
    const p = porcion(r, { kcal: 1200, proteinaG: 60 });
    r.ingredientes.forEach((c, i) => {
      if (ingrediente(c.id).rol === 'verdura') assert.ok(p.ingredientes[i].gramos >= c.gramos, `${r.id}/${c.id}`);
    });
  }
});

// Receta de prueba con ingredientes de cifras verificadas (si el JSON aún no las tiene, se omite).
const prueba: Receta = {
  id: 'prueba', nombre: 'Prueba', cocina: 'colombiana', comida: 'almuerzo', minutos: 10, pasos: ['—'], etiquetas: [],
  ingredientes: [{ id: 'huevo', gramos: 200 }, { id: 'arroz', gramos: 60 }],
};
const verificada = prueba.ingredientes.every(c => !ingrediente(c.id).porVerificar);

test('proteína primero: más proteína objetivo sube la proteína, no el carbohidrato', { skip: !verificada && 'faltan cifras USDA' }, () => {
  const normal = porcion(prueba, { kcal: 2000, proteinaG: 60 });
  const alta = porcion(prueba, { kcal: 2000, proteinaG: 90 });
  assert.ok(alta.factores.proteina > normal.factores.proteina);
  assert.ok(alta.factores.carbohidrato <= normal.factores.carbohidrato);
});

test('el carbohidrato completa la energía que falta', { skip: !verificada && 'faltan cifras USDA' }, () => {
  const baja = porcion(prueba, { kcal: 1500, proteinaG: 70 });
  const alta = porcion(prueba, { kcal: 2600, proteinaG: 70 });
  assert.equal(baja.factores.proteina, alta.factores.proteina);
  assert.ok(alta.factores.carbohidrato > baja.factores.carbohidrato);
});

test('sin metas, la porción es la base', () => {
  const p = porcion(prueba, null);
  assert.deepEqual(p.ingredientes.map(i => i.gramos), [200, 60]);
});

test('medidas caseras', () => {
  assert.equal(fraccion(0.5), '½');
  assert.equal(fraccion(1.75), '1 ¾');
  assert.equal(fraccion(2), '2');
  assert.equal(fraccion(0.99), '1');
  const taza = { singular: 'taza', plural: 'tazas', gramos: 100 };
  const unidad = { singular: 'unidad', plural: 'unidades', gramos: 50 };
  assert.equal(medidaCasera(75, taza), '¾ taza');
  assert.equal(medidaCasera(150, taza), '1 ½ tazas');
  assert.equal(medidaCasera(5, taza), '¼ taza');
  assert.equal(medidaCasera(130, unidad), '2 ½ unidades');
  assert.equal(medidaCasera(60, unidad), '1 unidad');
  assert.equal(gramosVisibles(4.5), 5);
  assert.equal(gramosVisibles(123), 125);
  assert.equal(gramosVisibles(Number.NaN), 0);
});

// Perfiles inventados de todo el rango, incluido uno con meta muy alta.
const PERFILES = [
  { kcal: 1200, proteinaG: 70 }, { kcal: 1800, proteinaG: 120 }, { kcal: 2400, proteinaG: 160 },
  { kcal: 3200, proteinaG: 200 }, { kcal: 4500, proteinaG: 260 },
];

test('ningún perfil pasa de 3 huevos en una comida', () => {
  for (const r of RECETAS) for (const m of PERFILES) {
    for (const i of porcion(r, m).ingredientes) if (i.id === 'huevo') assert.ok(i.gramos <= 150 + 1e-9, `${r.id}: ${i.gramos} g de huevo`);
  }
});

const conAtun: Receta = {
  id: 'prueba-atun', nombre: 'Prueba', cocina: 'colombiana', comida: 'almuerzo', minutos: 10, pasos: ['—'], etiquetas: [],
  ingredientes: [{ id: 'huevo', gramos: 100 }, { id: 'atun', gramos: 60 }, { id: 'arroz', gramos: 60 }],
};
const atunVerificado = conAtun.ingredientes.every(c => !ingrediente(c.id).porVerificar);

test('con el huevo en su tope, la proteína que falta la cubre otra fuente de la receta', { skip: !atunVerificado && 'faltan cifras USDA' }, () => {
  const p = porcion(conAtun, { kcal: 3000, proteinaG: 220 });
  const huevo = p.ingredientes.find(i => i.id === 'huevo')!;
  const atun = p.ingredientes.find(i => i.id === 'atun')!;
  assert.equal(huevo.gramos, 150);
  assert.ok(atun.gramos > 60 * p.factores.proteina - 1e-9);
  assert.ok(atun.gramos <= 60 * FACTOR_MAX + 1e-9);
});

test('si la receta no alcanza, se sugiere un acompañamiento proteico (y se respeta lo que no se come)', () => {
  assert.ok(!ingrediente('yogur-griego').porVerificar && !ingrediente('huevo').porVerificar, 'faltan cifras USDA del yogur o del huevo');
  const soloHuevo: Receta = { ...conAtun, id: 'solo-huevo', ingredientes: [{ id: 'huevo', gramos: 100 }, { id: 'arroz', gramos: 60 }] };
  const p = porcion(soloHuevo, { kcal: 3000, proteinaG: 220 });
  const extra = p.ingredientes.find(i => i.sugerido);
  assert.equal(extra?.id, 'yogur-griego');
  assert.ok(extra!.gramos > 0 && extra!.gramos <= 200);
  const sinYogur = porcion(soloHuevo, { kcal: 3000, proteinaG: 220 }, undefined, ['yogur-griego']);
  assert.ok(!sinYogur.ingredientes.some(i => i.id === 'yogur-griego'));
});

test('con proteína suficiente no se sugiere nada', () => {
  for (const r of RECETAS) assert.ok(!porcion(r, null).ingredientes.some(i => i.sugerido), r.id);
});
