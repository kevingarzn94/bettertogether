import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cambiarPlato, generarMenu, platos } from './menu.ts';
import { COCINAS, COMIDAS, contiene } from './recetas.ts';
import { RECETAS } from './recetario.ts';

const todas = COCINAS.map(c => c.id);
const cocinaDe = (id: string | null) => RECETAS.find(r => r.id === id)?.cocina;

test('misma semilla, mismo menú', () => {
  const a = generarMenu({ semilla: 42, cocinas: todas, evitar: [] });
  const b = generarMenu({ semilla: 42, cocinas: todas, evitar: [] });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.dias, generarMenu({ semilla: 43, cocinas: todas, evitar: [] }).dias);
});

test('sin repetir plato en días seguidos ni cocina en el mismo día', () => {
  for (let s = 1; s <= 50; s++) {
    const m = generarMenu({ semilla: s, cocinas: todas, evitar: [] });
    m.dias.forEach((dia, d) => {
      const cocinas = COMIDAS.map(c => cocinaDe(dia[c.id]));
      assert.equal(new Set(cocinas).size, 3, `semilla ${s}, día ${d}`);
      if (d > 0) for (const c of COMIDAS) assert.notEqual(dia[c.id], m.dias[d - 1][c.id]);
    });
  }
});

test('filtro de cocinas y lo que no se come', () => {
  const m = generarMenu({ semilla: 7, cocinas: ['italiana', 'griega', 'india', 'peruana'], evitar: ['pechuga'] });
  for (const { receta } of platos(m)) {
    assert.ok(receta);
    assert.ok(['italiana', 'griega', 'india', 'peruana'].includes(receta.cocina));
    assert.ok(!contiene(receta, ['pechuga']), receta.id);
  }
});

test('cambiar un plato deja intactos los otros 20', () => {
  const m = generarMenu({ semilla: 99, cocinas: todas, evitar: [] });
  const c = cambiarPlato(m, 3, 'almuerzo');
  assert.notEqual(c.dias[3].almuerzo, m.dias[3].almuerzo);
  let iguales = 0;
  m.dias.forEach((dia, d) => COMIDAS.forEach(({ id }) => { if (!(d === 3 && id === 'almuerzo') && dia[id] === c.dias[d][id]) iguales++; }));
  assert.equal(iguales, 20);
  assert.equal(c.cambios, 1);
  assert.notEqual(cocinaDe(c.dias[3].almuerzo), cocinaDe(c.dias[3].desayuno));
  assert.notEqual(c.dias[3].almuerzo, c.dias[2].almuerzo);
  assert.notEqual(c.dias[3].almuerzo, c.dias[4].almuerzo);
});

test('cambiar un plato respeta lo que no se come', () => {
  const m = generarMenu({ semilla: 5, cocinas: todas, evitar: [] });
  const c = cambiarPlato(m, 0, 'cena', RECETAS, ['huevo', 'pechuga']);
  const r = RECETAS.find(x => x.id === c.dias[0].cena)!;
  assert.ok(!contiene(r, ['huevo', 'pechuga']));
});
