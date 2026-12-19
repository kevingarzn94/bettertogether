// Datos inventados: nunca usar perfiles reales. Sin red: solo la traducción local ↔ Supabase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conSubidos, estadoVacio, marcarSubido, sinSubidos, type Estado, type Perfil } from './estado.ts';
import {
  compartiblesDe, datosDeRegistro, filaAPerfil, filasAHabitos, filasAPesos, habitosAFilas, iniciales, lunesDe, normalizarCelular,
  alSalirDelHogar, nombreDeHogar, perfilAFila, pesosAFilas, planSubida, primerPaso, rutaAvatar, saludAFila, tarjetaAPerfil, vistaSinSesion, type Tarjeta,
} from './nube.ts';
import { codigoDelEnlace, enlaceDeInvitacion, enlaceDeRecomendacion, invitacionGuardable, invitacionGuardada, VIDA_INVITACION_MS } from './invitacion.ts';
import { DIA_BASE, factorPorcion, metaDesdeFactor } from './factor.ts';
import { FACTOR_MAX, FACTOR_MIN } from './porciones.ts';

const UID = '00000000-0000-4000-8000-000000000001';
const OTRO = '00000000-0000-4000-8000-000000000002';

const perfil = (id: string, nombre: string, extra: Partial<Perfil> = {}): Perfil => ({
  id, nombre, apellido: 'Prueba', nacimiento: '1990-01-01', sexo: 'female', estaturaCm: 165, pesoKg: 60.25, pesoFecha: '2026-12-01',
  pesoObjetivoKg: null, actividad: 'light', objetivo: 'mantener', condicionEspecial: true, ocultarNumeros: false,
  noComo: ['atun'], color: '#ff9aa8', creado: '2026-12-01T00:00:00.000Z', actualizado: '2026-12-01T00:00:00.000Z', ...extra,
});

const estado = (): Estado => ({
  ...estadoVacio(),
  perfiles: [perfil('p1', 'Lucía'), perfil('p2', 'Tomás', { condicionEspecial: false })],
  activo: 'p1',
  habitos: { p1: { '2026-12-10': ['agua', 'casa'], '2026-12-11': [] }, p2: { '2026-12-11': ['movimiento'] } },
  pesos: { p1: [{ fecha: '2026-12-01', pesoKg: 60.2 }, { fecha: '2026-12-08', pesoKg: 59.8 }], p2: [{ fecha: '2026-12-01', pesoKg: 81 }] },
});

test('perfil local → fila de profiles → perfil: ida y vuelta sin perder datos', () => {
  const p = perfil('p1', 'Lucía', { celular: '+573001112233', factorPorcion: 1.1 });
  const fila = perfilAFila(p, UID);
  assert.equal(fila.user_id, UID);
  assert.equal(fila.peso_kg, 60.3, 'redondeo a 1 decimal, como numeric(5,1)');
  assert.deepEqual(fila.no_como, ['atun']);
  assert.ok(!('condicion_especial' in fila), 'la salud no va en profiles');
  const vuelta = filaAPerfil(fila, saludAFila(p, UID));
  assert.equal(vuelta.id, UID);
  for (const k of ['nombre', 'apellido', 'nacimiento', 'sexo', 'estaturaCm', 'actividad', 'objetivo', 'condicionEspecial', 'noComo', 'color', 'celular', 'factorPorcion'] as const)
    assert.deepEqual(vuelta[k], p[k], k);
});

test('perfilAFila respeta las reglas de la tabla (fechas, rangos, color)', () => {
  const fila = perfilAFila(perfil('p', '  Ana  ', { nacimiento: '', estaturaCm: 20, pesoKg: Number.NaN, color: 'rojo', noComo: ['huevo', 'huevo'] }), UID);
  assert.equal(fila.nombre, 'Ana');
  assert.equal(fila.nacimiento, null);
  assert.equal(fila.estatura_cm, null);
  assert.equal(fila.peso_kg, null);
  assert.equal(fila.color, '#ff9aa8');
  assert.deepEqual(fila.no_como, ['huevo']);
});

