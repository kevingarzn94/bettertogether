import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cantidadesSemana, consolidar, listaMercado, redondearCompra } from './mercado.ts';
import { generarMenu } from './menu.ts';
import { COCINAS } from './recetas.ts';

const item = (l: ReturnType<typeof listaMercado>, id: string) => l.secciones.flatMap(s => s.items.map(i => ({ ...i, seccion: s.id }))).find(i => i.id === id)!;

test('suma ingredientes repetidos', () => {
  assert.equal(consolidar([{ id: 'huevo', gramos: 100 }, { id: 'huevo', gramos: 50 }, { id: 'arroz', gramos: 60 }]).get('huevo'), 150);
});

test('redondeo hacia arriba a unidades de compra', () => {
  assert.equal(redondearCompra(160, { tipo: 'unidad', singular: 'huevo', plural: 'huevos', gramos: 50 }).texto, '4 huevos');
  assert.equal(redondearCompra(150, { tipo: 'unidad', singular: 'huevo', plural: 'huevos', gramos: 50 }).texto, '3 huevos');
  assert.equal(redondearCompra(420, { tipo: 'paquete', tamanos: [500, 1000] }).texto, '1 × 500 g');
  assert.equal(redondearCompra(800, { tipo: 'paquete', tamanos: [500, 1000] }).texto, '1 × 1 kg');
  const grande = redondearCompra(1200, { tipo: 'paquete', tamanos: [500, 1000] });
  assert.equal(grande.texto, '1 × 1 kg + 1 × 500 g');
  assert.equal(grande.gramos, 1500);
  assert.equal(redondearCompra(2600, { tipo: 'paquete', tamanos: [500, 1000] }).texto, '3 × 1 kg');
  assert.equal(redondearCompra(260, { tipo: 'peso', paso: 250 }).texto, '500 g');
  assert.equal(redondearCompra(12, { tipo: 'despensa' }).gramos, null);
});

const semana = [{ id: 'huevo', gramos: 600 }, { id: 'arroz', gramos: 400 }, { id: 'tomate', gramos: 700 }, { id: 'banano', gramos: 300 }, { id: 'aceite', gramos: 30 }];

test('semanal: todo en su categoría, sin sección de frescos', () => {
  const l = listaMercado(semana, 'semanal');
  assert.ok(!l.secciones.some(s => s.id === 'frescos'));
  assert.equal(item(l, 'tomate').gramos, 700);
  assert.equal(item(l, 'huevo').compra, '12 huevos');
});

test('quincenal y mensual: los frescos no se multiplican, el resto sí', () => {
  for (const [ciclo, n] of [['quincenal', 2], ['mensual', 4]] as const) {
    const l = listaMercado(semana, ciclo);
    for (const id of ['tomate', 'banano']) {
      const i = item(l, id);
      assert.equal(i.seccion, 'frescos');
      assert.equal(i.porSemana, true);
      assert.equal(i.gramos, semana.find(s => s.id === id)!.gramos);
    }
    assert.equal(item(l, 'huevo').gramos, 600 * n);
    assert.equal(item(l, 'arroz').gramos, 400 * n);
    assert.equal(item(l, 'huevo').seccion, 'huevos');
  }
});

test('del menú a la lista: dos personas, sin NaN', () => {
  const menu = generarMenu({ semilla: 3, cocinas: COCINAS.map(c => c.id), evitar: [] });
  const cantidades = cantidadesSemana(menu, [{ kcal: 2000, proteinaG: 140 }, { kcal: 1600, proteinaG: 100 }]);
  const l = listaMercado(cantidades, 'quincenal');
  assert.ok(l.total > 10);
  for (const s of l.secciones) for (const i of s.items) {
    assert.ok(Number.isFinite(i.gramos) && i.gramos > 0, i.id);
    assert.ok(!i.compra.includes('NaN'), i.compra);
  }
});
