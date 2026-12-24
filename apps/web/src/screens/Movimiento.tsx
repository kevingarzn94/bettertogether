import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  EJERCICIOS, ejercicio, HABILIDADES, LOGROS, LUGARES, MUSCULOS, PATRONES, ZONAS, type Ejercicio, type Logro, type Lugar, type Patron,
} from '@core/ejercicios.ts';
import {
  abiertasViejas, alternativas, armarSesion, bloqueDe, consejo, diaSemana, divisionDe, EXPERIENCIAS, FOCOS, focoSiguiente, MINUTOS, novedades, pideVistoBueno,
  reemplazar, resumenSemana, semanaDeEntreno, SENALES, ultimaVez, type EjercicioSesion, type Entreno, type FocoId, type Minutos, type PlanEntreno, type Sesion,
} from '@core/rutina.ts';
import { edadDesde } from '@core/energia.ts';
import { alternarHabito, enNube, entrenoDe, guardarPlanEntreno, guardarSesionEntreno, hoyISO, quitarSesionEntreno, useEstado, type Perfil } from '../data/store';
import { useSesion } from '../data/sesion';
import { Chip, Interruptor, Tarjeta } from '../components/ui';
import { Icono, type NombreIcono } from '../components/Icono';
import { SiFalla } from '../components/SiFalla';

const Visor3D = lazy(() => import('../components/Visor3D'));
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const ICONO_LUGAR: Record<Lugar, NombreIcono> = { gimnasio: 'fuerza', calle: 'calle', casa: 'casa' };
const i = (n: number) => ({ '--i': n }) as CSSProperties;
const alternar = <T,>(l: T[], x: T) => (l.includes(x) ? l.filter(y => y !== x) : [...l, x]);
const kg = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 1 });
const rango = (x: EjercicioSesion) => `${x.rango[0]} a ${x.rango[1]} ${ejercicio(x.id)?.porTiempo ? 'segundos' : 'repeticiones'}${ejercicio(x.id)?.porLado ? ' por lado' : ''}`;

export function Movimiento({ perfil }: { perfil: Perfil }) {
  const estado = useEstado();
  const { entrenoDisponible } = useSesion();
  const e = entrenoDe(estado, perfil.id);
  const hoy = hoyISO();
  const [vista, setVista] = useState<'hoy' | 'ajustes'>('hoy');
  const [detalle, setDetalle] = useState<string | null>(null);

  // Sesiones de otro día que quedaron abiertas: se cierran (o se quitan si no hizo nada) para que la división siga su orden.
  useEffect(() => {
    const { cerrar, quitar } = abiertasViejas(e, hoy);
    cerrar.forEach(s => guardarSesionEntreno(perfil.id, s));
    quitar.forEach(f => quitarSesionEntreno(perfil.id, f));
  }, [perfil.id, hoy]);

  const edad = perfil.nacimiento ? edadDesde(perfil.nacimiento) : 30;
  const pide = pideVistoBueno({ condicionEspecial: perfil.condicionEspecial, edad });
  const sesion = e.sesiones.find(s => s.fecha === hoy) ?? null;
  const ver = (id: string) => setDetalle(id);
  const hoja = detalle && <Detalle id={detalle} perfil={perfil} plan={e.plan} cerrar={() => setDetalle(null)} />;
  const enDispositivo = enNube() && !entrenoDisponible;

  if (!e.plan || vista === 'ajustes') {
    return <><Configurar key={e.plan ? 'editar' : 'nuevo'} perfil={perfil} plan={e.plan} pide={pide} alTerminar={() => { setVista('hoy'); scrollTo(0, 0); }} ver={ver} />{hoja}</>;
  }
  const bloqueado = pide && !e.plan.vistoBueno;
  if (sesion?.estado === 'en_curso' && !bloqueado) return <><EnCurso key={sesion.fecha} perfil={perfil} entreno={e} plan={e.plan} sesion={sesion} ver={ver} />{hoja}</>;

  return (
    <div className="contenido contenido--pagina mov">
      <header className="pagina-cabeza revela mov-cabeza">
        <div>
          <p className="eyebrow">Movimiento</p>
          <h1 className="titulo">Tu rutina, <em>a tu ritmo</em></h1>
        </div>
        <button type="button" className="boton boton--borde boton--chico" onClick={() => { setVista('ajustes'); scrollTo(0, 0); }}><Icono nombre="ajustes" tam={18} /> Ajustar mi plan</button>
      </header>

      <Semana e={e} hoy={hoy} />
      {bloqueado
        ? (
          <Tarjeta ancha className="revela" aria-labelledby="visto">
            <h2 id="visto" className="subtitulo">Primero, el <em>visto bueno</em></h2>
            <p className="texto-suave">Por lo que dice tu perfil, consulta con tu profesional de salud antes de entrenar. Cuando te lo dé, márcalo en «Ajustar mi plan». Mientras tanto puedes mirar los ejercicios.</p>
          </Tarjeta>
        )
        : sesion ? <SesionCerrada s={sesion} perfilId={perfil.id} /> : <Hoy key={focoSiguiente(e)} perfil={perfil} e={e} plan={e.plan} hoy={hoy} ver={ver} />}
      <div className="mov-lado">
        <Novedades e={e} perfil={perfil} hoy={hoy} ver={ver} />
        <Habilidad perfil={perfil} plan={e.plan} ver={ver} />
        <Resumen e={e} hoy={hoy} yo={perfil} />
      </div>
      <Biblioteca plan={e.plan} ver={ver} />
      {enDispositivo && <p className="nota mov-ancha"><Icono nombre="info" tam={16} /> Por ahora tu entrenamiento se guarda solo en este dispositivo. Pasará a tu cuenta cuando se active en la base de datos.</p>}
      {hoja}
    </div>
  );
}

