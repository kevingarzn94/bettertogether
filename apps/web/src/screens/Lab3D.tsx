import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { crearMotor, diagnostico, hayWebGL, luces, type Medida, type Motor } from '../lab3d/motor';
import { aplicarPeso, cargarModelo, modelo, MODELOS, prepararManiqui, type IdModelo, type Maniqui, type Sexo } from '../lab3d/modelos';
import { Anillos3D } from '../components/Anillos3D';
import { Regla } from '../components/Regla';
import { Icono } from '../components/Icono';

/**
 * Laboratorio 3D (#/lab-3d, sin enlace en el menú): pruebas antes de integrar personajes.
 * Fuentes y licencias de los maniquíes: docs/creditos-3d.md.
 *
 * Para que el celular no se quede sin memoria, cada escena crea su WebGL solo cuando está cerca de la pantalla
 * y lo suelta cuando se aleja (máximo dos a la vez). Si algo falla, se ve una imagen fija con lo que pasó.
 */
export default function Lab3D() {
  return (
    <div className="lab">
      <header className="lab__cabeza">
        <a className="boton boton--borde boton--chico" href="#/"><Icono nombre="atras" tam={18} /> Inicio</a>
        <p className="eyebrow">Página de pruebas · no está en el menú</p>
        <h1 className="titulo">Laboratorio <em>3D</em></h1>
        <p className="lead">Pruebas antes de llevar personajes a la app. Cada escena se pausa cuando no está en pantalla.</p>
      </header>
      <PruebaComparar />
      <PruebaRegistro />
      <PruebaMovimiento />
      <PruebaAnillos />
      <p className="nota lab__creditos">Maniquíes: MakeHuman (MPFB 2), Blender Studio (Human Base Meshes) y Quaternius (Universal Base Characters, Universal Animation Library), todos CC0. Animaciones: Quaternius, CC0.</p>
    </div>
  );
}

// ─────────────────────────────── Piezas comunes ───────────────────────────────
function Prueba({ id, titulo, texto, medida, children }: { id: string; titulo: ReactNode; texto: string; medida: Medida | null | 'fallo'; children: ReactNode }) {
  return (
    <section className="tarjeta lab__prueba" aria-labelledby={id}>
      <div className="tarjeta__titulo-fila">
        <h2 id={id} className="subtitulo">{titulo}</h2>
        <output className="lab__fps" aria-live="off">
          {medida === 'fallo' ? 'sin 3D' : medida ? (medida.segundos ? `${medida.prom} fps · mín ${medida.min}` : 'imagen fija') : 'cargando…'}
        </output>
      </div>
      <p className="texto-suave">{texto}</p>
      {children}
    </section>
  );
}

/** ¿Está la escena cerca de la pantalla? Así solo viven los WebGL que se ven (o están por verse). */
function useCerca(ref: RefObject<HTMLElement | null>, margen = '200px 0px') {
  const [cerca, setCerca] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setCerca(e.isIntersecting), { rootMargin: margen });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margen]);
  return cerca;
}

/** Lee la medida del motor una vez por segundo para mostrarla. */
function useMedida(motor: RefObject<Motor | null>, listo: boolean) {
  const [m, setM] = useState<Medida | null>(null);
  useEffect(() => {
    if (!listo) return;
    const leer = () => motor.current && setM(motor.current.estatico ? { prom: 0, min: 0, segundos: 0 } : motor.current.medida());
    leer();
    const t = setInterval(leer, 1000);
    return () => clearInterval(t);
  }, [motor, listo]);
  return m;
}

/** Lo que se ve si el 3D no puede mostrarse: la imagen fija de la escena y qué pasó, nunca un recuadro vacío. */
function Fija({ imagen, alt, detalle, reintentar }: { imagen: string; alt: string; detalle: string; reintentar: () => void }) {
  return (
    <div className="lab__fija" role="group" aria-label="Vista sin 3D">
      <img src={`${import.meta.env.BASE_URL}3d/fijas/${imagen}`} alt={alt} loading="lazy" />
      <div className="lab__aviso" role="status">
        <p><Icono nombre="alerta" tam={18} /> <strong>No se pudo mostrar en 3D.</strong> Esta es una imagen fija de la escena.</p>
        <p className="texto-suave">Qué pasó: {detalle}. <span className="lab__diag">({diagnostico()})</span></p>
        <button type="button" className="boton boton--borde boton--chico" onClick={reintentar}>Intentar de nuevo</button>
      </div>
    </div>
  );
}

