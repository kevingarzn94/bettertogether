// Datos inventados: nunca usar perfiles reales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conSubidos, estadoVacio, migrar, sinSubidos } from './estado.ts';

const perfil = (id: string, nombre: string) => ({
  id, nombre, apellido: 'Prueba', nacimiento: '1990-01-01', sexo: 'female', estaturaCm: 165, pesoKg: 60, pesoFecha: '2026-12-01',
  pesoObjetivoKg: null, actividad: 'light', objetivo: 'mantener', condicionEspecial: false, ocultarNumeros: false,
  color: '#ff9aa8', creado: '2026-12-01T00:00:00.000Z', actualizado: '2026-12-01T00:00:00.000Z',
});
const v1 = {
  version: 1,
  perfiles: [perfil('p1', 'Lucía'), perfil('p2', 'Tomás')],
  activo: 'p2',
  habitos: { p1: { '2026-12-10': ['agua', 'casa'], '2026-12-11': ['descanso'] }, p2: { '2026-12-11': ['movimiento'] } },
};

test('v1 → v2 conserva perfiles, perfil activo y hábitos', () => {
  const e = migrar(structuredClone(v1));
  assert.equal(e.version, 5);
  assert.deepEqual(e.perfiles.map(p => ({ ...p, noComo: undefined })), v1.perfiles.map(p => ({ ...p, noComo: undefined })));
  assert.equal(e.activo, 'p2');
  assert.deepEqual(e.habitos, v1.habitos);
});

test('v1 → v2 agrega los campos nuevos vacíos', () => {
  const e = migrar(structuredClone(v1));
  assert.ok(e.perfiles.every(p => Array.isArray(p.noComo) && p.noComo.length === 0));
  assert.equal(e.menu, null);
  assert.deepEqual(e.mercado, { ciclo: 'semanal', comprados: [] });
});

test('migrar dos veces da lo mismo', () => {
  const una = migrar(structuredClone(v1));
  assert.deepEqual(migrar(structuredClone(una)), una);
});

test('v2 conserva «Lo que no como», ciclo y comprados; limpia lo inválido', () => {
  const v2 = { ...migrar(structuredClone(v1)), mercado: { ciclo: 'mensual', comprados: ['huevo', 7] } };
  v2.perfiles[0].noComo = ['pechuga'];
  const e = migrar(v2);
  assert.deepEqual(e.perfiles[0].noComo, ['pechuga']);
  assert.deepEqual(e.mercado, { ciclo: 'mensual', comprados: ['huevo'] });
  assert.equal(migrar({ ...v2, mercado: { ciclo: 'anual' } }).mercado.ciclo, 'semanal');
});

test('perfil activo que ya no existe → el primero', () => {
  assert.equal(migrar({ ...structuredClone(v1), activo: 'borrado' }).activo, 'p1');
});

test('datos desconocidos o dañados → estado vacío', () => {
  for (const x of [null, 'texto', 42, [], {}, { version: 6, perfiles: [perfil('x', 'X')] }]) assert.deepEqual(migrar(x), estadoVacio());
});

test('v2 → v3: el historial de peso arranca con el peso que ya tenía cada perfil', () => {
  const v2 = { ...migrar(structuredClone(v1)), version: 2 } as Record<string, unknown>;
  delete v2.pesos;
  const e = migrar(v2);
  assert.equal(e.version, 5);
  assert.deepEqual(e.pesos, { p1: [{ fecha: '2026-12-01', pesoKg: 60 }], p2: [{ fecha: '2026-12-01', pesoKg: 60 }] });
});

