import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ajustarDias, cicloCompleto, cicloDesdeMenu, cocinar, comprar, completar, conFaltante, deshacerCocinado, diasListos, elegirPlato,
  fechaDelDia, generarMercado, gramosAlComprar, indiceDeHoy, itemsDelMercado, limpiarCiclo, limpiarFaltantes, marcarTenidos,
  coincide, esVegetariana, nuevoCiclo, opciones, pedidoDePlato, primerDiaPendiente, receta, unidadesAprox, type CicloHogar, type Faltante,
} from './ciclo.ts';
import { generarMenu } from './menu.ts';
import { INGREDIENTES, contiene } from './recetas.ts';
import { RECETAS } from './recetario.ts';

const META = { kcal: 2000, proteinaG: 110 };
const lleno = (dias: 7 | 15 | 30 = 7) => completar(nuevoCiclo('c1', dias, '2026-12-21'), { evitar: [] });

test('fechas: día del ciclo y hoy dentro o fuera', () => {
  assert.equal(fechaDelDia('2026-12-28', 5), '2027-01-02');
  const c = nuevoCiclo('c', 15, '2026-12-21');
  assert.equal(indiceDeHoy(c, '2026-12-21'), 0);
  assert.equal(indiceDeHoy(c, '2027-01-04'), 14);
  assert.equal(indiceDeHoy(c, '2027-01-05'), null);
  assert.equal(indiceDeHoy(c, '2026-12-20'), null);
});

test('armar día por día: avance «X de N días listos» y primer día pendiente', () => {
  let c = nuevoCiclo('c', 15, '2026-12-21');
  assert.equal(diasListos(c), 0);
  c = elegirPlato(c, 0, 'desayuno', 'changua');
  c = elegirPlato(c, 0, 'almuerzo', 'pescado-sudado');
  assert.equal(diasListos(c), 0);
  c = elegirPlato(c, 0, 'cena', 'yakitori');
  assert.equal(diasListos(c), 1);
  assert.equal(primerDiaPendiente(c), 1);
  c = elegirPlato(c, 0, 'cena', null);
  assert.equal(diasListos(c), 0);
  assert.equal(elegirPlato(c, 15, 'cena', 'yakitori'), c, 'fuera del ciclo no cambia nada');
});

test('opciones: varias por comida, sin lo que alguien no come y sin repetir el plato del día anterior primero', () => {
  let c = nuevoCiclo('c', 7, '2026-12-21');
  const op = opciones(c, 0, 'desayuno', { evitar: [] });
  assert.ok(op.length >= 15);
  assert.ok(op.every(r => r.comida === 'desayuno'));
  c = elegirPlato(c, 0, 'desayuno', op[0].id);
  assert.notEqual(opciones(c, 1, 'desayuno', { evitar: [] })[0].id, op[0].id);
  const sinHuevo = opciones(c, 1, 'desayuno', { evitar: ['huevo'] });
  assert.ok(sinHuevo.length > 0 && sinHuevo.every(r => !contiene(r, ['huevo'])));
});

test('completar: llena los 30 días sin tocar lo ya elegido y sin repetir plato en días seguidos', () => {
  const base = elegirPlato(nuevoCiclo('c', 30, '2026-12-21'), 3, 'cena', 'dal');
  const c = completar(base, { evitar: [] });
  assert.ok(cicloCompleto(c));
  assert.equal(c.menu[3].cena, 'dal');
  for (let d = 1; d < 30; d++) for (const comida of ['desayuno', 'almuerzo', 'cena'] as const) {
    assert.notEqual(c.menu[d][comida], c.menu[d - 1][comida], `día ${d + 1} ${comida}`);
  }
});

test('ajustar días mientras se arma conserva lo elegido', () => {
  const c = lleno(15);
  const corto = ajustarDias(c, 7);
  assert.equal(corto.menu.length, 7);
  assert.deepEqual(corto.menu[6], c.menu[6]);
  assert.equal(ajustarDias(corto, 30).menu.length, 30);
});

