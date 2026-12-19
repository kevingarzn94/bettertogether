import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { reducirMovimiento } from '../lib/motion';

/** Cuadros por segundo de cada escena del laboratorio (también en window.__fps para medirlos desde las pruebas). */
export interface Medida { prom: number; min: number; segundos: number }
declare global { interface Window { __fps?: Record<string, Medida> } }

export interface Motor {
  renderer: THREE.WebGLRenderer;
  escena: THREE.Scene;
  camara: THREE.PerspectiveCamera;
  /** Con movimiento reducido no hay bucle: se dibuja un cuadro cuando algo cambia. */
  pedirCuadro: () => void;
  estatico: boolean;
  medida: () => Medida;
  detener: () => void;
}

/**
 * Renderizador, cámara y bucle de una escena (skill threejs-fundamentals / performance):
 * resolución máxima 2×, pausa fuera de pantalla (IntersectionObserver) y con la pestaña oculta,
 * imagen fija con «reducir movimiento» y medidor de cuadros por segundo.
 */
export function crearMotor(contenedor: HTMLElement, id: string, cuadro: (dt: number, t: number) => void,
  { sombras = true, fov = 32, alAjustar }: { sombras?: boolean; fov?: number; alAjustar?: (aspecto: number) => void } = {}): Motor {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = sombras;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  contenedor.appendChild(renderer.domElement);
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(fov, 1, 0.1, 50);
  const estatico = reducirMovimiento();

  const ajustar = () => {
    const { clientWidth: w, clientHeight: h } = contenedor;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    alAjustar?.(camara.aspect);
    camara.updateProjectionMatrix();
    dibujar();
  };

  // Medidor: cuadros contados por segundo, últimos 10 segundos.
  const porSegundo: number[] = [];
  let cuenta = 0, inicioSegundo = 0;
  const medida = (): Medida => {
    const v = porSegundo.slice(-10);
    return v.length ? { prom: Math.round(v.reduce((a, b) => a + b, 0) / v.length), min: Math.min(...v), segundos: v.length } : { prom: 0, min: 0, segundos: 0 };
  };

  const reloj = new THREE.Timer();
  let raf = 0, visible = false, pestana = !document.hidden, dibujando = false;
  const dibujar = () => renderer.render(escena, camara);
  const bucle = (t: number) => {
    raf = requestAnimationFrame(bucle);
    reloj.update(t);
    const dt = Math.min(reloj.getDelta(), 1 / 20);
    dibujando = true;
    cuadro(dt, reloj.getElapsed());
    dibujando = false;
    dibujar();
    if (!inicioSegundo) inicioSegundo = t;
    cuenta++;
    if (t - inicioSegundo >= 1000) {
      porSegundo.push(Math.round((cuenta * 1000) / (t - inicioSegundo)));
      if (porSegundo.length > 60) porSegundo.shift();
      cuenta = 0; inicioSegundo = t;
      (window.__fps ??= {})[id] = medida();
    }
  };
  const actualizar = () => {
    const correr = visible && pestana && !estatico;
    if (correr && !raf) { reloj.reset(); inicioSegundo = 0; cuenta = 0; raf = requestAnimationFrame(bucle); }
    if (!correr && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; actualizar(); }, { threshold: 0.05 });
  io.observe(contenedor);
  const alPestana = () => { pestana = !document.hidden; actualizar(); };
  document.addEventListener('visibilitychange', alPestana);
  const ro = new ResizeObserver(ajustar);
  ro.observe(contenedor);

  return {
    renderer, escena, camara, estatico, medida,
    // Sin bucle (pausa o movimiento reducido): un cuadro suelto. Se ignora si llega desde dentro de un cuadro
    // (p. ej. OrbitControls avisa «change» al actualizarse), para no entrar en un ciclo.
    pedirCuadro: () => { if (raf || dibujando) return; dibujando = true; cuadro(0, reloj.getElapsed()); dibujando = false; dibujar(); },
    detener: () => {
      cancelAnimationFrame(raf); reloj.dispose(); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', alPestana);
      escena.traverse(o => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach(x => x.dispose());
      });
      renderer.dispose(); renderer.domElement.remove();
      if (window.__fps) delete window.__fps[id];
    },
  };
}

/** Luz de estudio suave y piso que solo recibe la sombra (skill threejs-lighting). */
export function luces(escena: THREE.Scene, { alcance = 2.5 } = {}) {
  escena.add(new THREE.HemisphereLight(0xfff4f2, 0x2a2030, 1.4));
  const sol = new THREE.DirectionalLight(0xffffff, 2.4);
  sol.position.set(2.5, 5, 3.5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.camera.left = sol.shadow.camera.bottom = -alcance;
  sol.shadow.camera.right = sol.shadow.camera.top = alcance;
  sol.shadow.camera.near = 0.5; sol.shadow.camera.far = 14;
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02;
  escena.add(sol);
  const contra = new THREE.DirectionalLight(0xff9aa8, 1.1);
  contra.position.set(-3, 2.5, -3);
  escena.add(contra);
  const piso = new THREE.Mesh(new THREE.CircleGeometry(alcance * 1.2, 48), new THREE.ShadowMaterial({ opacity: 0.35 }));
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  escena.add(piso);
  return { sol, piso };
}

const cache = new Map<string, Promise<GLTF>>();
/** glTF comprimido con meshopt (skill threejs-loaders). Se clona por escena con SkeletonUtils. */
export function cargarModelo(archivo: string): Promise<GLTF> {
  if (!cache.has(archivo)) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    cache.set(archivo, loader.loadAsync(`${import.meta.env.BASE_URL}3d/${archivo}`));
  }
  return cache.get(archivo)!;
}