/** El error en palabras: los mensajes del navegador («Load failed», «Failed to fetch»…) no le dicen nada a nadie. */
function textoError(e: unknown): string {
  const t = (e instanceof Error ? e.message : String(e)).slice(0, 160);
  if (/load failed|failed to fetch|networkerror|network error|fetch for/i.test(t)) return 'no llegó el modelo 3D (sin conexión o la conexión se cortó)';
  if (/out of memory|memoria/i.test(t)) return 'el celular se quedó sin memoria para el 3D';
  if (/meshopt|webassembly|wasm/i.test(t)) return `no se pudo descomprimir el modelo (${t})`;
  return t;
}

/**
 * Crea el motor cuando la escena está cerca y lo suelta cuando se aleja. `montar` arma la escena y devuelve su limpieza.
 * Errores de WebGL, de la carga o del contexto terminan en `fallo` (imagen fija).
 */
function useEscena(
  lienzo: RefObject<HTMLDivElement | null>, id: string,
  montar: (m: Motor, avisar: (e: unknown) => void, listo: () => void) => (() => void) | void,
  deps: unknown[], opciones: Parameters<typeof crearMotor>[3] = {},
) {
  const motor = useRef<Motor | null>(null);
  const cerca = useCerca(lienzo);
  const [listo, setListo] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!cerca || fallo) return;
    const el = lienzo.current!;
    if (!hayWebGL()) { setFallo('este navegador no tiene WebGL activado'); return; }
    let vivo = true, limpiar: (() => void) | void, m: Motor;
    const avisar = (e: unknown) => { if (vivo) setFallo(textoError(e)); };
    try {
      m = crearMotor(el, id, (dt, t) => cuadro.current(dt, t), { ...opciones, alFallar: avisar });
    } catch (e) { setFallo(`no se pudo crear el lienzo 3D: ${textoError(e)}`); return; }
    motor.current = m;
    try { limpiar = montar(m, avisar, () => vivo && setListo(true)); } catch (e) { avisar(e); }
    return () => { vivo = false; limpiar?.(); m.detener(); motor.current = null; setListo(false); cuadro.current = () => {}; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cerca, fallo, intento, ...deps]);
  const cuadro = useRef<(dt: number, t: number) => void>(() => {});
  const medida = useMedida(motor, listo);
  return {
    motor, cuadro, listo, fallo,
    medida: fallo ? ('fallo' as const) : medida,
    reintentar: () => { setFallo(null); setIntento(i => i + 1); },
  };
}

type Cuerpo = { maniqui: Maniqui; grupo: THREE.Group; mezclador: THREE.AnimationMixer | null; acciones: Map<string, THREE.AnimationAction> };

/** Pone un maniquí en la escena, de pie sobre el piso y centrado, con su mezclador de animaciones. */
async function ponerCuerpo(escena: THREE.Scene, archivo: string, x = 0): Promise<Cuerpo> {
  const gltf = await cargarModelo(archivo);
  const maniqui = prepararManiqui(gltf);
  const grupo = new THREE.Group();
  grupo.add(maniqui.modelo);
  maniqui.modelo.position.set(-maniqui.centro.x, -maniqui.base, -maniqui.centro.z);
  grupo.position.x = x;
  escena.add(grupo);
  const acciones = new Map<string, THREE.AnimationAction>();
  const mezclador = gltf.animations.length ? new THREE.AnimationMixer(maniqui.modelo) : null;
  if (mezclador) for (const a of gltf.animations) acciones.set(a.name, mezclador.clipAction(a));
  return { maniqui, grupo, mezclador, acciones };
}

function Chips<T extends string>({ nombre, valor, opciones, alCambiar }: { nombre: string; valor: T; opciones: [T, string][]; alCambiar: (v: T) => void }) {
  return (
    <div className="chips" role="radiogroup" aria-label={nombre}>
      {opciones.map(([v, t]) => (
        <label key={v} className="chip"><input type="radio" name={`lab-${nombre}`} checked={valor === v} onChange={() => alCambiar(v)} /><span>{t}</span></label>
      ))}
    </div>
  );
}

const SEXOS: [Sexo, string][] = [['female', 'Mujer'], ['male', 'Hombre']];
const ANIMADOS: [IdModelo, string][] = MODELOS.filter(m => m.anima).map(m => [m.id, m.nombre.replace(' (actual)', '')]);

