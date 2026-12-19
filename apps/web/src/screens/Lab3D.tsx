import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { clone as clonarEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { cargarModelo, crearMotor, luces, type Medida, type Motor } from '../lab3d/motor';
import { Regla } from '../components/Regla';
import { Icono } from '../components/Icono';

/**
 * Laboratorio 3D (#/lab-3d, sin enlace en el menú): pruebas antes de integrar personajes.
 * Maniquí de Universal Base Characters y animaciones de Universal Animation Library, de Quaternius (CC0): docs/creditos-3d.md.
 */
export default function Lab3D() {
  return (
    <div className="lab">
      <header className="lab__cabeza">
        <a className="boton boton--borde boton--chico" href="#/"><Icono nombre="atras" tam={18} /> Inicio</a>
        <p className="eyebrow">Página de pruebas · no está en el menú</p>
        <h1 className="titulo">Laboratorio <em>3D</em></h1>
        <p className="lead">Tres pruebas antes de llevar personajes a la app. Cada escena se pausa cuando no está en pantalla.</p>
      </header>
      <PruebaRegistro />
      <PruebaMovimiento />
      <PruebaAnillos />
      <p className="nota lab__creditos">Maniquí y animaciones: Quaternius (Universal Base Characters y Universal Animation Library), licencia CC0.</p>
    </div>
  );
}

function Prueba({ id, titulo, texto, medida, children }: { id: string; titulo: ReactNode; texto: string; medida: Medida | null; children: ReactNode }) {
  return (
    <section className="tarjeta lab__prueba" aria-labelledby={id}>
      <div className="tarjeta__titulo-fila">
        <h2 id={id} className="subtitulo">{titulo}</h2>
        <output className="lab__fps" aria-live="off">{medida ? (medida.segundos ? `${medida.prom} fps · mín ${medida.min}` : 'imagen fija') : 'cargando…'}</output>
      </div>
      <p className="texto-suave">{texto}</p>
      {children}
    </section>
  );
}

/** Lee la medida del motor una vez por segundo para mostrarla. */
function useMedida(motor: React.RefObject<Motor | null>, listo: boolean) {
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

/** Prepara una copia del maniquí: sombras y su alto en reposo (metros). */
function maniqui(escena: THREE.Object3D) {
  const modelo = clonarEsqueleto(escena);
  modelo.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const caja = new THREE.Box3().setFromObject(modelo, true);
  return { modelo, alto: caja.max.y - caja.min.y, base: caja.min.y };
}

// ─────────────────────────────── 1 · Registro ───────────────────────────────
type Sexo = 'female' | 'male';
const ARCHIVO: Record<Sexo, string> = { female: 'maniqui-f.glb', male: 'maniqui-m.glb' };

function PruebaRegistro() {
  const [sexo, setSexo] = useState<Sexo>('female');
  const [cm, setCm] = useState(165);
  const [kg, setKg] = useState(65);
  const lienzo = useRef<HTMLDivElement>(null);
  const motor = useRef<Motor | null>(null);
  const fijar = useRef<(cm: number, kg: number) => void>(() => {});
  const [listo, setListo] = useState(false);
  const medida = useMedida(motor, listo);
  const valores = useRef({ cm, kg });
  valores.current = { cm, kg };

  useEffect(() => {
    const el = lienzo.current!;
    let vivo = true, mezclador: THREE.AnimationMixer | null = null;
    const m = crearMotor(el, 'registro', dt => mezclador?.update(dt));
    motor.current = m;
    // Cámara fija con espacio hasta 230 cm: al cambiar la estatura, el maniquí crece dentro del cuadro.
    m.camara.position.set(0, 1.2, 4.7);
    m.camara.lookAt(0, 1.15, 0);
    luces(m.escena, { alcance: 1.6 });
    cargarModelo(ARCHIVO[sexo]).then(gltf => {
      if (!vivo) return;
      const { modelo, alto, base } = maniqui(gltf.scene);
      const grupo = new THREE.Group();
      grupo.add(modelo);
      modelo.position.y = -base;
      m.escena.add(grupo);
      mezclador = new THREE.AnimationMixer(modelo);
      const reposo = gltf.animations.find(a => a.name === 'Reposo');
      if (reposo) mezclador.clipAction(reposo).play();
      // Estatura: escala del cuerpo entero. Peso: un ensanche suave y uniforme del contorno, con tope (sin exagerar ni juzgar).
      fijar.current = (estatura, peso) => {
        const s = estatura / 100 / alto;
        const imc = peso / (estatura / 100) ** 2;
        const contorno = THREE.MathUtils.clamp(1 + (imc - 22) * 0.016, 0.9, 1.18);
        grupo.scale.set(s * contorno, s, s * contorno);
        m.pedirCuadro();
      };
      fijar.current(valores.current.cm, valores.current.kg);
      setListo(true);
    });
    return () => { vivo = false; m.detener(); motor.current = null; setListo(false); };
  }, [sexo]);

  useEffect(() => { fijar.current(cm, kg); }, [cm, kg]);

  return (
    <Prueba id="lab-registro" titulo={<>Registro: <em>tu cuerpo</em></>} medida={medida}
      texto="El maniquí acompaña a las reglas: la estatura cambia su alto y el peso, con suavidad, su contorno.">
      <div className="chips" role="radiogroup" aria-label="Maniquí">
        {(['female', 'male'] as Sexo[]).map(s => (
          <label key={s} className="chip"><input type="radio" name="lab-sexo" checked={sexo === s} onChange={() => setSexo(s)} /><span>{s === 'female' ? 'Mujer' : 'Hombre'}</span></label>
        ))}
      </div>
      <div className="cuerpo lab__cuerpo">
        <div ref={lienzo} className="lab__lienzo lab__lienzo--registro" role="img" aria-label={`Maniquí de ${cm} cm y ${kg} kg`} />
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
  const lienzo = useRef<HTMLDivElement>(null);
  const motor = useRef<Motor | null>(null);
  const [clip, setClip] = useState<(typeof CLIPS)[number]>('Reposo');
  const [pausa, setPausa] = useState(false);
  const [lento, setLento] = useState(false);
  const [listo, setListo] = useState(false);
  const medida = useMedida(motor, listo);
  const acciones = useRef<Map<string, THREE.AnimationAction>>(new Map());
  const mezclador = useRef<THREE.AnimationMixer | null>(null);
  const actual = useRef<string>('Reposo');

  useEffect(() => {
    const el = lienzo.current!;
    let vivo = true, controles: OrbitControls | null = null;
    const m = crearMotor(el, 'movimiento', dt => { mezclador.current?.update(dt); controles?.update(); });
    motor.current = m;
    m.camara.position.set(0, 1.25, 4.6);
    luces(m.escena, { alcance: 1.8 });
    // Girar con el dedo o el mouse: solo alrededor del maniquí, sin zoom ni desplazamiento (skill threejs-interaction).
    controles = new OrbitControls(m.camara, m.renderer.domElement);
    controles.target.set(0, 0.95, 0);
    controles.enableZoom = false; controles.enablePan = false; controles.enableDamping = !m.estatico;
    controles.minPolarAngle = controles.maxPolarAngle = 1.38;
    controles.addEventListener('change', () => m.pedirCuadro());
    controles.update();
    cargarModelo('maniqui-f.glb').then(gltf => {
      if (!vivo) return;
      const { modelo, base } = maniqui(gltf.scene);
      modelo.position.y = -base;
      m.escena.add(modelo);
      const mx = new THREE.AnimationMixer(modelo);
      mezclador.current = mx;
      for (const a of gltf.animations) acciones.current.set(a.name, mx.clipAction(a));
      acciones.current.get('Reposo')?.play();
      mx.update(0.4);
      m.pedirCuadro();
      setListo(true);
    });
    return () => { vivo = false; controles?.dispose(); m.detener(); motor.current = null; acciones.current.clear(); mezclador.current = null; setListo(false); };
  }, []);

  // Cambio de animación con fundido corto (skill threejs-animation).
  useEffect(() => {
    if (!listo || actual.current === clip) return;
    const de = acciones.current.get(actual.current), a = acciones.current.get(clip);
    if (!a) return;
    a.reset().play();
    if (de) a.crossFadeFrom(de, motor.current?.estatico ? 0 : 0.35, false);
    actual.current = clip;
    if (motor.current?.estatico) { mezclador.current?.update(0.5); motor.current.pedirCuadro(); }
  }, [clip, listo]);

  useEffect(() => { if (mezclador.current) mezclador.current.timeScale = pausa ? 0 : lento ? 0.5 : 1; }, [pausa, lento, listo]);

  return (
    <Prueba id="lab-movimiento" titulo={<>Movimiento: <em>a tu ritmo</em></>} medida={medida}
      texto="Gíralo con el dedo. Pausa y cámara lenta para mirar el movimiento con calma.">
      <div ref={lienzo} className="lab__lienzo lab__lienzo--movimiento" role="img" aria-label={`Maniquí: ${clip.toLowerCase()}${pausa ? ', en pausa' : lento ? ', a media velocidad' : ''}`} />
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
  const lienzo = useRef<HTMLDivElement>(null);
  const motor = useRef<Motor | null>(null);
  const [listo, setListo] = useState(false);
  const medida = useMedida(motor, listo);

  useEffect(() => {
    const el = lienzo.current!;
    const grupo = new THREE.Group();
    const m = crearMotor(el, 'anillos', (_dt, t) => {
      grupo.rotation.y = Math.sin(t * 0.5) * 0.35;
      grupo.rotation.x = -0.25 + Math.sin(t * 0.37) * 0.06;
      grupo.position.y = 1.15 + Math.sin(t * 0.8) * 0.04;
    }, {
      fov: 30,
      // Que los dos anillos (≈ 4 de ancho) quepan también en un lienzo angosto: la cámara se aleja según el aspecto.
      alAjustar: aspecto => {
        const t = Math.tan(THREE.MathUtils.degToRad(15));
        const z = Math.max(6.4, 2.15 / (t * aspecto));
        m.camara.position.set(0, 1.1 + z * 0.06, z);
        m.camara.lookAt(0, 1.1, 0);
        m.escena.fog = new THREE.Fog(0x141216, z - 0.4, z + 4.6);
      },
    });
    motor.current = m;
    luces(m.escena, { alcance: 2.6 });
    // Cada anillo: la pista completa tenue y el arco de lo que lleva hoy, encima (como en Inicio).
    const anillo = (color: number, avance: number, x: number, giro: number) => {
      const g = new THREE.Group();
      const pista = new THREE.Mesh(new THREE.TorusGeometry(1, 0.11, 24, 120), new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, transparent: true, opacity: 0.28 }));
      const arco = new THREE.Mesh(new THREE.TorusGeometry(1, 0.15, 32, 160, Math.PI * 2 * avance), new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.1, emissive: color, emissiveIntensity: 0.12 }));
      arco.rotation.z = Math.PI / 2;
      arco.scale.x = -1;
      for (const o of [pista, arco]) { o.castShadow = true; g.add(o); }
      g.position.x = x;
      g.rotation.x = giro;
      return g;
    };
    // Entrelazados como eslabones: centros a 1,24 de distancia (menos que dos radios) y el segundo inclinado sobre X,
    // así cruza el plano del primero una vez por dentro del aro y otra por fuera.
    grupo.add(anillo(0xff9aa8, 0.68, -0.62, 0), anillo(0xf2f0ee, 0.42, 0.62, 1.15));
    grupo.position.y = 1.15;
    m.escena.add(grupo);
    m.pedirCuadro();
    setListo(true);
    return () => { m.detener(); motor.current = null; setListo(false); };
  }, []);

  return (
    <Prueba id="lab-anillos" titulo={<>Inicio: anillos <em>entrelazados</em></>} medida={medida}
      texto="La energía de cada quien como un anillo con luz, sombra y profundidad. Lo hecho hoy brilla; lo que falta queda tenue.">
      <div ref={lienzo} className="lab__lienzo lab__lienzo--anillos" role="img" aria-label="Dos anillos entrelazados: 68 % y 42 % de la energía del día" />
    </Prueba>
  );
}