test('mercado: suma todos los platos para todas las personas y redondea a como se compra', () => {
  const c = lleno(7);
  const m = generarMercado({ ciclo: c, metas: [META, META], evitar: [], despensa: {}, faltantes: [], ahora: 'x' });
  assert.equal(m.personas, 2);
  const items = itemsDelMercado(m);
  assert.ok(items.length > 5);
  for (const i of items) {
    assert.ok(i.gramos > 0, i.id);
    if (i.gramosCompra !== null) assert.ok(i.gramosCompra >= i.gramos - 1e-6, `${i.id} compra menos de lo que necesita`);
  }
  // Con el doble de personas se pide más.
  const una = itemsDelMercado(generarMercado({ ciclo: c, metas: [META], evitar: [], despensa: {}, faltantes: [], ahora: 'x' }));
  const total = (l: typeof items) => l.reduce((n, i) => n + i.necesita, 0);
  assert.ok(total(items) > total(una) * 1.8);
});

test('mercado: descuenta la despensa y lo que ya alcanza pasa a «ya hay»', () => {
  const c = lleno(7);
  const sin = itemsDelMercado(generarMercado({ ciclo: c, metas: [META], evitar: [], despensa: {}, faltantes: [], ahora: 'x' }));
  const uno = sin.find(i => i.categoria === 'granos')!;
  const m = generarMercado({ ciclo: c, metas: [META], evitar: [], despensa: { [uno.id]: uno.necesita + 10 }, faltantes: [], ahora: 'x' });
  assert.ok(!itemsDelMercado(m).some(i => i.id === uno.id));
  assert.ok(m.yaHay.some(i => i.id === uno.id));
  const mitad = itemsDelMercado(generarMercado({ ciclo: c, metas: [META], evitar: [], despensa: { [uno.id]: uno.necesita / 2 }, faltantes: [], ahora: 'x' }));
  assert.ok(Math.abs(mitad.find(i => i.id === uno.id)!.gramos - uno.necesita / 2) < 0.01);
});

test('mercado: suma lo que faltó en ciclos anteriores, con su nota, y lo marca como tenido en cuenta', () => {
  const c = lleno(7);
  const faltantes: Faltante[] = [
    { id: 'f1', ciclo: 'viejo', ingrediente: 'huevo', motivo: 'se_acabo', gramos: 300, nota: 'no alcanzó', creado: '', tenidoEnCuenta: null },
    { id: 'f2', ciclo: 'viejo', ingrediente: 'sal-rara', motivo: 'falto', gramos: null, nota: null, creado: '', tenidoEnCuenta: null },
    { id: 'f3', ciclo: 'viejo', ingrediente: 'leche', motivo: 'falto', gramos: null, nota: 'para el café', creado: '', tenidoEnCuenta: null },
    { id: 'f4', ciclo: 'viejo', ingrediente: 'arroz', motivo: 'falto', gramos: 500, nota: null, creado: '', tenidoEnCuenta: 'otro' },
  ];
  const base = itemsDelMercado(generarMercado({ ciclo: c, metas: [META], evitar: [], despensa: {}, faltantes: [], ahora: 'x' }));
  const m = generarMercado({ ciclo: c, metas: [META], evitar: [], despensa: {}, faltantes, ahora: 'x' });
  const items = itemsDelMercado(m);
  const huevo = items.find(i => i.id === 'huevo');
  if (huevo) {
    assert.equal(huevo.extra, 300);
    assert.deepEqual(huevo.notas, ['Se acabó: no alcanzó']);
    assert.ok(Math.abs(huevo.gramos - (base.find(i => i.id === 'huevo')?.gramos ?? 0) - 300) < 0.01);
  }
  const leche = items.find(i => i.id === 'leche')!;
  assert.ok(leche && leche.notas[0] === 'Faltó: para el café', 'un faltante sin gramos igual aparece, con lo mínimo');
  assert.ok(!items.some(i => i.id === 'sal-rara'), 'ingrediente desconocido: se ignora sin romper');
  assert.equal(items.find(i => i.id === 'arroz')?.extra ?? 0, 0, 'lo ya tenido en cuenta no se vuelve a sumar');
  assert.deepEqual(m.faltantes.sort(), ['f1', 'f2', 'f3']);
  const despues = marcarTenidos(faltantes, m.faltantes, 'c1');
  assert.deepEqual(despues.map(f => f.tenidoEnCuenta), ['c1', 'c1', 'c1', 'otro']);
});