// ─────────────────────────────── 0 · Comparar maniquíes ───────────────────────────────
const CUERPOS = { bajo: { cm: 158, kg: 50, t: '158 cm · 50 kg' }, medio: { cm: 170, kg: 68, t: '170 cm · 68 kg' }, alto: { cm: 184, kg: 112, t: '184 cm · 112 kg' } };
type IdCuerpo = keyof typeof CUERPOS;

function PruebaComparar() {
  const [sexo, setSexo] = useState<Sexo>('female');
  const [cuerpo, setCuerpo] = useState<IdCuerpo>('medio');
  const [clip, setClip] = useState<'Reposo' | 'Caminar'>('Reposo');
  const lienzo = useRef<HTMLDivElement>(null);
  const cuerpos = useRef<Cuerpo[]>([]);
  const valores = useRef({ cuerpo, clip });
  valores.current = { cuerpo, clip };

  const aplicar = () => {
    const { cm, kg } = CUERPOS[valores.current.cuerpo];
    for (const c of cuerpos.current) {
      aplicarPeso(c.maniqui, c.grupo, cm, kg);
      const nueva = c.acciones.get(valores.current.clip);
      c.acciones.forEach(a => a !== nueva && a.stop());
      nueva?.play();
    }
  };

  const e = useEscena(lienzo, 'comparar', (m, avisar, listo) => {
    m.camara.position.set(0, 1.25, 9.2);
    m.camara.lookAt(0, 1.0, 0);
    luces(m.escena, { alcance: 4.2 });
    let vivo = true;
    // Uno al lado del otro, separados 1,1 m: MakeHuman, Blender Studio, Mannequin y Superhero.
    Promise.all(MODELOS.map((mo, i) => ponerCuerpo(m.escena, mo.archivo[sexo], (i - 1.5) * 1.1))).then(lista => {
      if (!vivo) return;
      cuerpos.current = lista;
      e.cuadro.current = dt => lista.forEach(c => c.mezclador?.update(dt));
      aplicar();
      lista.forEach(c => c.mezclador?.update(0.3));
      m.pedirCuadro();
      listo();
    }, avisar);
    return () => { vivo = false; cuerpos.current = []; };
  }, [sexo], {
    fov: 26,
    // En pantallas angostas la cámara se aleja para que quepan los cuatro.
    alAjustar: aspecto => {
      const t = Math.tan(THREE.MathUtils.degToRad(13));
      const z = Math.max(7.4, 2.6 / (t * aspecto));
      e.motor.current?.camara.position.set(0, 1.1 + z * 0.02, z);
      e.motor.current?.camara.lookAt(0, 0.95, 0);
    },
  });

  useEffect(() => { aplicar(); e.motor.current?.pedirCuadro(); }, [cuerpo, clip]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Prueba id="lab-comparar" titulo={<>Elige el <em>maniquí</em></>} medida={e.medida}
      texto="Cuatro cuerpos con licencia libre, uno al lado del otro, con la misma estatura y el mismo peso. Blender Studio no tiene esqueleto: se queda quieto.">
      <div className="lab__controles">
        <Chips nombre="Sexo del maniquí" valor={sexo} opciones={SEXOS} alCambiar={setSexo} />
        <Chips nombre="Cuerpo" valor={cuerpo} opciones={Object.entries(CUERPOS).map(([k, v]) => [k as IdCuerpo, v.t])} alCambiar={setCuerpo} />
        <Chips nombre="Movimiento" valor={clip} opciones={[['Reposo', 'Reposo'], ['Caminar', 'Caminar']]} alCambiar={setClip} />
      </div>
      {e.fallo
        ? <Fija imagen="comparar.webp" alt="Los cuatro maniquíes de pie, lado a lado" detalle={e.fallo} reintentar={e.reintentar} />
        : <div ref={lienzo} className="lab__lienzo lab__lienzo--comparar" role="img" aria-label={`Cuatro maniquíes de ${CUERPOS[cuerpo].t}, ${clip.toLowerCase()}`} />}
      <ol className="lab__leyenda">
        {MODELOS.map(mo => (
          <li key={mo.id}>
            <strong>{mo.nombre}</strong>
            <small>{mo.fuente} · {mo.licencia} · {mo.kb} KB · {mo.anima ? 'con esqueleto' : 'sin esqueleto'}{mo.formas ? ' · formas de peso' : ''}</small>
          </li>
        ))}
      </ol>
    </Prueba>
  );
}

