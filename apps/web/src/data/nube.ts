// Adaptador de la nube: lee y escribe en Supabase. La RLS decide qué ve cada quien
// (supabase/migrations/20261218000001 y 20261218000002); aquí no se filtra nada a mano por seguridad.
import type { SupabaseClient } from '@supabase/supabase-js';
import { estadoVacio, type Estado, type HabitoId, type Perfil } from '@core/estado.ts';
import type { Menu } from '@core/menu.ts';
import type { Ciclo } from '@core/mercado.ts';
import type { CicloHogar, DiasCiclo, EstadoCiclo, MercadoCiclo, MotivoFaltante } from '@core/ciclo.ts';
import type { Comida } from '@core/recetas.ts';
import {
  faltaTabla, filasACiclo, filasADespensa, filasAFaltantes,
  type FilaCiclo, type FilaCocinado, type FilaCompra, type FilaDespensa, type FilaFaltante, type FilaPlatoCiclo,
  comidaAFila, filaAPerfil, filasAComidas, filasAHabitos, filasAPesos, lunesDe, perfilAFila, saludAFila, tarjetaAPerfil,
  type FilaComida, type FilaHabito, type FilaPerfil, type FilaPeso, type FilaSalud, type Rol, type Tarjeta,
} from '@core/nube.ts';
import { limpiarPlan, limpiarSesiones, type Entreno } from '@core/rutina.ts';
import { borrarDelDispositivo, leerDelDispositivo } from './entrenoLocal';
import type { Escritor } from './store';

export interface Hogar { id: string; nombre: string; rol: Rol }

export interface Carga {
  estado: Estado;
  hogar: Hogar | null;
  tarjetas: Tarjeta[];
  /** A quiénes les comparto todo (share_grants con de_user = yo). */
  compartoCon: string[];
  /** Quiénes me comparten (para mostrarlo en Perfil). */
  meComparten: string[];
  avatarPath: string | null;
  tienePerfil: boolean;
  /** false si la base aún no tiene las tablas de ciclos (migración 20261219000006 sin aplicar). */
  ciclosDisponibles: boolean;
  /** false si la base aún no tiene las tablas de entrenamiento (migración 20261224000007 sin aplicar). */
  entrenoDisponible: boolean;
}

const CICLOS: Ciclo[] = ['semanal', 'quincenal', 'mensual'];
const DIAS_DE_HABITOS = 120;
/** «Lo comí» solo se usa para el día: basta con la última semana. */
const DIAS_DE_COMIDAS = 7;