test('mercado: frescos en ciclos largos traen cuánto se usa cada semana', () => {
  const m = generarMercado({ ciclo: lleno(15), metas: [META], evitar: [], despensa: {}, faltantes: [], ahora: 'x' });
  const fresco = itemsDelMercado(m).find(i => i.categoria === 'verduras')!;
  assert.equal(fresco.porSemana?.length, 3);
  assert.ok(Math.abs(fresco.porSemana!.reduce((a, b) => a + b, 0) - fresco.necesita) < 0.5);
  assert.equal(itemsDelMercado(generarMercado({ ciclo: lleno(7), metas: [META], evitar: [], despensa: {}, faltantes: [], ahora: 'x' }))
    .find(i => i.categoria === 'verduras')!.porSemana, null);
});

test('unidades aproximadas: con el peso por unidad de USDA y solo gramos si no hay dato', () => {
  const tomate = INGREDIENTES.tomate.unidad!;
  assert.equal(tomate.gramos, 123, 'USDA: 1 medium whole (2-3/5" dia)');
  assert.equal(unidadesAprox(500, tomate), '≈ 4 tomates');
  assert.equal(unidadesAprox(550, tomate), '4 a 5 tomates');
  assert.equal(unidadesAprox(250, tomate), '≈ 2 tomates');
  assert.equal(unidadesAprox(60, tomate), 'menos de 1 tomate');
  assert.equal(unidadesAprox(500, null), null);
  assert.equal(INGREDIENTES.ajo.unidad, null, 'USDA no trae el peso de un diente: solo gramos');
  for (const i of Object.values(INGREDIENTES)) if (i.unidad) assert.ok(i.unidad.descripcionUsda && i.unidad.gramos > 0, i.id);
});

test('comprar: entra a la despensa una sola vez y al desmarcar sale', () => {
  let c = lleno(7);
  c = { ...c, estado: 'en_curso' };
  let r = comprar(c, { arroz: 100 }, 'arroz', 1000, true);
  assert.equal(r.despensa.arroz, 1100);
  r = comprar(r.ciclo, r.despensa, 'arroz', 1000, true);
  assert.equal(r.despensa.arroz, 1100, 'marcar dos veces no suma dos veces');
  r = comprar(r.ciclo, r.despensa, 'arroz', 0, false);
  assert.equal(r.despensa.arroz, 100);
  assert.deepEqual(r.ciclo.comprados, {});
});

test('cocinar: descuenta lo que pide el plato para todos, nunca más de lo que hay; deshacer devuelve exacto', () => {
  const c: CicloHogar = { ...elegirPlato(nuevoCiclo('c', 7, '2026-12-21'), 0, 'desayuno', 'changua'), estado: 'en_curso' };
  const pedido = pedidoDePlato(receta('changua')!, [META, META]);
  assert.ok(pedido.huevo > 0 && pedido.leche > 0);
  const despensa = { huevo: 1000, leche: 100 };
  const r = cocinar(c, despensa, 0, 'desayuno', { receta: 'changua', personas: 2, fecha: '2026-12-21', pedido });
  assert.equal(r.despensa.huevo, Math.round((1000 - pedido.huevo) * 10) / 10);
  assert.equal(r.despensa.leche, 0, 'la leche no alcanzaba: queda en 0, no en negativo');
  assert.equal(r.descontado.leche, 100);
  assert.ok(!('pan-integral' in r.descontado), 'lo que no estaba en la despensa no se descuenta');
  const otra = cocinar(r.ciclo, r.despensa, 0, 'desayuno', { receta: 'changua', personas: 2, fecha: '2026-12-21', pedido });
  assert.deepEqual(otra.despensa, r.despensa, 'cocinar dos veces no descuenta dos veces');
  const atras = deshacerCocinado(r.ciclo, r.despensa, 0, 'desayuno');
  assert.deepEqual(atras.despensa, despensa);
  assert.deepEqual(atras.ciclo.cocinados, {});
  assert.deepEqual(cocinar({ ...c, estado: 'armando' }, despensa, 0, 'desayuno', { receta: 'changua', personas: 2, fecha: '2026-12-21', pedido }).descontado, {},
    'solo se cocina con el ciclo en curso');
});

test('«se acabó» deja la despensa en 0; «faltó» no la toca', () => {
  assert.deepEqual(conFaltante({ huevo: 300 }, { ingrediente: 'huevo', motivo: 'se_acabo' }), { huevo: 0 });
  assert.deepEqual(conFaltante({ huevo: 300 }, { ingrediente: 'huevo', motivo: 'falto' }), { huevo: 300 });
});

