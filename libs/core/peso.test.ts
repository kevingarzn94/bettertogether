// Pesos inventados: nunca usar valores reales de ningún integrante.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cambioTendencia, promedioMovil, quitarPeso, registrarPeso } from './peso.ts';

test('registrar: un registro por día (se reemplaza), en orden y redondeado a 0,1', () => {
  let l = registrarPeso([], '2026-12-10', 70.04);
  l = registrarPeso(l, '2026-12-08', 71);
  l = registrarPeso(l, '2026-12-10', 69.96);
  assert.deepEqual(l, [{ fecha: '2026-12-08', pesoKg: 71 }, { fecha: '2026-12-10', pesoKg: 70 }]);
  assert.deepEqual(registrarPeso(l, '2026-12-11', 5), l, 'fuera de rango no se guarda');
  assert.deepEqual(quitarPeso(l, '2026-12-08'), [{ fecha: '2026-12-10', pesoKg: 70 }]);
});

test('promedio móvil de 7 días por calendario', () => {
  const l = [
    { fecha: '2026-12-01', pesoKg: 70 },
    { fecha: '2026-12-02', pesoKg: 72 },
    { fecha: '2026-12-07', pesoKg: 68 },
    { fecha: '2026-12-08', pesoKg: 70 }, // ventana 02–08: 72, 68, 70
    { fecha: '2026-12-20', pesoKg: 66 }, // sola en su ventana
  ];
  assert.deepEqual(promedioMovil(l).map(p => [p.promedio, p.registros]), [[70, 1], [71, 2], [70, 3], [70, 3], [66, 1]]);
});

test('días sin registro no se inventan y el orden de entrada no importa', () => {
  const desordenado = [{ fecha: '2026-12-03', pesoKg: 60 }, { fecha: '2026-12-01', pesoKg: 62 }];
  assert.deepEqual(promedioMovil(desordenado).map(p => p.promedio), [62, 61]);
  assert.deepEqual(promedioMovil([]), []);
});

test('la ventana cruza meses y años', () => {
  const l = [{ fecha: '2026-12-29', pesoKg: 80 }, { fecha: '2027-01-04', pesoKg: 78 }, { fecha: '2027-01-05', pesoKg: 77 }];
  assert.deepEqual(promedioMovil(l).map(p => p.registros), [1, 2, 2]);
});

test('cambio de tendencia', () => {
  assert.equal(cambioTendencia([{ fecha: '2026-12-01', pesoKg: 70 }]), null);
  assert.equal(cambioTendencia([{ fecha: '2026-12-01', pesoKg: 70 }, { fecha: '2026-12-20', pesoKg: 68.5 }]), -1.5);
});

test('«En 4 semanas»: tendencia de hoy contra la de hace 28 días (o antes); sin historia, null', async () => {
  const { cambioEnDias } = await import('./peso.ts');
  const l = [{ fecha: '2026-11-01', pesoKg: 80 }, { fecha: '2026-11-15', pesoKg: 79 }, { fecha: '2026-12-18', pesoKg: 77.5 }];
  assert.equal(cambioEnDias(l), -1.5, 'contra el 15/11 (el más cercano antes de 28 días)');
  assert.equal(cambioEnDias([{ fecha: '2026-12-10', pesoKg: 70 }, { fecha: '2026-12-18', pesoKg: 69 }]), null);
});