test('filaAPerfil acepta numeric como texto (así llega de PostgREST) y sin salud asume false', () => {
  const fila = { ...perfilAFila(perfil('p', 'Ana'), UID), estatura_cm: '165.0', factor_porcion: '1.20' } as unknown as Parameters<typeof filaAPerfil>[0];
  const p = filaAPerfil(fila);
  assert.equal(p.estaturaCm, 165);
  assert.equal(p.factorPorcion, 1.2);
  assert.equal(p.condicionEspecial, false);
});

test('celular: +57 por defecto, admite espacios y guiones, rechaza lo inválido', () => {
  assert.deepEqual(normalizarCelular(''), { valor: null });
  assert.equal(normalizarCelular('300 111 2233').valor, '+573001112233');
  assert.equal(normalizarCelular('+57 300-111-2233').valor, '+573001112233');
  assert.equal(normalizarCelular('573001112233').valor, '+573001112233');
  assert.equal(normalizarCelular('0034 600 111 222').valor, '+34600111222');
  assert.ok(normalizarCelular('abc').error);
  assert.ok(normalizarCelular('+1234567890123456').error);
});

test('hábitos: los días vacíos y los hábitos desconocidos no se suben; ida y vuelta', () => {
  const filas = habitosAFilas({ '2026-12-11': [], '2026-12-10': ['agua', 'casa', 'agua', 'volar' as never], 'mal': ['agua'] }, UID);
  assert.deepEqual(filas, [{ user_id: UID, fecha: '2026-12-10', habitos: ['agua', 'casa'] }]);
  assert.deepEqual(filasAHabitos(filas), { [UID]: { '2026-12-10': ['agua', 'casa'] } });
});

test('subida de lo local: solo el perfil elegido, su salud y sus hábitos', () => {
  const s = planSubida(estado(), 'p1', UID, { factorPorcion: 0.9 });
  assert.equal(s.perfil.nombre, 'Lucía');
  assert.equal(s.perfil.factor_porcion, 0.9);
  assert.deepEqual(s.salud, { user_id: UID, condicion_especial: true });
  assert.deepEqual(s.habitos.map(h => h.fecha), ['2026-12-10']);
  assert.deepEqual(s.pesos.map(p => p.peso_kg), [60.2, 59.8]);
  assert.ok(s.pesos.every(p => p.user_id === UID));
  const texto = JSON.stringify(s);
  assert.ok(!texto.includes('Tomás') && !texto.includes('movimiento') && !texto.includes('81'), 'nada del otro perfil local');
  assert.throws(() => planSubida(estado(), 'no-existe', UID));
});

test('subida de lo local: el menú solo sube si el hogar aún no tiene uno', () => {
  const menu = { semilla: 1, cocinas: [], evitar: [], dias: [], cambios: 0, avisos: [] };
  const e = { ...estado(), menu, mercado: { ciclo: 'quincenal' as const, comprados: ['huevo'] } };
  assert.deepEqual(planSubida(e, 'p1', UID).menu, { menu, ciclo: 'quincenal', comprados: ['huevo'] });
  assert.equal(planSubida(e, 'p1', UID, { hogarTieneMenu: true }).menu, null);
  assert.equal(planSubida(estado(), 'p1', UID).menu, null);
});

test('tarjeta del hogar → perfil «solo tarjeta», sin metas ni salud', () => {
  const t: Tarjeta = { user_id: OTRO, nombre: 'Tomás', color: '#151515', rol: 'integrante', no_como: ['huevo'], factor_porcion: '1.30' };
  const p = tarjetaAPerfil(t);
  assert.equal(p.soloTarjeta, true);
  assert.equal(p.factorPorcion, 1.3);
  assert.deepEqual(p.noComo, ['huevo']);
  assert.equal(p.condicionEspecial, false);
  assert.equal(p.pesoKg, 0);
});

