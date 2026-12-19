// Cifras inventadas: nunca usar valores reales de ningún integrante.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comido, metasMacro, registroDePorcion, restante } from './restante.ts';
import { RECETAS } from './recetario.ts';
import { porcion } from './porciones.ts';

const meta = metasMacro({ kcal: 2000, proteinaG: 100, grasaMinG: 50, fibraG: 28 });

test('carbohidratos: la energía que queda tras proteína y grasa mínima (de 5 en 5 g)', () => {
  // 2000 − 100×4 − 50×9 = 1150 kcal → 287,5 g → 290 g
  assert.deepEqual(meta, { kcal: 2000, proteina: 100, grasa: 50, carbohidratos: 290, fibra: 28 });
  assert.equal(metasMacro({ kcal: 900, proteinaG: 150, grasaMinG: 60, fibraG: 12 }).carbohidratos, 0, 'nunca negativo');
});

test('«Lo comí» guarda la porción de esa persona (los mismos totales que la pantalla de Comida)', () => {
  const receta = RECETAS.find(r => r.comida === 'almuerzo')!;
  const m = { kcal: 2000, proteinaG: 100 };
  const reg = registroDePorcion(receta, m);
  const t = porcion(receta, m).totales;
  assert.equal(reg.receta, receta.id);
  assert.equal(reg.kcal, Math.round(t.kcal * 10) / 10);
  assert.equal(reg.proteina, Math.round(t.proteina * 10) / 10);
  assert.equal(reg.incompleto, t.incompleto);
  assert.ok(registroDePorcion(receta, { kcal: 2600, proteinaG: 140 }).kcal > registroDePorcion(receta, { kcal: 1500, proteinaG: 70 }).kcal, 'más meta, más porción');
});

test('restante: suma lo comido, nunca da negativos y dice cuánto se pasó', () => {
  const r = (kcal: number, proteina: number, incompleto = false) => ({ receta: 'x', kcal, proteina, carbohidratos: 50, grasa: 10, fibra: 5, incompleto });
  const dia = { desayuno: r(500, 30), almuerzo: r(800, 40, true) };
  const c = comido(dia);
  assert.deepEqual([c.kcal, c.proteina, c.comidas, c.incompleto], [1300, 70, 2, true]);
  const x = restante(meta, dia);
  assert.deepEqual([x.kcal, x.encima, x.faltan.proteina, x.faltan.carbohidratos, x.faltan.grasa], [700, 0, 30, 190, 30]);
  const lleno = restante(meta, { ...dia, cena: r(900, 50) });
  assert.deepEqual([lleno.kcal, lleno.encima, lleno.faltan.proteina], [0, 200, 0]);
  assert.equal(restante(meta, undefined).kcal, 2000);
});
