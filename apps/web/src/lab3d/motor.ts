import * as THREE from 'three';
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
/** ¿Hay WebGL? Si no, la escena muestra su imagen fija con un aviso en vez de quedar en blanco. */
export function hayWebGL(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export function crearMotor(contenedor: HTMLElement, id: string, cuadro: (dt: number, t: number) => void,
  { sombras = true, fov = 32, alAjustar, alFallar }: { sombras?: boolean; fov?: number; alAjustar?: (aspecto: number) => void; alFallar?: (detalle: string) => void } = {}): Motor {
  // En pantallas 3× (iPhone) se dibuja a 1,5×: el GPU del celular y la memoria lo agradecen y a esa densidad casi no se nota.
  const densa = devicePixelRatio >= 2.5;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, densa ? 1.5 : 2));
  // Si el sistema le quita el contexto WebGL (memoria, pestaña en segundo plano en iOS), se avisa en vez de quedar en blanco.
  let cerrando = false;
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!cerrando) alFallar?.('el navegador cerró el contexto WebGL (suele ser falta de memoria)'); });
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
      cerrando = true; cancelAnimationFrame(raf); reloj.dispose(); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', alPestana);
      escena.traverse(o => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach(x => x.dispose());
      });
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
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

/** Para el visor de ejercicios: luz fría de contorno, que separa la ropa oscura del fondo, y un piso que se desvanece. */
export function estudio(escena: THREE.Scene) {
  const borde = new THREE.DirectionalLight(0xc9d6ff, 1.5);
  borde.position.set(3, 3, -3.5);
  escena.add(borde);
  const piso = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy / 1.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vP; void main() { gl_FragColor = vec4(0.62, 0.58, 0.72, 0.2 * (1.0 - smoothstep(0.1, 1.0, length(vP))) * smoothstep(0.0, 70.0, gl_FragCoord.y)); }',
  }));
  piso.rotation.x = -Math.PI / 2; piso.position.y = -0.003; piso.renderOrder = -1;
  escena.add(piso);
}

/** Lo que el navegador ofrece, para el mensaje de error (sin datos personales). */
export function diagnostico(): string {
  let webgl = 'sin WebGL 2';
  try { if (document.createElement('canvas').getContext('webgl2')) webgl = 'WebGL 2'; } catch { /* sin WebGL */ }
  const wasm = typeof WebAssembly === 'object' ? 'WebAssembly' : 'sin WebAssembly';
  return `${webgl} · ${wasm} · pantalla ${devicePixelRatio}×`;
}
