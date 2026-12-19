import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diasConAlgo, semana, textoDia } from './semana.ts';

test('semana de lunes a domingo; día con algo bueno desde 1 hábito; los días que vienen no cuentan', () => {
  // 18/12/2026 es viernes.
  const s = semana('2026-12-18', { '2026-12-14': ['agua'], '2026-12-16': ['agua', 'casa', 'agua'], '2026-12-18': [], '2026-12-20': ['agua'] });
  assert.deepEqual(s.map(d => d.fecha), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
  assert.deepEqual(s.map(d => d.estado), ['algo', 'nada', 'algo', 'nada', 'nada', 'futuro', 'futuro']);
  assert.deepEqual(s.map(d => d.hechos), [1, 0, 2, 0, 0, 0, 1]);
  assert.equal(s.find(d => d.hoy)?.corto, 'Vie');
  assert.equal(diasConAlgo(s), 2);
  assert.equal(textoDia(s[2]), 'día con algo bueno, 2 de 5');
  assert.equal(textoDia(s[1]), 'sin registro');
});

test('un domingo y un cambio de año', () => {
  const s = semana('2027-01-03', undefined);
  assert.equal(s[0].fecha, '2026-12-28');
  assert.ok(s[6].hoy);
});