/** Error legible: PostgREST devuelve { message, code }. */
function sinError<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export async function cargar(sb: SupabaseClient, yo: string): Promise<Carga & { planId: string | null }> {
  const desde = new Date(Date.now() - DIAS_DE_HABITOS * 86400000).toISOString().slice(0, 10);

  const [miembro, grants] = await Promise.all([
    sb.from('household_members').select('household_id, rol, households(nombre)').eq('user_id', yo).order('unido').limit(1).maybeSingle(),
    sb.from('share_grants').select('de_user, para_user'),
  ]);
  const m = sinError(miembro) as { household_id: string; rol: Rol; households: { nombre: string } | { nombre: string }[] | null } | null;
  const hogar: Hogar | null = m ? { id: m.household_id, rol: m.rol, nombre: (Array.isArray(m.households) ? m.households[0]?.nombre : m.households?.nombre) ?? 'Hogar' } : null;
  const listaGrants = (sinError(grants) ?? []) as { de_user: string; para_user: string }[];

  // La RLS devuelve mi fila y las de quienes me comparten.
  const desdeComidas = new Date(Date.now() - DIAS_DE_COMIDAS * 86400000).toISOString().slice(0, 10);
  const [perfiles, salud, habitos, pesos, tarjetas, plan, comidas] = await Promise.all([
    sb.from('profiles').select('*'),
    sb.from('health_notes').select('user_id, condicion_especial'),
    sb.from('habit_logs').select('user_id, fecha, habitos').gte('fecha', desde),
    sb.from('weight_entries').select('user_id, fecha, peso_kg').order('fecha'),
    hogar ? sb.rpc('tarjetas_del_hogar', { h: hogar.id }) : Promise.resolve({ data: [], error: null }),
    hogar ? sb.from('meal_plans').select('id, menu, ciclo, comprados').eq('household_id', hogar.id).order('inicio', { ascending: false }).limit(1).maybeSingle() : Promise.resolve({ data: null, error: null }),
    sb.from('meal_checks').select('user_id, fecha, comida, receta, kcal, proteina_g, carbohidratos_g, grasa_g, fibra_g, incompleto').gte('fecha', desdeComidas),
  ]);

  const filas = (sinError(perfiles) ?? []) as FilaPerfil[];
  const saludes = new Map(((sinError(salud) ?? []) as FilaSalud[]).map(s => [s.user_id, s]));
  const listaTarjetas = (sinError(tarjetas) ?? []) as Tarjeta[];
  const p = sinError(plan) as { id: string; menu: Menu; ciclo: Ciclo; comprados: string[] } | null;

  const completos = new Map(filas.map(f => [f.user_id, filaAPerfil(f, saludes.get(f.user_id))]));
  const lista: Perfil[] = [];
  const mio = completos.get(yo);
  if (mio) lista.push(mio);
  for (const t of listaTarjetas) {
    if (t.user_id === yo) continue;
    lista.push(completos.get(t.user_id) ?? tarjetaAPerfil(t));
  }

  const ciclos = hogar ? await cargarCiclo(sb, hogar.id) : { disponible: true, ciclo: null, despensa: {}, faltantes: [] };

  const entreno = await cargarEntreno(sb, yo);

  const estado: Estado = {
    ...estadoVacio(),
    ciclo: ciclos.ciclo,
    despensa: ciclos.despensa,
    faltantes: ciclos.faltantes,
    entreno: entreno.porPersona,
    perfiles: lista,
    activo: mio ? yo : lista[0]?.id ?? null,
    habitos: filasAHabitos((sinError(habitos) ?? []) as FilaHabito[]),
    pesos: filasAPesos((sinError(pesos) ?? []) as FilaPeso[]),
    comidas: filasAComidas((sinError(comidas) ?? []) as FilaComida[]),
    menu: p?.menu && Array.isArray(p.menu.dias) && p.menu.dias.length === 7 ? p.menu : null,
    mercado: { ciclo: p && CICLOS.includes(p.ciclo) ? p.ciclo : 'semanal', comprados: p?.comprados ?? [] },
  };

  return {
    estado, hogar, tarjetas: listaTarjetas, planId: p?.id ?? null,
    compartoCon: listaGrants.filter(g => g.de_user === yo).map(g => g.para_user),
    meComparten: listaGrants.filter(g => g.para_user === yo).map(g => g.de_user),
    avatarPath: filas.find(f => f.user_id === yo)?.avatar_path ?? null,
    tienePerfil: !!mio,
    ciclosDisponibles: ciclos.disponible,
    entrenoDisponible: entreno.disponible,
  };
}

const DIAS_DE_ENTRENO = 200;
/** Plan y sesiones propios y de quienes me comparten todo (lo decide la RLS). Lo que quedó en este dispositivo se sube una sola vez. */
async function cargarEntreno(sb: SupabaseClient, yo: string): Promise<{ disponible: boolean; porPersona: Record<string, Entreno> }> {
  const desde = new Date(Date.now() - DIAS_DE_ENTRENO * 86400000).toISOString().slice(0, 10);
  const [planes, sesiones] = await Promise.all([
    sb.from('training_plans').select('user_id, plan'),
    sb.from('training_sessions').select('user_id, sesion').gte('fecha', desde).order('fecha'),
  ]);
  const local = leerDelDispositivo(yo);
  const falla = planes.error ?? sesiones.error;
  if (falla && faltaTabla(falla.message, (falla as { code?: string }).code)) return { disponible: false, porPersona: local ? { [yo]: local } : {} };
  const r: Record<string, Entreno> = {};
  const de = (id: string) => (r[id] ??= { plan: null, sesiones: [] });
  for (const p of (sinError(planes) ?? []) as { user_id: string; plan: unknown }[]) de(p.user_id).plan = limpiarPlan(p.plan);
  const porPersona = new Map<string, unknown[]>();
  for (const x of (sinError(sesiones) ?? []) as { user_id: string; sesion: unknown }[]) porPersona.set(x.user_id, [...(porPersona.get(x.user_id) ?? []), x.sesion]);
  for (const [id, l] of porPersona) de(id).sesiones = limpiarSesiones(l);
  if (local) {
    const mio = de(yo), hay = new Set(mio.sesiones.map(s => s.fecha));
    const nuevas = local.sesiones.filter(s => !hay.has(s.fecha));
    if (!mio.plan && local.plan) { sinError(await sb.from('training_plans').upsert({ user_id: yo, plan: local.plan }, { onConflict: 'user_id' })); mio.plan = local.plan; }
    if (nuevas.length) { sinError(await sb.from('training_sessions').upsert(nuevas.map(s => ({ user_id: yo, fecha: s.fecha, sesion: s })), { onConflict: 'user_id,fecha' })); mio.sesiones = limpiarSesiones([...mio.sesiones, ...nuevas]); }
    borrarDelDispositivo(yo);
  }
  return { disponible: true, porPersona: r };
}