// ─────────────────────────────── 1 · Registro ───────────────────────────────
function PruebaRegistro() {
  const [id, setId] = useState<IdModelo>('makehuman');
  const [sexo, setSexo] = useState<Sexo>('female');
  const [cm, setCm] = useState(165);
  const [kg, setKg] = useState(65);
  const lienzo = useRef<HTMLDivElement>(null);
  const fijar = useRef<(cm: number, kg: number) => void>(() => {});
  const valores = useRef({ cm, kg });
  valores.current = { cm, kg };

  const e = useEscena(lienzo, 'registro', (m, avisar, listo) => {
    // Cámara fija con espacio hasta 230 cm: al cambiar la estatura, el maniquí crece dentro del cuadro.
    m.camara.position.set(0, 1.2, 4.7);
    m.camara.lookAt(0, 1.15, 0);
    luces(m.escena, { alcance: 1.6 });
    let vivo = true;
    ponerCuerpo(m.escena, modelo(id).archivo[sexo]).then(c => {
      if (!vivo) return;
      c.acciones.get('Reposo')?.play();
      e.cuadro.current = dt => c.mezclador?.update(dt);
      // Estatura: escala del cuerpo entero. Peso: forma del cuerpo o contorno, con suavidad y topes (sin juzgar).
      fijar.current = (estatura, peso) => { aplicarPeso(c.maniqui, c.grupo, estatura, peso); m.pedirCuadro(); };
      fijar.current(valores.current.cm, valores.current.kg);
      listo();
    }, avisar);
    return () => { vivo = false; fijar.current = () => {}; };
  }, [id, sexo]);

  useEffect(() => { fijar.current(cm, kg); }, [cm, kg]);

  return (
    <Prueba id="lab-registro" titulo={<>Registro: <em>tu cuerpo</em></>} medida={e.medida}
      texto="El maniquí acompaña a las reglas: la estatura cambia su alto y el peso, con suavidad, su forma.">
      <div className="lab__controles">
        <Chips nombre="Modelo del registro" valor={id} opciones={ANIMADOS} alCambiar={setId} />
        {id !== 'mannequin' && <Chips nombre="Maniquí del registro" valor={sexo} opciones={SEXOS} alCambiar={setSexo} />}
      </div>
      <div className="cuerpo lab__cuerpo">
        {e.fallo
          ? <Fija imagen="registro.webp" alt="Maniquí de pie junto a la regla de estatura" detalle={e.fallo} reintentar={e.reintentar} />
          : <div ref={lienzo} className="lab__lienzo lab__lienzo--registro" role="img" aria-label={`Maniquí de ${cm} cm y ${kg} kg`} />}
        <div className="cuerpo__estatura">
          <span className="campo__etiqueta">Estatura</span>
          <Regla vertical valor={cm} min={100} max={230} paso={1} cadaEtiqueta={10} unidad="cm" etiqueta="Estatura" alCambiar={setCm} />
        </div>
      </div>
      <div className="regla-campo">
        <span className="campo__etiqueta">Peso actual</span>
        <Regla valor={kg} min={25} max={350} paso={0.1} decimales={1} cadaEtiqueta={1} unidad="kg" etiqueta="Peso actual" alCambiar={setKg} />
      </div>
      <footer className="asistente__pie lab__pie">
        <button type="button" className="boton boton--borde"><Icono nombre="atras" tam={18} /> Atrás</button>
        <button type="button" className="boton boton--principal">Seguir <Icono nombre="flecha" tam={18} /></button>
      </footer>
    </Prueba>
  );
}

// ─────────────────────────────── 2 · Movimiento ───────────────────────────────
const CLIPS = ['Reposo', 'Caminar', 'Celebrar'] as const;