test('compartir: solo con admin o integrante, nunca con invitados ni conmigo', () => {
  const base = { nombre: 'X', color: null, no_como: null, factor_porcion: null };
  const lista: Tarjeta[] = [
    { ...base, user_id: UID, rol: 'admin' },
    { ...base, user_id: OTRO, rol: 'integrante' },
    { ...base, user_id: 'inv', rol: 'invitado' },
  ];
  assert.deepEqual(compartiblesDe(lista, UID).map(t => t.user_id), [OTRO]);
});

test('datos del registro: recorta y normaliza el celular', () => {
  assert.deepEqual(datosDeRegistro({ nombre: ' Ana ', apellido: 'Ruiz', celular: '3001112233' }), { nombre: 'Ana', apellido: 'Ruiz', celular: '+573001112233' });
  assert.deepEqual(datosDeRegistro(null), { nombre: '', apellido: '', celular: null });
});

test('lunes de la semana (fecha local)', () => {
  assert.equal(lunesDe(new Date(2026, 11, 18)), '2026-12-14'); // viernes
  assert.equal(lunesDe(new Date(2026, 11, 14)), '2026-12-14'); // lunes
  assert.equal(lunesDe(new Date(2026, 11, 20)), '2026-12-14'); // domingo
  assert.equal(lunesDe(new Date(2027, 0, 1)), '2026-12-28'); // cruza el año
});

test('factor de porción: el día base da 1, con límites 0,6–1,8 y 2 decimales', () => {
  assert.ok(DIA_BASE.kcal > 0 && DIA_BASE.proteinaG > 0);
  assert.equal(factorPorcion(DIA_BASE), 1);
  assert.equal(factorPorcion({ kcal: 1, proteinaG: 10 }), FACTOR_MIN);
  assert.equal(factorPorcion({ kcal: DIA_BASE.kcal * 5, proteinaG: 10 }), FACTOR_MAX);
  const f = factorPorcion({ kcal: DIA_BASE.kcal * 1.234, proteinaG: 10 })!;
  assert.equal(f, 1.23);
  for (const m of [null, undefined, { kcal: 0, proteinaG: 0 }, { kcal: Number.NaN, proteinaG: 1 }, { kcal: -5, proteinaG: 1 }])
    assert.equal(factorPorcion(m), null);
});

test('factor → meta aproximada → factor: vuelve al mismo número', () => {
  for (const f of [0.6, 0.85, 1, 1.42, 1.8]) assert.equal(factorPorcion(metaDesdeFactor(f)), f);
  assert.equal(metaDesdeFactor(null), null);
  assert.equal(metaDesdeFactor(Number.NaN), null);
  assert.deepEqual(metaDesdeFactor(9), metaDesdeFactor(FACTOR_MAX));
});

test('pesos: ida y vuelta con weight_entries (numeric llega como texto)', () => {
  const filas = pesosAFilas([{ fecha: '2026-12-08', pesoKg: 59.8 }, { fecha: '2026-12-01', pesoKg: 60.2 }], UID);
  assert.deepEqual(filas.map(f => f.fecha), ['2026-12-01', '2026-12-08']);
  const texto = filas.map(f => ({ ...f, peso_kg: String(f.peso_kg) }));
  assert.deepEqual(filasAPesos(texto), { [UID]: [{ fecha: '2026-12-01', pesoKg: 60.2 }, { fecha: '2026-12-08', pesoKg: 59.8 }] });
  assert.deepEqual(pesosAFilas(undefined, UID), []);
});

test('foto: ruta fija en la carpeta del dueño (la exige la política del bucket) e iniciales de respaldo', () => {
  assert.equal(rutaAvatar(UID), `${UID}/avatar.webp`);
  assert.match(rutaAvatar(UID), /^[0-9a-f-]{36}\/[A-Za-z0-9._-]+$/, 'cumple el check de profiles.avatar_path');
  assert.equal(iniciales('lucía', 'prueba'), 'LP');
  assert.equal(iniciales(' Ana '), 'A');
  assert.equal(iniciales(''), '?');
});