/** Último ciclo del hogar (el abierto, o el último terminado), con sus platos, compras y cocinados; la despensa y los faltantes. */
async function cargarCiclo(sb: SupabaseClient, hogar: string) {
  const [ciclo, despensa, faltantes] = await Promise.all([
    sb.from('meal_cycles').select('id, dias, inicio, estado, mercado').eq('household_id', hogar)
      .order('creado', { ascending: false }).limit(1).maybeSingle(),
    sb.from('pantry_items').select('ingrediente, gramos').eq('household_id', hogar),
    sb.from('missing_items').select('id, cycle_id, ingrediente, motivo, gramos, nota, creado, tenido_en_cuenta')
      .eq('household_id', hogar).order('creado', { ascending: false }).limit(60),
  ]);
  const falla = ciclo.error ?? despensa.error ?? faltantes.error;
  if (falla && faltaTabla(falla.message, (falla as { code?: string }).code)) return { disponible: false, ciclo: null, despensa: {}, faltantes: [] };
  const c = sinError(ciclo) as FilaCiclo | null;
  let armado: CicloHogar | null = null;
  if (c) {
    const [platos, compras, cocinados] = await Promise.all([
      sb.from('cycle_meals').select('dia, comida, receta').eq('cycle_id', c.id),
      sb.from('cycle_purchases').select('ingrediente, gramos').eq('cycle_id', c.id),
      sb.from('cooked_dishes').select('dia, comida, receta, personas, fecha, descontado').eq('cycle_id', c.id),
    ]);
    armado = filasACiclo(c, (sinError(platos) ?? []) as FilaPlatoCiclo[], (sinError(compras) ?? []) as FilaCompra[], (sinError(cocinados) ?? []) as FilaCocinado[]);
  }
  return {
    disponible: true,
    ciclo: armado,
    despensa: filasADespensa((sinError(despensa) ?? []) as FilaDespensa[]),
    faltantes: filasAFaltantes((sinError(faltantes) ?? []) as FilaFaltante[]),
  };
}