test('v3 conserva el historial y lo limpia (un registro por día, en orden, sin valores imposibles)', () => {
  const v3 = {
    ...migrar(structuredClone(v1)),
    pesos: { p1: [{ fecha: '2026-12-09', pesoKg: 61 }, { fecha: '2026-12-08', pesoKg: 62 }, { fecha: '2026-12-09', pesoKg: 60.5 }, { fecha: 'ayer', pesoKg: 60 }, { fecha: '2026-12-10', pesoKg: 9000 }], fantasma: [{ fecha: '2026-12-01', pesoKg: 70 }] },
  };
  const e = migrar(v3);
  assert.deepEqual(e.pesos.p1, [{ fecha: '2026-12-08', pesoKg: 62 }, { fecha: '2026-12-09', pesoKg: 60.5 }]);
  assert.ok(!('fantasma' in e.pesos), 'solo perfiles que existen');
  assert.deepEqual(migrar(structuredClone(e)), e);
});

test('«Lo comí» sobrevive a la migración solo si es válido y de un perfil que existe', () => {
  const reg = { receta: 'arepa-huevo', kcal: 500, proteina: 30, carbohidratos: 40, grasa: 20, fibra: 5, incompleto: false };
  const e = migrar({
    version: 3, perfiles: [{ id: 'p1', nombre: 'Ana' }], activo: 'p1', habitos: {},
    comidas: { p1: { '2026-12-18': { desayuno: reg, onces: reg, cena: { ...reg, kcal: -1 } }, 'mal': { almuerzo: reg } }, fantasma: { '2026-12-18': { desayuno: reg } } },
  });
  assert.deepEqual(e.comidas, { p1: { '2026-12-18': { desayuno: reg } } });
  assert.deepEqual(migrar({ version: 2, perfiles: [] }).comidas, {});
});

test('v3 → v4: conserva el menú semanal y arranca sin ciclo, con despensa y faltantes vacíos; v4 guarda el ciclo', () => {
  const v3 = { version: 3, perfiles: [{ id: 'p1', nombre: 'Ana' }], activo: 'p1', habitos: {}, menu: null, mercado: { ciclo: 'semanal', comprados: [] }, pesos: {}, comidas: {} };
  const e = migrar(v3);
  assert.equal(e.version, 5);
  assert.equal(e.ciclo, null);
  assert.deepEqual(e.despensa, {});
  assert.deepEqual(e.faltantes, []);
  const ciclo = { id: 'c1', dias: 7, inicio: '2026-12-21', estado: 'en_curso', menu: [{ desayuno: 'changua' }], mercado: null, comprados: { huevo: 600 }, cocinados: {} };
  const v4 = migrar({ ...v3, version: 4, ciclo, despensa: { huevo: 400, 'mal id': 3 }, faltantes: [{ id: 'f', ingrediente: 'huevo', motivo: 'falto' }] });
  assert.equal(v4.ciclo?.menu.length, 7);
  assert.equal(v4.ciclo?.menu[0].desayuno, 'changua');
  assert.deepEqual(v4.despensa, { huevo: 400 });
  assert.equal(v4.faltantes.length, 1);
});

test('v4 → v5: arranca sin entrenamiento; v5 lo guarda limpio y solo de perfiles que existen', () => {
  const v4 = { version: 4, perfiles: [{ id: 'p1', nombre: 'Ana' }, { id: 'p2', nombre: 'Leo', subido: true }], activo: 'p1', habitos: {}, pesos: {}, comidas: {} };
  assert.deepEqual(migrar(v4).entreno, {});
  const plan = { dias: [0, 2], experiencia: 1, logros: [], cuidar: ['rodillas'], excluidos: [], lugar: 'casa', minutos: 30, vistoBueno: false, habilidad: null, inicio: '2026-12-21' };
  const e = migrar({ ...v4, version: 5, entreno: { p1: { plan, sesiones: [{ mala: 1 }] }, p2: { plan, sesiones: [] }, otro: { plan, sesiones: [] } } });
  assert.deepEqual(Object.keys(e.entreno), ['p1', 'p2']);
  assert.deepEqual(e.entreno.p1, { plan, sesiones: [] });
  // El perfil ya subido a una cuenta no se ve en modo de prueba, pero no se pierde al guardar.
  const visible = sinSubidos(e);
  assert.deepEqual(Object.keys(visible.entreno), ['p1']);
  assert.deepEqual(conSubidos(visible, e).entreno, e.entreno);
});