// Recorre el alta como la vive la persona: cada paso cambia el estado como lo haría la app.
function recorrido(inicio: Parameters<typeof primerPaso>[0]) {
  const d = { ...inicio };
  const pasos: string[] = [];
  for (let i = 0; i < 6; i++) {
    const p = primerPaso(d);
    pasos.push(p);
    if (p === 'app' || p === 'confirmar-cambio' || p === 'hogar-ocupado') break;
    if (p === 'elegir-perfil' || p === 'asistente') d.tienePerfil = true;
    if (p === 'unirse') { d.tieneHogar = true; d.invitacion = false; }
    if (p === 'crear-hogar') d.tieneHogar = true;
  }
  return pasos;
}
const nueva = { tienePerfil: false, perfilesLocales: 0, ningunoSoyYo: false, tieneHogar: false, invitacion: false, invitacionDeMiHogar: false as boolean | null, hogarConOtros: false, hogarConMenu: false };

test('alta con enlace de invitación: crear cuenta → asistente → entra al hogar de quien invitó → Inicio, sin pantalla de hogar', () => {
  assert.deepEqual(recorrido({ ...nueva, invitacion: true }), ['asistente', 'unirse', 'app']);
});

test('alta sin invitación: crear cuenta → asistente → su hogar se crea solo → Inicio', () => {
  assert.deepEqual(recorrido(nueva), ['asistente', 'crear-hogar', 'app']);
  assert.equal(nombreDeHogar('Lucía'), 'Hogar de Lucía');
  assert.equal(nombreDeHogar('  '), 'Hogar de mi familia');
  assert.ok(nombreDeHogar('x'.repeat(80)).length <= 60, 'cabe en households.nombre');
});

test('«¿Cuál de estos perfiles eres tú?» solo con perfiles de prueba sin subir en este navegador', () => {
  assert.deepEqual(recorrido({ ...nueva, perfilesLocales: 2 }), ['elegir-perfil', 'crear-hogar', 'app']);
  assert.deepEqual(recorrido({ ...nueva, perfilesLocales: 2, invitacion: true }), ['elegir-perfil', 'unirse', 'app']);
  assert.equal(primerPaso({ ...nueva, perfilesLocales: 2, ningunoSoyYo: true }), 'asistente');
  const subidos = sinSubidos({ ...estado(), perfiles: estado().perfiles.map(p => ({ ...p, subido: true })) });
  assert.equal(primerPaso({ ...nueva, perfilesLocales: subidos.perfiles.length }), 'asistente', 'perfiles ya subidos no cuentan');
  assert.equal(primerPaso({ ...nueva, tienePerfil: true, perfilesLocales: 3, tieneHogar: true }), 'app', 'quien ya tiene perfil en la cuenta no vuelve a elegir');
});

test('invitación con cuenta y hogar propios: avisa si hay menú, no mueve si hay más personas', () => {
  const conHogar = { ...nueva, tienePerfil: true, tieneHogar: true, invitacion: true };
  assert.equal(primerPaso(conHogar), 'unirse', 'hogar vacío y sin menú: entra directo (su hogar se borra)');
  assert.equal(primerPaso({ ...conHogar, hogarConMenu: true }), 'confirmar-cambio', '«Vas a dejar tu hogar actual y su menú»');
  assert.equal(primerPaso({ ...conHogar, hogarConOtros: true, hogarConMenu: true }), 'hogar-ocupado');
  assert.equal(primerPaso({ ...conHogar, invitacion: false }), 'app');
});

test('abrir el enlace de invitación de mi propio hogar: «Ya estás en este hogar», nunca «vas a dejar tu hogar»', () => {
  const conHogar = { ...nueva, tienePerfil: true, tieneHogar: true, invitacion: true, hogarConOtros: true, hogarConMenu: true };
  assert.equal(primerPaso({ ...conHogar, invitacionDeMiHogar: null }), 'revisando', 'mientras se pregunta, no se muestra ningún aviso');
  assert.equal(primerPaso({ ...conHogar, invitacionDeMiHogar: true }), 'ya-en-hogar');
  assert.equal(primerPaso({ ...conHogar, invitacionDeMiHogar: true, hogarConOtros: false }), 'ya-en-hogar');
  assert.equal(primerPaso({ ...conHogar, invitacionDeMiHogar: false }), 'hogar-ocupado');
  assert.equal(primerPaso({ ...nueva, tienePerfil: true, invitacion: true, invitacionDeMiHogar: null }), 'unirse', 'sin hogar no hace falta preguntar');
});

