import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COCINAS, COMIDAS, INGREDIENTES, totales } from './recetas.ts';
import { RECETAS } from './recetario.ts';
import datos from './datos/nutrientes.json' with { type: 'json' };

test('cada ingrediente tiene fuente USDA o está marcado por verificar (sin cifras inventadas)', () => {
  for (const ing of Object.values(INGREDIENTES)) {
    if (ing.porVerificar) {
      assert.equal(ing.por100g, null, `${ing.id} por verificar no debe tener cifras`);
      assert.equal(ing.fuente, null);
    } else {
      assert.ok(ing.fuente && ing.fuente.fdcId > 0 && ing.fuente.descripcion, `${ing.id} sin fuente`);
      assert.ok(['Foundation', 'SR Legacy'].includes(ing.fuente.tipoDato), `${ing.id}: tipo de dato ${ing.fuente.tipoDato}`);
      assert.match(ing.fuente.consultado, /^\d{4}-\d{2}-\d{2}$/);
      for (const v of Object.values(ing.por100g!)) assert.ok(Number.isFinite(v) && v >= 0, `${ing.id}: ${v}`);
    }
  }
});

test('el JSON de nutrientes solo trae ingredientes del catálogo', () => {
  for (const id of Object.keys(datos.ingredientes)) assert.ok(INGREDIENTES[id], `${id} no está en el catálogo`);
});

test('recetario: cada cocina tiene desayuno, almuerzo y cena; al menos 15 opciones por comida; máximo 20 minutos', () => {
  assert.equal(new Set(RECETAS.map(r => r.id)).size, RECETAS.length, 'ids repetidos');
  for (const c of COCINAS) {
    const comidas = new Set(RECETAS.filter(r => r.cocina === c.id).map(r => r.comida));
    for (const m of COMIDAS) assert.ok(comidas.has(m.id), `${c.id} sin ${m.id}`);
  }
  for (const m of COMIDAS) assert.ok(RECETAS.filter(r => r.comida === m.id).length >= 15, `${m.id}: pocas opciones`);
  for (const r of RECETAS) {
    assert.ok(r.minutos > 0 && r.minutos <= 20, `${r.id}: ${r.minutos} min`);
    assert.ok(r.pasos.length > 0);
    for (const c of r.ingredientes) {
      assert.ok(INGREDIENTES[c.id], `${r.id}: ingrediente ${c.id} desconocido`);
      assert.ok(c.gramos > 0, `${r.id}: ${c.id}`);
    }
  }
});

test('totales: suma solo lo verificado y avisa lo que falta', () => {
  const t = totales([{ id: 'arepa', gramos: 80 }]);
  assert.equal(t.kcal, 0);
  assert.equal(t.incompleto, true);
  assert.deepEqual(t.sinVerificar, ['arepa']);
});