test('el menú semanal de antes se convierte en un ciclo de 7 días que empieza el día de la semana correcto', () => {
  const menu = generarMenu({ semilla: 7, cocinas: [], evitar: [] });
  const c = cicloDesdeMenu('c', menu, '2026-12-23'); // miércoles
  assert.equal(c.dias, 7);
  assert.equal(c.estado, 'armando');
  assert.equal(c.menu[0].almuerzo, menu.dias[2].almuerzo);
  assert.equal(c.menu[5].cena, menu.dias[0].cena);
});

test('datos guardados: limpia ciclos y faltantes rotos sin perder lo válido', () => {
  const c = lleno(7);
  const roto = { ...c, menu: [...c.menu.slice(0, 6), { desayuno: 'NO VALIDO', cena: 'dal' }], cocinados: { '1:desayuno': { receta: 'changua', fecha: '2026-12-21', personas: 2, descontado: { huevo: 100, 'X X': 3 } }, '9:cena': { receta: 'dal', fecha: '2026-12-21' } } };
  const l = limpiarCiclo(JSON.parse(JSON.stringify(roto)))!;
  assert.deepEqual(l.menu[6], { cena: 'dal' });
  assert.deepEqual(Object.keys(l.cocinados), ['1:desayuno']);
  assert.deepEqual(l.cocinados['1:desayuno'].descontado, { huevo: 100 });
  assert.equal(limpiarCiclo({ id: 'x', dias: 9, inicio: '2026-12-21' }), null);
  assert.deepEqual(limpiarFaltantes([{ id: 'a', ingrediente: 'huevo', motivo: 'se_acabo', nota: '  ', gramos: 0 }, { id: 'b', ingrediente: 'huevo', motivo: 'otro' }]),
    [{ id: 'a', ciclo: null, ingrediente: 'huevo', motivo: 'se_acabo', gramos: null, nota: null, creado: '', tenidoEnCuenta: null }]);
});

test('todas las recetas usan ingredientes del catálogo (para que el mercado y la despensa las entiendan)', () => {
  for (const r of RECETAS) for (const i of r.ingredientes) assert.ok(INGREDIENTES[i.id], `${r.id}: ${i.id}`);
  assert.equal(gramosAlComprar({ gramosCompra: null, gramos: 12.34 } as never), 12.3);
});

test('gustos: lo que coincide sale primero y nada se esconde', () => {
  const c = nuevoCiclo('g', 7, '2026-12-21');
  for (const f of [{ evitar: [], rapidos: true }, { evitar: [], vegetarianos: true }, { evitar: [], cocinas: ['italiana' as const], vegetarianos: true }]) {
    const lista = opciones(c, 0, 'cena', f);
    assert.equal(lista.length, opciones(c, 0, 'cena', { evitar: [] }).length);
    const primeraQueNo = lista.findIndex(r => !coincide(r, f));
    assert.ok(primeraQueNo > 0);
    assert.ok(lista.slice(primeraQueNo).every(r => !coincide(r, f)));
  }
});

test('gustos con pocos platos: el ciclo se completa sin llenarse de los mismos y respeta lo que no comen', () => {
  const f = { evitar: ['huevo'], vegetarianos: true };
  const c = completar(nuevoCiclo('g', 30, '2026-12-21'), f);
  assert.ok(cicloCompleto(c));
  const usos = new Map<string, number>();
  c.menu.forEach((d, i) => Object.entries(d).forEach(([comida, id]) => {
    usos.set(id!, (usos.get(id!) ?? 0) + 1);
    assert.notEqual(id, c.menu[i + 1]?.[comida as 'cena']);
    assert.ok(!contiene(receta(id)!, ['huevo']));
  }));
  for (const comida of ['desayuno', 'almuerzo', 'cena'] as const) {
    const posibles = opciones(c, 0, comida, f).length;
    const mayor = Math.max(...[...usos].filter(([id]) => receta(id)!.comida === comida).map(([, n]) => n));
    assert.ok(mayor <= Math.max(5, Math.ceil(30 / posibles)), `${comida}: ${mayor} veces con ${posibles} posibles`);
  }
});

test('la etiqueta «vegetariana» corresponde a los ingredientes', () => {
  const carnes = ['pechuga', 'contramuslo', 'muslo', 'res', 'cerdo', 'tilapia', 'salmon', 'atun', 'res-molida', 'camaron'];
  carnes.forEach(id => assert.ok(RECETAS.some(r => contiene(r, [id])), id));
  for (const r of RECETAS) assert.equal(esVegetariana(r), !contiene(r, carnes), r.id);
});