test('salir del hogar: siendo la última persona se borra con su menú; con más personas, el hogar sigue', () => {
  assert.equal(alSalirDelHogar(0), 'se-borra');
  assert.equal(alSalirDelHogar(2), 'sigue');
});

test('enlace de invitación: lee el código de la URL, de un enlace pegado o solo; rechaza lo que no es código', () => {
  const codigo = 'Ab3_-xYz0123456789ABCDEF';
  const enlace = enlaceDeInvitacion('https://ejemplo.test/bettertogether/', codigo);
  assert.equal(enlace, `https://ejemplo.test/bettertogether/#/unirme?codigo=${codigo}`);
  assert.equal(codigoDelEnlace(enlace), codigo);
  assert.equal(codigoDelEnlace(`#/unirme?codigo=${codigo}`), codigo);
  assert.equal(codigoDelEnlace(`  ${codigo}  `), codigo, 'código pegado solo');
  assert.equal(codigoDelEnlace('#/unirme'), null);
  assert.equal(codigoDelEnlace('#/unirme?codigo='), null);
  assert.equal(codigoDelEnlace('#/unirme?codigo=<script>'), null);
  assert.equal(codigoDelEnlace('#/unirme?codigo=%E0%A4%A'), null, 'escape dañado');
  assert.equal(codigoDelEnlace('corto'), null);
  assert.equal(enlaceDeRecomendacion('https://ejemplo.test/bettertogether/'), 'https://ejemplo.test/bettertogether/', 'recomendar no lleva código');
});

test('el código guardado mientras se crea la cuenta vence y no sobrevive datos dañados', () => {
  const codigo = 'Ab3_-xYz0123456789ABCDEF';
  const t = 1_800_000_000_000;
  const guardado = invitacionGuardable(codigo, t);
  assert.equal(invitacionGuardada(guardado, t + 60_000), codigo);
  assert.equal(invitacionGuardada(guardado, t + VIDA_INVITACION_MS + 1), null, 'vencido');
  assert.equal(invitacionGuardada(guardado, t - 1), null, 'fecha del futuro');
  assert.equal(invitacionGuardada('{no es json', t), null);
  assert.equal(invitacionGuardada(JSON.stringify({ codigo: 'x', guardado: t }), t), null);
  assert.equal(invitacionGuardada(null, t), null);
});

test('cerrar sesión no deja ver datos: bienvenida al salir, y al volver solo perfiles de prueba sin subir', () => {
  const local: Estado = { ...estado(), perfiles: [perfil('p1', 'Lucía', { subido: true }), perfil('p2', 'Tomás')] };
  assert.equal(vistaSinSesion({ salio: true, perfilesDePrueba: sinSubidos(local).perfiles.length }), 'bienvenida', 'justo al salir');
  const visible = sinSubidos(local);
  assert.deepEqual(visible.perfiles.map(p => p.nombre), ['Tomás'], 'Lucía ya está en una cuenta');
  assert.ok(!('p1' in visible.habitos) && !('p1' in visible.pesos), 'ni sus hábitos ni sus pesos');
  assert.equal(visible.activo, 'p2');
  assert.equal(vistaSinSesion({ salio: false, perfilesDePrueba: visible.perfiles.length }), 'modo-prueba');
  const todosSubidos = sinSubidos(marcarSubido(local, 'p2'));
  assert.equal(vistaSinSesion({ salio: false, perfilesDePrueba: todosSubidos.perfiles.length }), 'bienvenida', 'sin perfiles de prueba');
});

