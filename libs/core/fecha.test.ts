import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diasDelMes, fechaDePartes, limpiarParte, parteCompleta, partesDeFecha } from './fecha.ts';

test('días del mes con bisiestos', () => {
  assert.deepEqual([diasDelMes(2024, 2), diasDelMes(2025, 2), diasDelMes(1900, 2), diasDelMes(2000, 2), diasDelMes(2026, 4), diasDelMes(2026, 12)], [29, 28, 28, 29, 30, 31]);
});

test('autoavance DD/MM/AAAA', () => {
  assert.equal(limpiarParte('dia', '1a2b3'), '12');
  assert.equal(limpiarParte('anio', '199012'), '1990');
  assert.deepEqual(['0', '3', '4', '12'].map(v => parteCompleta('dia', v)), [false, false, true, true]);
  assert.deepEqual(['1', '2', '09'].map(v => parteCompleta('mes', v)), [false, true, true]);
  assert.deepEqual(['199', '1990'].map(v => parteCompleta('anio', v)), [false, true]);
});

test('fecha válida, sin futuro y de vuelta a partes', () => {
  assert.equal(fechaDePartes('5', '3', '1990', '2026-12-18'), '1990-03-05');
  assert.equal(fechaDePartes('29', '02', '2023', '2026-12-18'), null);
  assert.equal(fechaDePartes('29', '02', '2024', '2026-12-18'), '2024-02-29');
  assert.equal(fechaDePartes('19', '12', '2026', '2026-12-18'), null, 'futuro');
  assert.equal(fechaDePartes('1', '1', '90', '2026-12-18'), null);
  assert.deepEqual(partesDeFecha('1990-03-05'), { dia: '05', mes: '03', anio: '1990' });
  assert.deepEqual(partesDeFecha(''), { dia: '', mes: '', anio: '' });
});
