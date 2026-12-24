// Pesos inventados: nunca usar valores reales de ningún integrante.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { logrosDe, porCelebrar } from './celebraciones.ts';
import { camino } from './camino.ts';

const base = { hoy: '2026-12-24', yo: 'a', comidasDeHoy: [] as number[], ciclo: null, camino: null };
const ids = (l: { id: string }[]) => l.map(x => x.id);

test('día completo: solo cuando todas las personas que se ven marcaron sus 3 comidas', () => {
  assert.deepEqual(logrosDe({ ...base, comidasDeHoy: [3, 2] }), []);
  assert.deepEqual(logrosDe(base), []);
  assert.deepEqual(ids(logrosDe({ ...base, comidasDeHoy: [3, 3] })), ['dia:2026-12-24']);
});

test('ciclo: se celebra si se cierra desde su último día, no si se corta antes', () => {
  const c = { id: 'c1', estado: 'terminado' as const, dias: 7 as const };
  assert.deepEqual(ids(logrosDe({ ...base, ciclo: { ...c, inicio: '2026-12-18' } })), ['ciclo:c1']);
  assert.deepEqual(logrosDe({ ...base, ciclo: { ...c, inicio: '2026-12-19' } }), []);
  assert.deepEqual(logrosDe({ ...base, ciclo: { ...c, estado: 'en_curso', inicio: '2026-12-18' } }), []);
});

test('hitos: solo el último de los nuevos, y la meta aparte', () => {
  const l = logrosDe({ ...base, camino: camino([{ fecha: '2026-06-01', pesoKg: 80 }, { fecha: '2026-12-20', pesoKg: 71 }], 68) });
  assert.deepEqual(l.map(x => x.pct), [5, 10]);
  assert.deepEqual(porCelebrar(l, []).map(x => x.pct), [10]);
  const m = logrosDe({ ...base, camino: camino([{ fecha: '2026-06-01', pesoKg: 80 }, { fecha: '2026-12-20', pesoKg: 68 }], 68) });
  assert.deepEqual(porCelebrar(m, ids(l)).map(x => x.pct), [null]);
});

test('una sola vez, y sin celebrar logros viejos la primera vez en un dispositivo', () => {
  const l = logrosDe({ ...base, comidasDeHoy: [3], ciclo: { id: 'c1', estado: 'terminado', dias: 7, inicio: '2026-12-01' } });
  assert.deepEqual(ids(porCelebrar(l, null)), ['dia:2026-12-24']);
  assert.deepEqual(ids(porCelebrar(l, [])), ['dia:2026-12-24', 'ciclo:c1']);
  assert.deepEqual(porCelebrar(l, ids(l)), []);
});