// ───────────── Semana ─────────────
function Semana({ e, hoy }: { e: Entreno; hoy: string }) {
  const { bloque, semana } = bloqueDe(e.plan!.inicio, hoy);
  return (
    <section className="mov-ancha revela" aria-labelledby="mov-semana">
      <p id="mov-semana" className="mov-bloque">Bloque {bloque + 1} · semana {semana} de 4</p>
      <ol className="mov-semana">
        {semanaDeEntreno(e, hoy).map((d, n) => {
          const est = d.sesion?.estado === 'hecha' ? 'hecha' : d.sesion?.estado === 'detenida' ? 'detenida' : d.foco ? 'toca' : 'libre';
          return (
            <li key={d.fecha} className={`mov-dia mov-dia--${est}${d.fecha === hoy ? ' is-hoy' : ''}`} aria-current={d.fecha === hoy ? 'date' : undefined}>
              <span aria-hidden="true">{DIAS[n].slice(0, 1)}</span><span className="sr">{DIAS[n]}: </span>
              <strong>{d.foco ? FOCOS[d.foco].corto : '—'}</strong>{!d.foco && <span className="sr">libre</span>}
              {est === 'hecha' && <><Icono nombre="check" tam={16} /><span className="sr">, hecha</span></>}
              {est === 'detenida' && <><Icono nombre="parar" tam={16} /><span className="sr">, detenida</span></>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ───────────── La sesión de hoy, antes de empezar ─────────────
function Hoy({ perfil, e, plan, hoy, ver }: { perfil: Perfil; e: Entreno; plan: PlanEntreno; hoy: string; ver: (id: string) => void }) {
  const [lugar, setLugar] = useState<Lugar>(plan.lugar);
  const [minutos, setMinutos] = useState<Minutos>(plan.minutos);
  const [foco, setFoco] = useState<FocoId>(() => focoSiguiente(e));
  const s = useMemo(() => armarSesion({ entreno: e, objetivo: perfil.objetivo, fecha: hoy, lugar, minutos, foco }), [e, perfil.objetivo, hoy, lugar, minutos, foco]);
  const toca = plan.dias.includes(diaSemana(hoy));
  const cardio = <Fila id={s.cardio.id} detalle={`${s.cardio.minutos} minutos`} ver={ver} />;
  return (
    <Tarjeta className="mov-hoy revela" aria-labelledby="mov-hoy" style={i(1)}>
      <p className="eyebrow">{toca ? 'Hoy toca' : 'Hoy es día libre · si quieres, sigue esta'}</p>
      <h2 id="mov-hoy" className="titulo mov-hoy__titulo">{FOCOS[foco].nombre}</h2>
      <Opciones titulo="¿Dónde?">{LUGARES.map(l => <Chip key={l.id} activo={lugar === l.id} alCambiar={() => setLugar(l.id)}><Icono nombre={ICONO_LUGAR[l.id]} tam={18} />&nbsp;{l.nombre}</Chip>)}</Opciones>
      <Opciones titulo="¿Cuánto tiempo?">{MINUTOS.map(m => <Chip key={m} activo={minutos === m} alCambiar={() => setMinutos(m)}>{m} min</Chip>)}</Opciones>
      <button type="button" className="boton boton--lima boton--grande" onClick={() => { guardarSesionEntreno(perfil.id, s); scrollTo(0, 0); }}><Icono nombre="seguir" tam={20} /> Empezar</button>
      <div className="mov-lista">
        <h3>Calentar</h3>
        <ul>{s.calentar.map(id => <Fila key={id} id={id} detalle="1 minuto" ver={ver} />)}{s.cardio.antes && cardio}</ul>
        <h3>Fuerza</h3>
        <ul>{s.fuerza.map(x => <Fila key={x.id} id={x.id} detalle={`${x.series} series de ${rango(x)}`} ver={ver} />)}</ul>
        <h3>{s.cardio.antes ? 'Estirar' : 'Cardio y estirar'}</h3>
        <ul>{!s.cardio.antes && cardio}{s.estirar.map(id => <Fila key={id} id={id} detalle="45 segundos" ver={ver} />)}</ul>
      </div>
      <p className="nota">{s.cardio.antes
        ? 'El cardio va primero porque tu meta es la resistencia: llegas con energía a lo que más te importa.'
        : 'El cardio va después de la fuerza: así llegas con energía a los movimientos que piden más técnica.'}</p>
      <details className="mov-otro">
        <summary>Prefiero otro enfoque hoy</summary>
        <div className="chips">{[...new Set(divisionDe(plan.dias.length))].map(f => <Chip key={f} activo={foco === f} alCambiar={() => setFoco(f)}>{FOCOS[f].nombre}</Chip>)}</div>
      </details>
    </Tarjeta>
  );
}

function Opciones({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: ReactNode }) {
  return <fieldset className="campo mov-opciones"><legend>{titulo}</legend>{ayuda && <small>{ayuda}</small>}<div className="chips">{children}</div></fieldset>;
}

function Fila({ id, detalle, ver }: { id: string; detalle: string; ver: (id: string) => void }) {
  return (
    <li><button type="button" className="mov-fila" onClick={() => ver(id)}>
      <span><strong>{ejercicio(id)!.nombre}</strong><small>{detalle}</small></span><Icono nombre="cubo" tam={20} /><span className="sr">Ver cómo se hace</span>
    </button></li>
  );
}

function SesionCerrada({ s, perfilId }: { s: Sesion; perfilId: string }) {
  const series = s.fuerza.reduce((n, x) => n + x.hechas.length, 0);
  const senal = SENALES.find(x => x.id === s.senal);
  if (s.estado === 'detenida') {
    return (
      <Tarjeta className="mov-hoy mov-alerta revela" aria-labelledby="mov-fin">
        <h2 id="mov-fin" className="subtitulo">Paraste a <em>tiempo</em></h2>
        {senal && <p><strong>Lo que sentiste:</strong> {senal.nombre.toLowerCase()}.</p>}
        <p>{senal?.grave
          ? 'Busca atención médica ahora. Si es fuerte, no pasa o empeora, llama a emergencias (en Colombia, 123). No te quedes a solas.'
          : 'Descansa por hoy. Si sigue, vuelve o empeora, consulta con un profesional de salud antes de entrenar de nuevo.'}</p>
        <p className="nota">Parar también es cuidarse: esta sesión no te resta nada y el enfoque queda para la próxima.</p>
      </Tarjeta>
    );
  }
  return (
    <Tarjeta className="mov-hoy revela" aria-labelledby="mov-fin">
      <p className="eyebrow">Sesión de hoy</p>
      <h2 id="mov-fin" className="titulo mov-hoy__titulo">¡Hecha! <em>{FOCOS[s.foco].nombre}</em></h2>
      <p className="texto-suave">{series} {series === 1 ? 'serie' : 'series'} de fuerza{s.cardio.hecho ? ` y ${s.cardio.minutos} minutos de cardio` : ''}. {s.esfuerzo === 3 ? 'Se sintió muy duro: la próxima baja un poco la carga o haz una serie menos.' : 'Ahora agua, comida y descanso.'}</p>
      <ul className="mov-hechas">{s.fuerza.filter(x => x.hechas.length).map(x => <li key={x.id}><strong>{ejercicio(x.id)!.nombre}</strong><span>{textoSeries(x)}</span></li>)}</ul>
      <button type="button" className="boton boton--fantasma" onClick={() => guardarSesionEntreno(perfilId, { ...s, estado: 'en_curso' })}>Volver a abrirla</button>
    </Tarjeta>
  );
}
const textoSeries = (x: EjercicioSesion) => x.hechas.map(h => `${h.reps}${ejercicio(x.id)?.porTiempo ? ' s' : ''}${h.kg ? ` × ${kg(h.kg)} kg` : ''}`).join(' · ');

// ───────────── Tarjetas de apoyo ─────────────
function Novedades({ e, perfil, hoy, ver }: { e: Entreno; perfil: Perfil; hoy: string; ver: (id: string) => void }) {
  const l = useMemo(() => novedades(e, perfil.objetivo, hoy), [e, perfil.objetivo, hoy]);
  const { bloque, semana } = bloqueDe(e.plan!.inicio, hoy);
  return (
    <Tarjeta className="revela" aria-labelledby="mov-nuevo" style={i(2)}>
      <h2 id="mov-nuevo" className="subtitulo">{bloque ? <>Qué cambió <em>este bloque</em></> : <>Cada 4 semanas, <em>algo nuevo</em></>}</h2>
      {l.length > 0
        ? <ul className="mov-cambios">{l.slice(0, 5).map(c => <li key={c.sale}><span>{ejercicio(c.sale)!.nombre}</span><Icono nombre="flecha" tam={16} /><button type="button" className="enlace-acento" onClick={() => ver(c.entra)}>{ejercicio(c.entra)!.nombre}</button></li>)}</ul>
        : <p className="texto-suave">{bloque ? 'Este bloque cambian las repeticiones de los ejercicios de apoyo.' : `Los dos ejercicios principales de cada día se quedan, para que notes tu avance. Los de apoyo cambian un poco ${semana === 4 ? 'la próxima semana' : `en ${5 - semana} semanas`}.`}</p>}
    </Tarjeta>
  );
}

function Habilidad({ perfil, plan, ver }: { perfil: Perfil; plan: PlanEntreno; ver: (id: string) => void }) {
  const h = plan.habilidad && HABILIDADES.find(x => x.id === plan.habilidad!.id);
  if (!h) return null;
  const etapa = plan.habilidad!.etapa, ultima = etapa === h.etapas.length - 1;
  const avanzar = () => guardarPlanEntreno(perfil.id, ultima
    ? { ...plan, habilidad: null, logros: [...new Set<Logro>([...plan.logros, h.id === 'dominada' ? 'dominada' : 'flexiones'])] }
    : { ...plan, habilidad: { id: h.id, etapa: etapa + 1 } });
  return (
    <Tarjeta className="revela" aria-labelledby="mov-meta" style={i(3)}>
      <p className="eyebrow">Meta de habilidad</p>
      <h2 id="mov-meta" className="subtitulo">{h.nombre}</h2>
      <ol className="escalera mov-escalera">
        {h.etapas.map((x, n) => (
          <li key={x.nombre} className={n === etapa ? 'is-actual' : ''} aria-current={n === etapa ? 'step' : undefined}>
            <span>{n < etapa ? <Icono nombre="check" tam={16} /> : n + 1}</span>
            <button type="button" onClick={() => ver(x.ejercicio)}><strong>{x.nombre}</strong><small>{x.meta}</small></button>
          </li>
        ))}
      </ol>
      <button type="button" className="boton boton--borde" onClick={avanzar}>{ultima ? '¡Lo logré!' : 'Ya domino esta etapa'}</button>
    </Tarjeta>
  );
}

function Resumen({ e, hoy, yo }: { e: Entreno; hoy: string; yo: Perfil }) {
  const estado = useEstado();
  const r = resumenSemana(e, hoy);
  const otros = estado.perfiles.filter(p => p.id !== yo.id && !p.soloTarjeta && entrenoDe(estado, p.id).plan);
  return (
    <Tarjeta className="revela" aria-labelledby="mov-resumen" style={i(4)}>
      <h2 id="mov-resumen" className="subtitulo">Esta <em>semana</em></h2>
      <dl className="mov-cifras">
        <div><dt>Sesiones</dt><dd>{r.sesiones}<small> de {e.plan!.dias.length}</small></dd></div>
        <div><dt>Fuerza</dt><dd>{r.diasFuerza}<small> {r.diasFuerza === 1 ? 'día' : 'días'}</small></dd></div>
        <div><dt>Cardio</dt><dd>{r.cardio}<small> min</small></dd></div>
      </dl>
      {otros.map(p => { const o = entrenoDe(estado, p.id); return <p key={p.id} className="texto-suave mov-otros"><strong>{p.nombre}</strong> lleva {resumenSemana(o, hoy).sesiones} de {o.plan!.dias.length} sesiones.</p>; })}
      <p className="nota">Guía de la OMS para personas adultas: fuerza al menos 2 días y de 150 a 300 minutos de actividad moderada por semana. Caminar, bailar o subir escaleras también cuenta.</p>
    </Tarjeta>
  );
}

// ───────────── Biblioteca ─────────────
const GRUPOS: { id: string; nombre: string; patrones: Patron[] }[] = [
  { id: 'pierna', nombre: 'Pierna y glúteo', patrones: ['rodilla', 'cadera', 'pantorrilla'] }, { id: 'pecho', nombre: 'Pecho y hombro', patrones: ['empuje-h', 'empuje-v', 'hombro'] },
  { id: 'espalda', nombre: 'Espalda', patrones: ['halar-h', 'halar-v'] }, { id: 'brazo', nombre: 'Brazos', patrones: ['biceps', 'triceps'] },
  { id: 'abdomen', nombre: 'Abdomen', patrones: ['abdomen'] }, { id: 'cardio', nombre: 'Cardio', patrones: ['cardio'] }, { id: 'movilidad', nombre: 'Calentar y estirar', patrones: ['calentar', 'estirar'] },
];
function Biblioteca({ plan, ver }: { plan: PlanEntreno | null; ver: (id: string) => void }) {
  const [grupo, setGrupo] = useState('pierna');
  const [lugar, setLugar] = useState<Lugar | null>(null);
  const patrones = GRUPOS.find(g => g.id === grupo)!.patrones;
  const lista = EJERCICIOS.filter(x => patrones.includes(x.patron) && (!lugar || x.lugares.includes(lugar)));
  return (
    <Tarjeta ancha className="revela" aria-labelledby="mov-biblio" style={i(5)}>
      <h2 id="mov-biblio" className="subtitulo">Mira cómo se hace <em>antes de hacerlo</em></h2>
      <div className="chips mov-filtro" role="group" aria-label="Zona del cuerpo">{GRUPOS.map(g => <Chip key={g.id} activo={grupo === g.id} alCambiar={() => setGrupo(g.id)}>{g.nombre}</Chip>)}</div>
      <div className="chips mov-filtro" role="group" aria-label="Lugar">{LUGARES.map(l => <Chip key={l.id} activo={lugar === l.id} alCambiar={a => setLugar(a ? l.id : null)}>{l.nombre}</Chip>)}</div>
      <ul className="mov-biblio">
        {lista.map(x => <Fila key={x.id} id={x.id} detalle={plan?.excluidos.includes(x.id) ? 'Fuera de tu rutina' : x.equipo ?? 'Sin equipo'} ver={ver} />)}
      </ul>
      {!lista.length && <p className="texto-suave">No hay ejercicios de esta zona para ese lugar.</p>}
    </Tarjeta>
  );
}

function Visor({ id, perfil }: { id: string; perfil: Perfil }) {
  return (
    <SiFalla que="el modelo 3D"><Suspense fallback={<div className="visor"><p className="visor__cargando" role="status">Cargando el modelo…</p></div>}>
      <Visor3D id={id} cuerpo={{ sexo: perfil.sexo, estaturaCm: perfil.estaturaCm, pesoKg: perfil.pesoKg }} />
    </Suspense></SiFalla>
  );
}

function Tecnica({ x }: { x: Ejercicio }) {
  return (
    <div className="mov-tecnica">
      <p className="mov-musculos"><span className="mov-punto" aria-hidden="true" /><strong>{x.principales.map(m => MUSCULOS[m]).join(', ')}</strong>{x.ayudan.length > 0 && <small> Ayudan: {x.ayudan.map(m => MUSCULOS[m].toLowerCase()).join(', ')}</small>}</p>
      <ol className="mov-pasos">{x.pasos.map(p => <li key={p}>{p}</li>)}</ol>
      <div className="mov-evita"><h3><Icono nombre="alerta" tam={18} /> Evita</h3><ul>{x.errores.map(p => <li key={p}>{p}</li>)}</ul></div>
    </div>
  );
}

/** Ventana accesible: <dialog> nativo (foco y Escape incluidos). */
function Hoja({ cerrar, titulo, children }: { cerrar: () => void; titulo: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} className="hoja" aria-labelledby="hoja-titulo" onCancel={ev => { ev.preventDefault(); cerrar(); }} onClick={ev => { if (ev.target === ref.current) cerrar(); }}>
      <div className="hoja__caja">
        <header className="hoja__cabeza"><h2 id="hoja-titulo" className="subtitulo">{titulo}</h2><button type="button" className="visor__boton" onClick={cerrar} aria-label="Cerrar"><Icono nombre="cerrar" tam={20} /></button></header>
        {children}
      </div>
    </dialog>
  );
}

function Detalle({ id, perfil, plan, cerrar }: { id: string; perfil: Perfil; plan: PlanEntreno | null; cerrar: () => void }) {
  const x = ejercicio(id)!;
  const fuera = !!plan?.excluidos.includes(id);
  return (
    <Hoja titulo={x.nombre} cerrar={cerrar}>
      <div className="mov-detalle">
        <Visor id={id} perfil={perfil} />
        <div>
          <p className="texto-suave mov-equipo">{PATRONES[x.patron]} · {x.equipo ?? 'Sin equipo'} · {x.lugares.map(l => LUGARES.find(y => y.id === l)!.nombre.toLowerCase()).join(', ')}</p>
          <Tecnica x={x} />
          {plan && <Interruptor activo={!fuera} alCambiar={a => guardarPlanEntreno(perfil.id, { ...plan, excluidos: a ? plan.excluidos.filter(y => y !== id) : [...plan.excluidos, id] })}>Puede aparecer en mi rutina</Interruptor>}
        </div>
      </div>
    </Hoja>
  );
}

// ───────────── Sesión en curso ─────────────
type Paso = { tipo: 'calentar' | 'estirar'; id: string } | { tipo: 'cardio'; id: string } | { tipo: 'fuerza'; id: string; n: number };
const pasosDe = (s: Sesion): Paso[] => {
  const cardio: Paso[] = [{ tipo: 'cardio', id: s.cardio.id }];
  return [
    ...s.calentar.map((id): Paso => ({ tipo: 'calentar', id })), ...(s.cardio.antes ? cardio : []),
    ...s.fuerza.map((x, n): Paso => ({ tipo: 'fuerza', id: x.id, n })), ...(s.cardio.antes ? [] : cardio),
    ...s.estirar.map((id): Paso => ({ tipo: 'estirar', id })),
  ];
};
const NOMBRE_PASO = { calentar: 'Calentar', fuerza: 'Fuerza', cardio: 'Cardio', estirar: 'Estirar' };

function EnCurso({ perfil, entreno, plan, sesion: s, ver }: { perfil: Perfil; entreno: Entreno; plan: PlanEntreno; sesion: Sesion; ver: (id: string) => void }) {
  const { habitos } = useEstado();
  const pasos = pasosDe(s);
  // Al volver (recarga o cambio de pantalla) sigue en el primer ejercicio de fuerza sin terminar, si ya había empezado.
  const [n, setN] = useState(() => {
    if (!s.fuerza.some(x => x.hechas.length)) return 0;
    const k = pasos.findIndex(p => p.tipo === 'fuerza' && s.fuerza[p.n].hechas.length < s.fuerza[p.n].series);
    return k < 0 ? pasos.length : k;
  });
  const [hoja, setHoja] = useState<'parar' | 'cambiar' | null>(null);
  const [descanso, setDescanso] = useState(0);
  const guardar = (x: Sesion) => guardarSesionEntreno(perfil.id, x);
  const ir = (k: number) => { setN(k); setDescanso(0); scrollTo({ top: 0 }); };
  const p = pasos[n];

  const terminar = (esfuerzo: 1 | 2 | 3) => {
    guardar({ ...s, estado: 'hecha', esfuerzo });
    if (s.minutos >= 30 && !habitos[perfil.id]?.[s.fecha]?.includes('movimiento')) alternarHabito(perfil.id, s.fecha, 'movimiento');
    scrollTo(0, 0);
  };
  const vacia = !s.cardio.hecho && !s.fuerza.some(x => x.hechas.length);

  return (
    <div className="contenido contenido--pagina mov-curso">
      <header className="mov-curso__cabeza">
        <div className="mov-curso__fila">
          <p className="mov-bloque">{FOCOS[s.foco].nombre} · {p ? `${n + 1} de ${pasos.length}` : 'final'}</p>
          <button type="button" className="boton boton--peligro boton--chico" onClick={() => setHoja('parar')}><Icono nombre="parar" tam={18} /> Algo no va bien</button>
        </div>
        <div className="mov-avance" role="progressbar" aria-label="Avance de la sesión" aria-valuemin={0} aria-valuemax={pasos.length} aria-valuenow={Math.min(n, pasos.length)}><span style={{ transform: `scaleX(${n / pasos.length})` }} /></div>
      </header>

      {p ? (
        <>
          <div className="mov-curso__visor"><Visor id={p.id} perfil={perfil} /></div>
          <div className="mov-curso__datos">
            <p className="eyebrow">{NOMBRE_PASO[p.tipo]}</p>
            <h1 className="titulo mov-hoy__titulo">{ejercicio(p.id)!.nombre}</h1>
            {p.tipo === 'fuerza'
              ? <Series key={`${p.n}-${p.id}`} x={s.fuerza[p.n]} entreno={entreno} fecha={s.fecha} descanso={descanso} alDescansar={setDescanso}
                  guardar={hechas => guardar({ ...s, fuerza: s.fuerza.map((f, k) => (k === p.n ? { ...f, hechas } : f)) })} />
              : <Cronometro key={p.id} segundos={p.tipo === 'cardio' ? s.cardio.minutos * 60 : p.tipo === 'calentar' ? 60 : 45} nota={p.tipo === 'estirar' && ejercicio(p.id)!.porLado ? 'Reparte el tiempo entre los dos lados.' : undefined} />}
            <div className="mov-curso__acciones">
              <button type="button" className="boton boton--borde" disabled={n === 0} onClick={() => ir(n - 1)}><Icono nombre="atras" tam={18} /> Atrás</button>
              {p.tipo === 'cardio'
                ? <button type="button" className="boton boton--lima" onClick={() => { guardar({ ...s, cardio: { ...s.cardio, hecho: true } }); ir(n + 1); }}><Icono nombre="check" tam={18} /> Hice el cardio</button>
                : <button type="button" className={`boton ${p.tipo === 'fuerza' && s.fuerza[p.n].hechas.length < s.fuerza[p.n].series ? 'boton--borde' : 'boton--lima'}`} onClick={() => ir(n + 1)}>Siguiente <Icono nombre="flecha" tam={18} /></button>}
              {p.tipo === 'cardio' && <button type="button" className="boton boton--fantasma" onClick={() => { guardar({ ...s, cardio: { ...s.cardio, hecho: false } }); ir(n + 1); }}>Hoy no</button>}
              {p.tipo === 'fuerza' && <button type="button" className="boton boton--fantasma" onClick={() => setHoja('cambiar')}><Icono nombre="cambiar" tam={18} /> Cambiar ejercicio</button>}
            </div>
            <Tecnica x={ejercicio(p.id)!} />
          </div>
        </>
      ) : (
        <Tarjeta ancha className="mov-final" aria-labelledby="mov-final">
          <h1 id="mov-final" className="titulo mov-hoy__titulo">{vacia ? <>Todavía no marcas <em>nada</em></> : <>¿Cómo se <em>sintió</em>?</>}</h1>
          {vacia
            ? <p className="texto-suave">Vuelve a los ejercicios y marca lo que hiciste, o descarta la sesión sin problema.</p>
            : <div className="chips"><button type="button" className="boton boton--borde" onClick={() => terminar(1)}>Suave</button><button type="button" className="boton boton--lima" onClick={() => terminar(2)}>Bien</button><button type="button" className="boton boton--borde" onClick={() => terminar(3)}>Muy duro</button></div>}
          <button type="button" className="boton boton--fantasma" onClick={() => ir(pasos.length - 1)}><Icono nombre="atras" tam={18} /> Volver</button>
        </Tarjeta>
      )}

      <footer className="mov-curso__pie">
        {p && !vacia && <button type="button" className="boton boton--fantasma" onClick={() => ir(pasos.length)}>Terminar aquí</button>}
        {vacia && <button type="button" className="boton boton--fantasma" onClick={() => quitarSesionEntreno(perfil.id, s.fecha)}>Descartar la sesión</button>}
      </footer>

      {hoja === 'parar' && <Parar cerrar={() => setHoja(null)} detener={senal => { guardar({ ...s, estado: 'detenida', senal }); scrollTo(0, 0); }} />}
      {hoja === 'cambiar' && p?.tipo === 'fuerza' && (
        <Hoja titulo="Cambiar por uno parecido" cerrar={() => setHoja(null)}>
          <CambiarPor id={p.id} opciones={alternativas(p.id, plan, s.lugar, s.fuerza.map(x => x.id))} ver={ver}
            elegir={(nuevo, siempre) => {
              guardar(reemplazar(s, p.n, nuevo, plan, perfil.objetivo));
              if (siempre) guardarPlanEntreno(perfil.id, { ...plan, excluidos: [...new Set([...plan.excluidos, p.id])] });
              setHoja(null); setDescanso(0);
            }} />
        </Hoja>
      )}
    </div>
  );
}

function CambiarPor({ id, opciones, elegir, ver }: { id: string; opciones: Ejercicio[]; elegir: (id: string, siempre: boolean) => void; ver: (id: string) => void }) {
  const [siempre, setSiempre] = useState(false);
  if (!opciones.length) return <p className="texto-suave">No hay otro ejercicio parecido para este lugar con tus ajustes. Puedes saltarlo con «Siguiente».</p>;
  return (
    <>
      <p className="texto-suave">Trabajan lo mismo que {ejercicio(id)!.nombre.toLowerCase()}.</p>
      <ul className="mov-cambio">{opciones.map(o => (
        <li key={o.id}><span><strong>{o.nombre}</strong><small>{o.equipo ?? 'Sin equipo'}</small></span>
          <button type="button" className="visor__boton" onClick={() => ver(o.id)} aria-label={`Ver ${o.nombre}`}><Icono nombre="cubo" tam={20} /></button>
          <button type="button" className="boton boton--lima boton--chico" onClick={() => elegir(o.id, siempre)}>Usar</button></li>
      ))}</ul>
      <Interruptor activo={siempre} alCambiar={setSiempre}>No volver a ponerme {ejercicio(id)!.nombre.toLowerCase()}</Interruptor>
    </>
  );
}

function Parar({ cerrar, detener }: { cerrar: () => void; detener: (senal: string) => void }) {
  const [senal, setSenal] = useState<string | null>(null);
  return (
    <Hoja titulo="Para y cuéntame qué sientes" cerrar={cerrar}>
      <div className="mov-senales" role="radiogroup" aria-label="Qué sientes">
        {SENALES.map(x => <button key={x.id} type="button" role="radio" aria-checked={senal === x.id} className="mov-senal" onClick={() => setSenal(x.id)}>{x.nombre}</button>)}
      </div>
      <p className="texto-suave">El cansancio del músculo es normal. Estas señales no: se detiene la sesión.</p>
      <div className="chips">
        <button type="button" className="boton boton--peligro" disabled={!senal} onClick={() => detener(senal!)}><Icono nombre="parar" tam={18} /> Detener la sesión</button>
        <button type="button" className="boton boton--fantasma" onClick={cerrar}>No es ninguna, sigo</button>
      </div>
    </Hoja>
  );
}

/** Marca cada serie con sus repeticiones y su peso, y después cuenta el descanso. */
function Series({ x, entreno, fecha, guardar, descanso, alDescansar }: { x: EjercicioSesion; entreno: Entreno; fecha: string; guardar: (h: EjercicioSesion['hechas']) => void; descanso: number; alDescansar: (hasta: number) => void }) {
  const ej = ejercicio(x.id)!;
  const previa = ultimaVez(entreno, x.id, fecha);
  const c = consejo(entreno, x, fecha);
  const paso = ej.porTiempo ? 5 : 1;
  const [reps, setReps] = useState(x.hechas.at(-1)?.reps ?? x.rango[0]);
  const [carga, setCarga] = useState(x.hechas.at(-1)?.kg ?? previa?.hechas.at(-1)?.kg ?? 0);
  const lista = x.hechas.length >= x.series;
  const marcar = () => {
    const hechas = [...x.hechas, { reps, kg: ej.conPeso && carga > 0 ? carga : null }];
    guardar(hechas);
    alDescansar(hechas.length < x.series ? Date.now() + x.descanso * 1000 : 0);
  };
  return (
    <div className="mov-series">
      <p className="mov-series__meta">{x.series} series de {rango(x)}</p>
      {!lista && (
        <div className="mov-contadores">
          <Contador etiqueta={ej.porTiempo ? 'Segundos' : 'Repeticiones'} valor={reps} paso={paso} min={1} max={ej.porTiempo ? 300 : 60} alCambiar={setReps} />
          {ej.conPeso && <Contador etiqueta="Peso (kg)" valor={carga} paso={carga >= 20 ? 2.5 : 1} min={0} max={400} alCambiar={setCarga} />}
        </div>
      )}
      <div className="chips">
        {!lista && <button type="button" className="boton boton--lima boton--grande" onClick={marcar}><Icono nombre="check" tam={20} /> Hice la serie {x.hechas.length + 1}</button>}
        {x.hechas.length > 0 && <button type="button" className="boton boton--fantasma" onClick={() => { guardar(x.hechas.slice(0, -1)); alDescansar(0); }}><Icono nombre="deshacer" tam={18} /> Deshacer</button>}
      </div>
      <ol className="mov-marcas" aria-label="Series">
        {Array.from({ length: Math.max(x.series, x.hechas.length) }, (_, k) => { const h = x.hechas[k]; return <li key={k} className={h ? 'is-hecha' : ''}>{h ? <><Icono nombre="check" tam={16} /> {h.reps}{ej.porTiempo ? ' s' : ''}{h.kg ? ` × ${kg(h.kg)} kg` : ''}</> : `Serie ${k + 1}`}</li>; })}
      </ol>
      {descanso > 0 && <Descanso hasta={descanso} cerrar={() => alDescansar(0)} />}
      <p className="texto-suave">{c === 'primera'
        ? ej.conPeso ? 'Primera vez: elige un peso con el que al final sientas que podrías hacer 2 o 3 más.' : 'Primera vez: para cuando sientas que podrías hacer 2 o 3 más con buena técnica.'
        : c === 'subir'
          ? <>La vez pasada llegaste al tope ({textoSeries(previa!)}). {ej.conPeso ? 'Hoy prueba subir un poco el peso.' : 'Hoy hazlo más lento o prueba una versión más difícil.'}</>
          : <>La vez pasada: {textoSeries(previa!)}. Hoy busca una repetición más.</>}</p>
    </div>
  );
}

function Contador({ etiqueta, valor, paso, min, max, alCambiar }: { etiqueta: string; valor: number; paso: number; min: number; max: number; alCambiar: (n: number) => void }) {
  const poner = (n: number) => alCambiar(Math.min(max, Math.max(min, Math.round(n * 10) / 10)));
  return (
    <div className="mov-contador">
      <span className="mov-contador__nombre">{etiqueta}</span>
      <button type="button" className="visor__boton" onClick={() => poner(valor - paso)} disabled={valor <= min} aria-label={`Menos ${etiqueta.toLowerCase()}`}><Icono nombre="menos" tam={20} /></button>
      <input type="number" inputMode="decimal" min={min} max={max} step="any" value={valor || ''} placeholder="0" aria-label={etiqueta} onChange={ev => poner(Number(ev.target.value) || 0)} onFocus={ev => ev.target.select()} />
      <button type="button" className="visor__boton" onClick={() => poner(valor + paso)} disabled={valor >= max} aria-label={`Más ${etiqueta.toLowerCase()}`}><Icono nombre="mas" tam={20} /></button>
    </div>
  );
}

const reloj = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** Segundos que faltan para un momento; se calcula con la hora, así no se atrasa con la pantalla apagada. */
function useFaltan(hasta: number | null): number {
  const [, latir] = useState(0);
  const f = hasta ? Math.max(0, Math.ceil((hasta - Date.now()) / 1000)) : 0;
  useEffect(() => { if (!hasta || hasta <= Date.now()) return; const t = setInterval(() => latir(x => x + 1), 250); return () => clearInterval(t); }, [hasta, f === 0]);
  return f;
}
function Descanso({ hasta, cerrar }: { hasta: number; cerrar: () => void }) {
  const f = useFaltan(hasta);
  return (
    <div className="mov-descanso">
      <span className="mov-descanso__reloj" role="timer">{reloj(f)}</span>
      <span aria-live="polite">{f ? 'Descansa' : 'Listo, sigue cuando quieras'}</span>
      <button type="button" className="boton boton--fantasma boton--chico" onClick={cerrar}>{f ? 'Saltar' : 'Cerrar'}</button>
    </div>
  );
}
function Cronometro({ segundos, nota }: { segundos: number; nota?: string }) {
  const [hasta, setHasta] = useState<number | null>(null);
  const [quedan, setQuedan] = useState(segundos);
  const f = useFaltan(hasta), corre = hasta !== null && f > 0, muestra = hasta === null ? quedan : f;
  return (
    <div className="mov-crono">
      <span className="mov-crono__reloj" role="timer">{reloj(muestra)}</span>
      <button type="button" className="boton boton--borde" onClick={() => {
        if (corre) { setQuedan(f); setHasta(null); } else { const q = muestra || segundos; setQuedan(q); setHasta(Date.now() + q * 1000); }
      }}><Icono nombre={corre ? 'pausa' : 'seguir'} tam={18} /> {corre ? 'Pausar' : muestra === 0 ? 'Otra vez' : muestra < segundos ? 'Seguir' : 'Iniciar'}</button>
      <span className="texto-suave" aria-live="polite">{muestra === 0 ? '¡Tiempo!' : nota}</span>
    </div>
  );
}

// ───────────── Configurar el plan ─────────────
const planNuevo = (): PlanEntreno => ({ dias: [], experiencia: 1, logros: [], cuidar: [], excluidos: [], lugar: 'casa', minutos: 45, vistoBueno: false, habilidad: null, inicio: hoyISO() });

function Configurar({ perfil, plan, pide, alTerminar, ver }: { perfil: Perfil; plan: PlanEntreno | null; pide: boolean; alTerminar: () => void; ver: (id: string) => void }) {
  const [p, setP] = useState<PlanEntreno>(() => plan ?? planNuevo());
  const [sintomas, setSintomas] = useState(false);
  const [falta, setFalta] = useState<string | null>(null);
  const poner = (c: Partial<PlanEntreno>) => { setP(x => ({ ...x, ...c })); setFalta(null); };
  const necesita = pide || sintomas;
  const guardar = () => {
    if (!p.dias.length) { setFalta('Elige al menos un día.'); document.getElementById('mov-dias')?.scrollIntoView({ block: 'center' }); return; }
    if (necesita && !p.vistoBueno) { setFalta('Antes de armar la rutina hace falta el visto bueno de tu profesional.'); return; }
    guardarPlanEntreno(perfil.id, p);
    alTerminar();
  };
  return (
    <div className="contenido contenido--pagina mov">
      <header className="pagina-cabeza revela">
        <p className="eyebrow">Movimiento</p>
        <h1 className="titulo">{plan ? <>Ajusta <em>tu plan</em></> : <>Una rutina para <em>ti</em></>}</h1>
        <p className="lead">{plan ? 'Tus sesiones hechas no se pierden.' : 'Cuéntame lo básico y cada día sabrás qué hacer, dónde y por cuánto tiempo, con cada ejercicio en 3D.'}</p>
      </header>

      <Tarjeta className="mov-form revela" aria-label="Tu semana" style={i(1)}>
        <div id="mov-dias"><Opciones titulo="¿Qué días entrenas?" ayuda={p.dias.length ? `${p.dias.length} ${p.dias.length === 1 ? 'día' : 'días'}: ${[...new Set(divisionDe(p.dias.length))].map(f => FOCOS[f].nombre.toLowerCase()).join('; ')}.` : 'Con 2 o 3 días ya se nota.'}>
          {DIAS.map((d, n) => <Chip key={d} activo={p.dias.includes(n)} alCambiar={() => poner({ dias: alternar(p.dias, n).sort((a, b) => a - b) })}>{d}</Chip>)}
        </Opciones></div>
        <Opciones titulo="¿Dónde, casi siempre?" ayuda="Cada día lo puedes cambiar.">{LUGARES.map(l => <Chip key={l.id} activo={p.lugar === l.id} alCambiar={() => poner({ lugar: l.id })}><Icono nombre={ICONO_LUGAR[l.id]} tam={18} />&nbsp;{l.nombre}</Chip>)}</Opciones>
        <p className="texto-suave mov-detalle-lugar">{LUGARES.find(l => l.id === p.lugar)!.detalle}</p>
        <Opciones titulo="¿Cuánto tiempo por día?">{MINUTOS.map(m => <Chip key={m} activo={p.minutos === m} alCambiar={() => poner({ minutos: m })}>{m} min</Chip>)}</Opciones>
      </Tarjeta>

      <Tarjeta className="mov-form revela" aria-label="Tu punto de partida" style={i(2)}>
        <Opciones titulo="¿Cuánta experiencia tienes?">{EXPERIENCIAS.map(x => <Chip key={x.id} activo={p.experiencia === x.id} alCambiar={() => poner({ experiencia: x.id })}>{x.nombre}</Chip>)}</Opciones>
        <p className="texto-suave mov-detalle-lugar">{EXPERIENCIAS.find(x => x.id === p.experiencia)!.detalle}</p>
        <Opciones titulo="Hoy ya logro…" ayuda="Decide desde qué versión de cada ejercicio arrancas.">{LOGROS.map(l => <Chip key={l.id} activo={p.logros.includes(l.id)} alCambiar={() => poner({ logros: alternar(p.logros, l.id) })}>{l.nombre}</Chip>)}</Opciones>
        <Opciones titulo="Una meta de habilidad" ayuda="Opcional.">{HABILIDADES.map(h => <Chip key={h.id} activo={p.habilidad?.id === h.id} alCambiar={a => poner({ habilidad: a ? { id: h.id, etapa: 0 } : null })}>{h.nombre}</Chip>)}</Opciones>
      </Tarjeta>

      <Tarjeta ancha className="mov-form revela" aria-label="Cuidarte" style={i(3)}>
        <Opciones titulo="¿Alguna zona por cuidar?" ayuda="Quito los ejercicios que más la cargan. No reemplaza una valoración.">{ZONAS.map(z => <Chip key={z.id} activo={p.cuidar.includes(z.id)} alCambiar={() => poner({ cuidar: alternar(p.cuidar, z.id) })}>{z.nombre}</Chip>)}</Opciones>
        {p.excluidos.length > 0 && <Opciones titulo="Fuera de tu rutina" ayuda="Tócalos para que vuelvan.">{p.excluidos.map(id => <Chip key={id} activo alCambiar={() => poner({ excluidos: p.excluidos.filter(x => x !== id) })}>{ejercicio(id)!.nombre}</Chip>)}</Opciones>}
        <Interruptor activo={sintomas} alCambiar={setSintomas}>Me pasa algo de esto: dolor en el pecho, mareos o desmayos, falta de aire sin esfuerzo, una cirugía o lesión reciente, o un embarazo.</Interruptor>
        {necesita && (
          <div className="mov-aviso" role="note">
            <p><strong>Consulta antes de empezar.</strong> {perfil.condicionEspecial ? 'Tu perfil dice que tienes una condición de salud.' : pide ? 'Por tu edad es mejor empezar con la guía de un profesional.' : 'Con eso es mejor que un profesional te valore primero.'} Better Together no arma rutinas para condiciones de salud: usa ejercicios generales, y tu profesional puede decirte cuáles quitar.</p>
            <Interruptor activo={p.vistoBueno} alCambiar={v => poner({ vistoBueno: v })}>Mi profesional de salud me dio el visto bueno para entrenar</Interruptor>
          </div>
        )}
        {falta && <p className="nota nota--error" role="alert">{falta}</p>}
        <div className="chips">
          <button type="button" className="boton boton--lima boton--grande" onClick={guardar}>{plan ? 'Guardar cambios' : 'Armar mi rutina'}</button>
          {plan && <button type="button" className="boton boton--fantasma" onClick={alTerminar}>Cancelar</button>}
        </div>
      </Tarjeta>
      {!plan && <Biblioteca plan={null} ver={ver} />}
    </div>
  );
}