/** Escritor de la nube para data/store.ts. `contexto` se lee en cada llamada: el hogar y el plan pueden cambiar. */
export function escritor(sb: SupabaseClient, yo: string, contexto: { entrenoDisponible: boolean; hogarId: () => string | null; planId: () => string | null; fijarPlan: (id: string) => void }): Escritor {
  const necesitaHogar = () => {
    const h = contexto.hogarId();
    if (!h) throw new Error('Tu hogar todavía no está listo');
    return h;
  };

  return {
    yo,
    entrenoDisponible: contexto.entrenoDisponible,
    async guardarPlanEntreno(plan) {
      sinError(await sb.from('training_plans').upsert({ user_id: yo, plan }, { onConflict: 'user_id' }));
    },
    async guardarSesionEntreno(s) {
      sinError(await sb.from('training_sessions').upsert({ user_id: yo, fecha: s.fecha, sesion: s }, { onConflict: 'user_id,fecha' }));
    },
    async quitarSesionEntreno(fecha) {
      sinError(await sb.from('training_sessions').delete().eq('user_id', yo).eq('fecha', fecha));
    },
    async guardarPerfil(p) {
      const fila = perfilAFila(p, yo);
      sinError(await sb.from('profiles').upsert(fila, { onConflict: 'user_id' }));
      sinError(await sb.from('health_notes').upsert(saludAFila(p, yo), { onConflict: 'user_id' }));
    },
    async guardarHabitos(fecha, lista: HabitoId[]) {
      if (lista.length) sinError(await sb.from('habit_logs').upsert({ user_id: yo, fecha, habitos: lista }, { onConflict: 'user_id,fecha' }));
      else sinError(await sb.from('habit_logs').delete().eq('user_id', yo).eq('fecha', fecha));
    },
    async guardarComida(fecha, comida, registro) {
      if (registro) sinError(await sb.from('meal_checks').upsert(comidaAFila(yo, fecha, comida, registro), { onConflict: 'user_id,fecha,comida' }));
      else sinError(await sb.from('meal_checks').delete().eq('user_id', yo).eq('fecha', fecha).eq('comida', comida));
    },
    async guardarPeso(fecha, pesoKg) {
      sinError(await sb.from('weight_entries').upsert({ user_id: yo, fecha, peso_kg: pesoKg }, { onConflict: 'user_id,fecha' }));
    },
    async quitarPeso(fecha) {
      sinError(await sb.from('weight_entries').delete().eq('user_id', yo).eq('fecha', fecha));
    },
    async guardarMenu(menu, ciclo, comprados, nuevo) {
      const h = necesitaHogar();
      const plan = contexto.planId();
      if (plan && !nuevo) {
        // Cambio de un plato: se reescribe el menú (gana la última escritura); los comprados no se tocan aquí.
        sinError(await sb.from('meal_plans').update({ menu, actualizado_por: yo }).eq('id', plan));
        return;
      }
      // Menú nuevo: fila de la semana actual (lunes), con los comprados en cero.
      const fila = sinError(await sb.from('meal_plans')
        .upsert({ household_id: h, inicio: lunesDe(), ciclo, menu, comprados, actualizado_por: yo }, { onConflict: 'household_id,inicio' })
        .select('id').single()) as { id: string };
      contexto.fijarPlan(fila.id);
    },
    async marcarComprado(item, comprado) {
      const plan = contexto.planId();
      if (!plan) return null;
      return sinError(await sb.rpc('marcar_comprado', { plan, item, comprado })) as string[];
    },
    async fijarMercado(ciclo, comprados) {
      const plan = contexto.planId();
      if (!plan) return;
      sinError(await sb.from('meal_plans').update({ ciclo, comprados, actualizado_por: yo }).eq('id', plan));
    },

    // ───── Ciclos (CP-04b) ─────
    async empezarCiclo(dias: DiasCiclo, inicio: string) {
      return sinError(await sb.rpc('empezar_ciclo', { h: necesitaHogar(), dias, inicio })) as string;
    },
    async ajustarCiclo(id: string, cambios: { dias?: DiasCiclo; inicio?: string }) {
      // Al bajar los días, primero se quitan los platos de los días que sobran (la base no deja dejarlos huérfanos).
      if (cambios.dias) sinError(await sb.from('cycle_meals').delete().eq('cycle_id', id).gt('dia', cambios.dias));
      sinError(await sb.from('meal_cycles').update({ ...cambios, actualizado_por: yo }).eq('id', id));
    },
    async elegirPlatos(id: string, cambios: { dia: number; comida: Comida; receta: string | null }[]) {
      const h = necesitaHogar();
      const poner = cambios.filter(c => c.receta).map(c => ({ cycle_id: id, household_id: h, dia: c.dia, comida: c.comida, receta: c.receta!, elegido_por: yo }));
      if (poner.length) sinError(await sb.from('cycle_meals').upsert(poner, { onConflict: 'cycle_id,dia,comida' }));
      for (const c of cambios.filter(x => !x.receta)) {
        sinError(await sb.from('cycle_meals').delete().eq('cycle_id', id).eq('dia', c.dia).eq('comida', c.comida));
      }
    },
    async fijarEstadoCiclo(id: string, estado: EstadoCiclo, mercado?: MercadoCiclo, faltantes: string[] = []) {
      sinError(await sb.from('meal_cycles').update({ estado, ...(mercado ? { mercado } : {}), actualizado_por: yo }).eq('id', id));
      if (faltantes.length) sinError(await sb.from('missing_items').update({ tenido_en_cuenta: id }).in('id', faltantes).is('tenido_en_cuenta', null));
    },
    async marcarCompra(ciclo: string, ingrediente: string, gramos: number, comprado: boolean) {
      return sinError(await sb.rpc('marcar_compra', { ciclo, ingrediente, gramos, comprado })) as Record<string, number>;
    },
    async cocinarPlato(ciclo: string, dia: number, comida: Comida, receta: string, personas: number, fecha: string, pedido: Record<string, number>) {
      return sinError(await sb.rpc('cocinar_plato', { ciclo, dia, comida, receta, personas, fecha, pedido })) as Record<string, number>;
    },
    async deshacerCocinado(ciclo: string, dia: number, comida: Comida) {
      sinError(await sb.rpc('deshacer_cocinado', { ciclo, dia, comida }));
    },
    async agregarFaltante(ciclo: string | null, ingrediente: string, motivo: MotivoFaltante, gramos: number | null, nota: string | null) {
      return sinError(await sb.rpc('agregar_faltante', { h: necesitaHogar(), ciclo, ingrediente, motivo, gramos, nota })) as string;
    },
    async quitarFaltante(id: string) {
      sinError(await sb.from('missing_items').delete().eq('id', id));
    },
    async fijarDespensa(ingrediente: string, gramos: number) {
      sinError(await sb.from('pantry_items').upsert({ household_id: necesitaHogar(), ingrediente, gramos, actualizado_por: yo }, { onConflict: 'household_id,ingrediente' }));
    },
  };
}