function PruebaMovimiento() {
  const [id, setId] = useState<IdModelo>('makehuman');
  const [clip, setClip] = useState<(typeof CLIPS)[number]>('Reposo');
  const [pausa, setPausa] = useState(false);
  const [lento, setLento] = useState(false);
  const lienzo = useRef<HTMLDivElement>(null);
  const cuerpo = useRef<Cuerpo | null>(null);
  const actual = useRef<string>('Reposo');
  const valores = useRef({ clip, pausa, lento });
  valores.current = { clip, pausa, lento };

  const e = useEscena(lienzo, 'movimiento', (m, avisar, listo) => {
    m.camara.position.set(0, 1.25, 4.6);
    luces(m.escena, { alcance: 1.8 });
    // Girar con el dedo o el mouse: solo alrededor del maniquí, sin zoom ni desplazamiento (skill threejs-interaction).
    const controles = new OrbitControls(m.camara, m.renderer.domElement);
    controles.target.set(0, 0.95, 0);
    controles.enableZoom = false; controles.enablePan = false; controles.enableDamping = !m.estatico;
    controles.minPolarAngle = controles.maxPolarAngle = 1.38;
    controles.addEventListener('change', () => m.pedirCuadro());
    controles.update();
    let vivo = true;
    ponerCuerpo(m.escena, modelo(id).archivo.female).then(c => {
      if (!vivo) return;
      cuerpo.current = c;
      actual.current = valores.current.clip;
      c.acciones.get(actual.current)?.play();
      if (c.mezclador) c.mezclador.timeScale = valores.current.pausa ? 0 : valores.current.lento ? 0.5 : 1;
      e.cuadro.current = dt => { c.mezclador?.update(dt); controles.update(); };
      c.mezclador?.update(0.4);
      m.pedirCuadro();
      listo();
    }, avisar);
    return () => { vivo = false; controles.dispose(); cuerpo.current = null; };
  }, [id]);

  // Cambio de animación con fundido corto (skill threejs-animation).
  useEffect(() => {
    const c = cuerpo.current;
    if (!e.listo || !c || actual.current === clip) return;
    const de = c.acciones.get(actual.current), a = c.acciones.get(clip);
    if (!a) return;
    a.reset().play();
    if (de) a.crossFadeFrom(de, e.motor.current?.estatico ? 0 : 0.35, false);
    actual.current = clip;
    if (e.motor.current?.estatico) { c.mezclador?.update(0.5); e.motor.current.pedirCuadro(); }
  }, [clip, e.listo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { const mx = cuerpo.current?.mezclador; if (mx) mx.timeScale = pausa ? 0 : lento ? 0.5 : 1; }, [pausa, lento, e.listo]);

  return (
    <Prueba id="lab-movimiento" titulo={<>Movimiento: <em>a tu ritmo</em></>} medida={e.medida}
      texto="Gíralo con el dedo. Pausa y cámara lenta para mirar el movimiento con calma.">
      <div className="lab__controles">
        <Chips nombre="Modelo del movimiento" valor={id} opciones={ANIMADOS} alCambiar={setId} />
      </div>
      {e.fallo
        ? <Fija imagen="movimiento.webp" alt="Maniquí a mitad de un paso de baile" detalle={e.fallo} reintentar={e.reintentar} />
        : <div ref={lienzo} className="lab__lienzo lab__lienzo--movimiento" role="img" aria-label={`Maniquí: ${clip.toLowerCase()}${pausa ? ', en pausa' : lento ? ', a media velocidad' : ''}`} />}
      <div className="lab__controles">
        <div className="chips" role="group" aria-label="Animación">
          {CLIPS.map(c => <button key={c} type="button" className="chip chip--boton" aria-pressed={clip === c} onClick={() => setClip(c)}>{c}</button>)}
        </div>
        <div className="chips" role="group" aria-label="Velocidad">
          <button type="button" className="chip chip--boton" aria-pressed={pausa} onClick={() => setPausa(p => !p)}>{pausa ? 'Seguir' : 'Pausa'}</button>
          <button type="button" className="chip chip--boton" aria-pressed={lento} onClick={() => setLento(l => !l)}>0,5×</button>
        </div>
      </div>
    </Prueba>
  );
}

// ─────────────────────────────── 3 · Anillos de Inicio ───────────────────────────────
function PruebaAnillos() {
  return (
    <section className="tarjeta lab__prueba" aria-labelledby="lab-anillos">
      <h2 id="lab-anillos" className="subtitulo">Inicio: anillos <em>entrelazados</em></h2>
      <p className="texto-suave">La energía de cada quien como un anillo con luz, sombra y profundidad. Lo hecho hoy brilla; lo que falta queda tenue. Es el mismo componente del selector «Anillos: plano / 3D» de Inicio.</p>
      <Anillos3D personas={[{ color: '#ff9aa8', avance: 0.68 }, { color: '#f2f0ee', avance: 0.42 }]} etiqueta="Dos anillos entrelazados: 68 % y 42 % de la energía del día" className="lab__lienzo lab__lienzo--anillos" />
    </section>
  );
}