test('modo de prueba: guardar conserva los perfiles subidos que no se muestran', () => {
  const guardado: Estado = marcarSubido(estado(), 'p1');
  const visible = sinSubidos(guardado);
  const editado: Estado = { ...visible, perfiles: visible.perfiles.map(p => ({ ...p, nombre: 'Tomás B.' })) };
  const aGuardar = conSubidos(editado, guardado);
  assert.deepEqual(aGuardar.perfiles.map(p => [p.id, p.nombre, !!p.subido]), [['p2', 'Tomás B.', false], ['p1', 'Lucía', true]]);
  assert.deepEqual(aGuardar.habitos.p1, guardado.habitos.p1);
  assert.deepEqual(aGuardar.pesos.p1, guardado.pesos.p1);
  assert.equal(conSubidos(visible, estado()), visible, 'sin subidos no cambia nada');
});

test('«Lo comí» ida y vuelta con meal_checks; filas inválidas se descartan', async () => {
  const { comidaAFila, filasAComidas, comidasAFilas } = await import('./nube.ts');
  const reg = { receta: 'arepa-huevo', kcal: 512.3, proteina: 28.1, carbohidratos: 40, grasa: 20.4, fibra: 6, incompleto: true };
  const fila = comidaAFila(UID, '2026-12-18', 'desayuno', reg);
  assert.deepEqual(fila, { user_id: UID, fecha: '2026-12-18', comida: 'desayuno', receta: 'arepa-huevo', kcal: 512.3, proteina_g: 28.1, carbohidratos_g: 40, grasa_g: 20.4, fibra_g: 6, incompleto: true });
  const leidas = filasAComidas([
    { ...fila, kcal: '512.3', proteina_g: '28.1' },
    { ...fila, comida: 'onces' as never },
    { ...fila, comida: 'cena', kcal: 9000 },
    { ...fila, comida: 'almuerzo', receta: 'Mal Nombre' },
  ]);
  assert.deepEqual(leidas, { [UID]: { '2026-12-18': { desayuno: reg } } });
  assert.deepEqual(comidasAFilas(leidas[UID], 'otro'), [{ ...fila, user_id: 'otro' }]);
});

test('el premio viaja con el perfil (máximo 120 caracteres, vacío = null)', () => {
  const p = { ...estado().perfiles[0], premio: '  Un viaje a la playa  ' };
  assert.equal(perfilAFila(p, UID).premio, 'Un viaje a la playa');
  assert.equal(perfilAFila({ ...p, premio: '   ' }, UID).premio, null);
  assert.equal(perfilAFila({ ...p, premio: 'x'.repeat(200) }, UID).premio?.length, 120);
  assert.equal(filaAPerfil({ ...perfilAFila(p, UID) }).premio, 'Un viaje a la playa');
});

test('ciclos: filas de Supabase → ciclo, despensa y faltantes', async () => {
  const { filasACiclo, filasADespensa, filasAFaltantes, faltaTabla } = await import('./nube.ts');
  const c = filasACiclo({ id: 'c', dias: 7, inicio: '2026-12-21', estado: 'en_curso', mercado: null },
    [{ dia: 1, comida: 'desayuno', receta: 'changua' }, { dia: 9, comida: 'cena', receta: 'dal' }],
    [{ ingrediente: 'huevo', gramos: '600.0' }],
    [{ dia: 1, comida: 'desayuno', receta: 'changua', personas: 2, fecha: '2026-12-21', descontado: { huevo: 200 } }])!;
  assert.equal(c.menu[0].desayuno, 'changua');
  assert.equal(c.menu.length, 7);
  assert.deepEqual(c.comprados, { huevo: 600 });
  assert.deepEqual(c.cocinados['1:desayuno'].descontado, { huevo: 200 });
  assert.deepEqual(filasADespensa([{ ingrediente: 'huevo', gramos: '400.5' }]), { huevo: 400.5 });
  assert.equal(filasAFaltantes([{ id: 'f', cycle_id: null, ingrediente: 'huevo', motivo: 'falto', gramos: null, nota: 'x', creado: 'h', tenido_en_cuenta: null }])[0].nota, 'x');
  assert.ok(faltaTabla('Could not find the table \'public.meal_cycles\' in the schema cache', 'PGRST205'));
  assert.ok(!faltaTabla('permission denied'));
});