// ───────────── Hogar, compartir y consentimientos ─────────────
type Consentimiento = 'privacidad' | 'compartir_perfil' | 'compartir_salud' | 'subir_datos_locales';

export async function consentir(sb: SupabaseClient, yo: string, tipos: Consentimiento[], otorgado: boolean) {
  sinError(await sb.from('consents').insert(tipos.map(tipo => ({ user_id: yo, tipo, otorgado }))));
}

export async function crearHogar(sb: SupabaseClient, nombre: string): Promise<string> {
  return sinError(await sb.rpc('crear_hogar', { nombre })) as string;
}

export async function unirme(sb: SupabaseClient, codigo: string): Promise<string> {
  return sinError(await sb.rpc('aceptar_invitacion', { codigo: codigo.trim() })) as string;
}

export async function salirDelHogar(sb: SupabaseClient, nombre: string): Promise<string> {
  return sinError(await sb.rpc('salir_del_hogar', { nombre })) as string;
}

export async function invitacionEsDeMiHogar(sb: SupabaseClient, codigo: string): Promise<boolean> {
  return !!sinError(await sb.rpc('invitacion_es_de_mi_hogar', { codigo }));
}

export async function renombrarHogar(sb: SupabaseClient, hogar: string, nombre: string) {
  sinError(await sb.from('households').update({ nombre }).eq('id', hogar));
}

export async function invitar(sb: SupabaseClient, hogar: string, rol: 'integrante' | 'invitado', correo?: string): Promise<string> {
  return sinError(await sb.rpc('crear_invitacion', { h: hogar, correo: correo?.trim() || null, rol })) as string;
}

/** Compartir todo (perfil, hábitos, peso y salud) con una persona del hogar, o dejar de hacerlo. Cada cambio deja su consentimiento. */
export async function compartir(sb: SupabaseClient, yo: string, con: string, activo: boolean) {
  if (activo) sinError(await sb.from('share_grants').upsert({ de_user: yo, para_user: con, incluye_salud: true }, { onConflict: 'de_user,para_user' }));
  else sinError(await sb.from('share_grants').delete().eq('de_user', yo).eq('para_user', con));
  await consentir(sb, yo, ['compartir_perfil', 'compartir_salud'], activo);
}

/** Primer menú del hogar: solo si el hogar todavía no tiene ninguno. */
export async function subirMenuSiNoHay(sb: SupabaseClient, yo: string, hogar: string, m: { menu: Menu; ciclo: Ciclo; comprados: string[] }) {
  const hay = sinError(await sb.from('meal_plans').select('id').eq('household_id', hogar).limit(1)) as unknown[];
  if (hay.length) return;
  sinError(await sb.from('meal_plans').insert({ household_id: hogar, inicio: lunesDe(), ciclo: m.ciclo, menu: m.menu, comprados: m.comprados, actualizado_por: yo }));
}

// ───────────── Foto ─────────────
export async function urlsDeFotos(sb: SupabaseClient, rutas: string[]): Promise<Record<string, string>> {
  if (!rutas.length) return {};
  const { data } = await sb.storage.from('avatars').createSignedUrls(rutas, 3600);
  const r: Record<string, string> = {};
  for (const x of data ?? []) if (x.signedUrl && !x.error && x.path) r[x.path] = x.signedUrl;
  return r;
}
