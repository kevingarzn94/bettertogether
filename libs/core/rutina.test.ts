// Datos inventados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Objetivo } from './energia.ts';
import { EJERCICIOS, ejercicio, HABILIDADES, LUGARES, ZONAS, type Lugar, type Patron } from './ejercicios.ts';
import {
  alternativas, armarSesion, bloqueDe, conSesion, consejo, divisionDe, FOCOS, focoSiguiente, limpiarEntreno, MINUTOS, minutosDe, novedades, permitido, pideVistoBueno,
  resumenSemana, semanaDeEntreno, type Entreno, type Experiencia, type PlanEntreno, type Sesion,
} from './rutina.ts';

const plan = (c: Partial<PlanEntreno> = {}): PlanEntreno => ({
  dias: [0, 2, 4], experiencia: 1, logros: [], cuidar: [], excluidos: [], lugar: 'gimnasio', minutos: 45, vistoBueno: false, habilidad: null, inicio: '2026-11-02', ...c });
const ent = (c: Partial<PlanEntreno> = {}, sesiones: Sesion[] = []): Entreno => ({ plan: plan(c), sesiones });
const armar = (e: Entreno, mas: Partial<Parameters<typeof armarSesion>[0]> = {}) => armarSesion({ entreno: e, objetivo: 'mantener', fecha: '2026-11-02', lugar: e.plan!.lugar, minutos: e.plan!.minutos, ...mas });
const hecha = (s: Sesion, fecha = s.fecha): Sesion => ({ ...s, fecha, estado: 'hecha', cardio: { ...s.cardio, hecho: true }, fuerza: s.fuerza.map(f => ({ ...f, hechas: Array.from({ length: f.series }, () => ({ reps: f.rango[1], kg: 10 })) })) });

test('catálogo: ids únicos, tres pasos, tres errores y un movimiento 3D para cada uno', () => {
  assert.equal(new Set(EJERCICIOS.map(e => e.id)).size, EJERCICIOS.length);
  const src = readFileSync(new URL('../../apps/web/src/lab3d/movimientos.ts', import.meta.url), 'utf8');
  for (const e of EJERCICIOS) {
    assert.ok(e.pasos.length === 3 && e.errores.length === 3 && e.principales.length && e.lugares.length, e.id);
    assert.match(src, new RegExp(`^  '?${e.id}'?: \\{`, 'm'), `falta el movimiento de ${e.id}`);
  }
  for (const h of HABILIDADES) for (const et of h.etapas) assert.ok(ejercicio(et.ejercicio), et.ejercicio);
});

test('toda combinación da una sesión segura: cabe en el tiempo, trae cardio y respeta lugar, zonas y logros', () => {
  for (const { id: lugar } of LUGARES) for (const minutos of MINUTOS) for (const exp of [1, 2, 3] as Experiencia[]) for (const n of [1, 2, 3, 4, 5, 6, 7])
    for (const cuidar of [[], ...ZONAS.map(z => [z.id]), ZONAS.map(z => z.id)]) for (const objetivo of ['mantener', 'fuerza', 'resistencia'] as Objetivo[]) for (const foco of new Set(divisionDe(n))) {
      const e = ent({ experiencia: exp, cuidar, lugar, minutos, dias: Array.from({ length: n }, (_, i) => i) });
      const s = armar(e, { foco, objetivo });
      const t = `${objetivo} ${lugar} ${minutos} ${exp} ${foco} ${cuidar}`;
      for (const x of [...s.fuerza.map(f => f.id), ...s.calentar, ...s.estirar]) assert.ok(permitido(ejercicio(x)!, e.plan!, lugar), `${t}: ${x}`);
      assert.equal(new Set(s.fuerza.map(f => f.id)).size, s.fuerza.length, t);
      assert.ok(s.cardio.minutos >= 5 && !ejercicio(s.cardio.id)!.carga.some(z => cuidar.includes(z)), t);
      const total = s.calentar.length + s.estirar.length * 0.75 + s.cardio.minutos + s.fuerza.reduce((a, f) => a + minutosDe(f), 0);
      assert.ok(total <= minutos + 3, `${t}: ${total} min`);
      assert.ok(s.fuerza.length >= 1, `${t}: sin fuerza`);
    }
});

test('con 2 o más días, cada grupo grande se trabaja al menos 2 veces por semana en 45 minutos', () => {
  const grupos: Patron[][] = [['rodilla', 'cadera'], ['empuje-h', 'empuje-v'], ['halar-h', 'halar-v']];
  for (const lugar of ['gimnasio', 'calle', 'casa'] as Lugar[]) for (const n of [2, 3, 4, 5, 6, 7]) for (const g of grupos) {
    const e = ent({ lugar, dias: Array.from({ length: n }, (_, i) => i) });
    const veces = divisionDe(n).filter(foco => armar(e, { foco }).fuerza.some(f => g.includes(ejercicio(f.id)!.patron))).length;
    assert.ok(veces >= 2, `${lugar}, ${n} días, ${g}: ${veces}`);
  }
});

