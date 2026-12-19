// Datos inventados: nunca usar los valores reales de ningún integrante.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularMetas, edadDesde, gastoReposo, validar } from './energia.ts';

const base = { pesoKg: 90, estaturaCm: 180, edad: 40, actividad: 'light', objetivo: 'bajar' } as const;

test('Mifflin-St Jeor hombre y mujer', () => {
  assert.equal(gastoReposo({ ...base, sexo: 'male' }), 1830);
  assert.equal(gastoReposo({ sexo: 'female', pesoKg: 60, estaturaCm: 160, edad: 25 }), 1314);
});

test('bajar de peso: déficit con tope de 500 kcal y redondeo a 50', () => {
  const m = calcularMetas({ ...base, sexo: 'male' });
  assert.equal(m.total, 2516);
  assert.equal(m.kcal, 2000);
  assert.equal(m.proteinaG, 160);
  assert.equal(m.avisos.length, 0);
});

test('piso de seguridad: nunca por debajo del reposo', () => {
  const m = calcularMetas({ sexo: 'female', pesoKg: 60, estaturaCm: 160, edad: 25, actividad: 'sedentary', objetivo: 'bajar' });
  assert.equal(m.kcal, 1350);
  assert.ok(m.kcal >= m.reposo);
  assert.match(m.avisos.join(' '), /piso de seguridad/);
});

test('menores de 18: sin déficit', () => {
  const m = calcularMetas({ ...base, sexo: 'male', edad: 16 });
  assert.equal(m.sinDeficit, true);
  assert.equal(m.kcal, Math.round(m.total / 50) * 50);
});

test('condición especial: sin déficit', () => {
  const m = calcularMetas({ ...base, sexo: 'female', condicionEspecial: true });
  assert.equal(m.ajusteKcal, m.kcal - m.total);
  assert.equal(m.kcal, Math.round(m.total / 50) * 50);
});

test('IMC ≥ 30 sin peso objetivo: proteína sobre peso de IMC 27', () => {
  const m = calcularMetas({ sexo: 'male', pesoKg: 100, estaturaCm: 170, edad: 30, actividad: 'moderate', objetivo: 'fuerza' });
  assert.equal(m.pesoReferencia, 78);
  assert.equal(m.proteinaG, 140);
});

test('con peso objetivo: proteína sobre el objetivo', () => {
  const m = calcularMetas({ ...base, sexo: 'male', pesoObjetivoKg: 80 });
  assert.equal(m.proteinaG, 145);
});

test('subir de peso: superávit con tope de 300', () => {
  const m = calcularMetas({ ...base, sexo: 'male', actividad: 'very_high', objetivo: 'subir' });
  assert.equal(m.kcal, Math.round((m.total + 300) / 50) * 50);
});

test('sin dato para la ecuación: promedio y aviso', () => {
  const m = calcularMetas({ ...base, sexo: 'unspecified', objetivo: 'mantener' });
  assert.equal(m.reposo, 1747);
  assert.ok(m.avisos.length > 0);
});

test('validación y edad', () => {
  assert.equal(validar({ pesoKg: 10, estaturaCm: 180, edad: 30 }).length, 1);
  assert.throws(() => calcularMetas({ ...base, sexo: 'male', pesoKg: 999 }));
  assert.equal(edadDesde('2000-06-15', new Date('2026-06-14T12:00:00')), 25);
  assert.equal(edadDesde('2000-06-15', new Date('2026-06-15T12:00:00')), 26);
});
