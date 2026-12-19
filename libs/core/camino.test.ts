// Pesos inventados: nunca usar valores reales de ningún integrante.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camino, rangoFechas } from './camino.ts';

test('camino para bajar: hitos cada 5 % del peso inicial y avance por la tendencia de 7 días', () => {
  const pesos = [{ fecha: '2026-11-01', pesoKg: 80 }, { fecha: '2026-12-10', pesoKg: 77 }, { fecha: '2026-12-12', pesoKg: 76 }];
  const c = camino(pesos, 68)!;
  assert.equal(c.direccion, 'bajar');
  assert.equal(c.totalPct, 15);
  assert.equal(c.actualKg, 76.5, 'promedio de los registros de la última semana');
  assert.equal(c.llevaPct, 4.4);
  assert.deepEqual(c.hitos, [{ pct: 5, kg: 76, alcanzado: false }, { pct: 10, kg: 72, alcanzado: false }]);
  assert.ok(Math.abs(c.avance - 3.5 / 12) < 1e-9);
  assert.equal(c.logrado, false);
});

test('camino para subir, sentido contrario y sin datos', () => {
  const c = camino([{ fecha: '2026-12-01', pesoKg: 50 }, { fecha: '2026-12-20', pesoKg: 49 }], 56)!;
  assert.equal(c.direccion, 'subir');
  assert.equal(c.llevaPct, 0, 'ir en sentido contrario no resta, solo no suma');
  assert.deepEqual(c.hitos.map(h => h.pct), [5, 10]);
  assert.equal(camino([], 60), null);
  assert.equal(camino([{ fecha: '2026-12-01', pesoKg: 60 }], null), null);
  assert.equal(camino([{ fecha: '2026-12-01', pesoKg: 60 }], 60), null);
  assert.equal(camino([{ fecha: '2026-12-01', pesoKg: 60 }, { fecha: '2026-12-02', pesoKg: 54 }], 55)!.logrado, false, 'un día bajo no basta: cuenta la tendencia');
  assert.equal(camino([{ fecha: '2026-12-01', pesoKg: 60 }, { fecha: '2026-12-20', pesoKg: 54 }], 55)!.logrado, true);
});

test('rango de fechas a 0,5–1 % por semana, nunca una sola fecha', () => {
  const r = rangoFechas(80, 72, '2026-12-18')!;
  assert.deepEqual([r.semanasMin, r.semanasMax], [10, 20]);
  assert.equal(r.desde, '2027-02-26');
  assert.equal(r.hasta, '2027-05-07');
  assert.equal(rangoFechas(80, 80, '2026-12-18'), null);
});