test('los logros suben la variante; sin ellos arranca por la fácil', () => {
  const ids = (e: Entreno) => armar(e, { foco: 'completo-a' }).fuerza.map(f => f.id);
  assert.ok(ids(ent({ lugar: 'casa' })).includes('flexion-inclinada'));
  assert.ok(ids(ent({ lugar: 'casa', logros: ['flexiones', 'sentadillas'] })).includes('flexion'));
  assert.ok(!ids(ent({ experiencia: 3 })).includes('sentadilla-barra'), 'la barra solo si dice conocer la técnica');
  assert.ok(ids(ent({ experiencia: 3, logros: ['barra'] })).includes('sentadilla-barra'));
});

test('cada 4 semanas cambian accesorios, nunca los dos principales', () => {
  assert.deepEqual(bloqueDe('2026-11-02', '2026-11-29'), { bloque: 0, semana: 4 });
  assert.deepEqual(bloqueDe('2026-11-02', '2026-11-30'), { bloque: 1, semana: 1 });
  const e = ent({ logros: ['sentadillas'] });
  let cambios = 0;
  for (const foco of divisionDe(3)) {
    const a = armar(e, { foco }), b = armar(e, { foco, fecha: '2026-11-30' });
    assert.deepEqual(a.fuerza.slice(0, 2).map(f => [f.id, f.rango]), b.fuerza.slice(0, 2).map(f => [f.id, f.rango]), FOCOS[foco].nombre);
    cambios += b.fuerza.filter(f => !a.fuerza.some(x => x.id === f.id)).length;
  }
  assert.ok(cambios >= 1 && cambios <= 9, `${cambios} cambios`);
  assert.deepEqual(novedades(e, 'mantener', '2026-11-10'), []);
  assert.ok(novedades(e, 'mantener', '2026-11-30').length >= 1);
});

test('la división rota con lo hecho: faltar un día no salta un foco y detenerse no cuenta', () => {
  let e = ent();
  assert.equal(focoSiguiente(e), 'pierna-abdomen');
  e = conSesion(e, hecha(armar(e)));
  assert.equal(focoSiguiente(e), 'pecho-biceps');
  e = conSesion(e, { ...armar(e, { fecha: '2026-11-04' }), estado: 'detenida', senal: 'hormigueo' });
  assert.equal(focoSiguiente(e), 'pecho-biceps');
  const sem = semanaDeEntreno(e, '2026-11-05');
  assert.deepEqual(sem.map(d => d.foco), ['pierna-abdomen', null, 'pecho-biceps', null, 'pecho-biceps', null, null]);
  // 7 días: los dos días suaves no enredan la rotación.
  let s = ent({ dias: [0, 1, 2, 3, 4, 5, 6] });
  const orden: string[] = [];
  for (let i = 0; i < 8; i++) { const x = armar(s, { fecha: `2026-11-${String(2 + i).padStart(2, '0')}` }); orden.push(x.foco); s = conSesion(s, hecha(x)); }
  assert.deepEqual(orden, [...divisionDe(7), 'pierna-abdomen']);
});

test('alternativas, habilidad y progresión', () => {
  const e = ent({ habilidad: { id: 'dominada', etapa: 0 } });
  assert.equal(armar(e, { foco: 'espalda-triceps' }).fuerza[0].id, 'colgarse');
  assert.notEqual(armar(ent({ habilidad: { id: 'dominada', etapa: 0 }, cuidar: ['hombros'] }), { foco: 'espalda-triceps' }).fuerza[0].id, 'colgarse');
  assert.ok(alternativas('remo-polea', e.plan!, 'gimnasio', ['remo-mancuernas']).every(a => a.patron === 'halar-h' && a.id !== 'remo-mancuernas'));
  const s = armar(e, { foco: 'pierna-abdomen' }), x = s.fuerza[0];
  assert.equal(consejo(e, x, '2026-11-02'), 'primera');
  assert.equal(consejo(conSesion(e, hecha(s)), x, '2026-11-09'), 'subir');
  const corta = hecha(s); corta.fuerza[0].hechas[0].reps = 8;
  assert.equal(consejo(conSesion(e, corta), x, '2026-11-09'), 'sumar');
});

test('visto bueno: condición de salud, menores y mayores de 65', () => {
  assert.equal(pideVistoBueno({ condicionEspecial: false, edad: 30 }), false);
  assert.equal(pideVistoBueno({ condicionEspecial: true, edad: 30 }), true);
  assert.equal(pideVistoBueno({ condicionEspecial: false, edad: 16 }), true);
  assert.equal(pideVistoBueno({ condicionEspecial: false, edad: 70 }), true);
});

test('lo guardado se limpia sin perder lo válido', () => {
  const e = conSesion(ent({ cuidar: ['rodillas'] }), hecha(armar(ent())));
  assert.deepEqual(limpiarEntreno(JSON.parse(JSON.stringify(e))), e);
  assert.deepEqual(limpiarEntreno({ plan: { dias: [9] }, sesiones: [{ fecha: 'x' }, null] }), { plan: null, sesiones: [] });
  assert.deepEqual(limpiarEntreno(null), { plan: null, sesiones: [] });
  assert.deepEqual(resumenSemana(e, '2026-11-05'), { sesiones: 1, diasFuerza: 1, cardio: e.sesiones[0].cardio.minutos });
});
