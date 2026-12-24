import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { crearMotor, hayWebGL, luces, type Motor } from '../lab3d/motor';
import { reducirMovimiento } from '../lib/motion';

export interface Anillo3D { color: string; avance: number | null }

const RADIO = 1, GROSOR = 0.15, TRAMOS = 360, LADOS = 24, SEGUNDOS = 1.4;

/** Vuelta completa que empieza arriba y avanza como el reloj. */
class Vuelta extends THREE.Curve<THREE.Vector3> {
  constructor() { super(); }
  override getPoint(t: number, destino = new THREE.Vector3()) {
    const a = Math.PI / 2 - Math.PI * 2 * t;
    return destino.set(Math.cos(a) * RADIO, Math.sin(a) * RADIO, 0);
  }
}

interface Relleno { arco: THREE.Mesh; inicio: THREE.Mesh; punta: THREE.Mesh; desde: number; actual: number; meta: number; tiempo: number }

/** Muestra el relleno hasta `a` (0–1), con las dos puntas redondeadas. */
function mostrar(f: Relleno, a: number) {
  f.actual = a;
  const n = Math.round(a * TRAMOS);
  f.arco.visible = f.inicio.visible = f.punta.visible = n > 1;
  f.arco.geometry.setDrawRange(0, n * LADOS * 6);
  const g = Math.PI / 2 - (Math.PI * 2 * n) / TRAMOS;
  f.punta.position.set(Math.cos(g) * RADIO, Math.sin(g) * RADIO, 0);
}

const metaDe = (avance: number | null) => Math.min(1, Math.max(0, avance ?? 0));

/**
 * Anillos de energía en 3D (prueba para Inicio, junto a los planos): uno por persona, entrelazados como eslabones.
 * Cada anillo: la vuelta completa y sólida en un tono apagado, y encima lo que lleva hoy, que se llena al cargar y al cambiar.
 * Con «reducir movimiento», imagen quieta.
 * Si el navegador no puede con WebGL, avisa con `alFallar` para volver a los anillos planos.
 */
export function Anillos3D({ personas, etiqueta, className, alFallar }: { personas: Anillo3D[]; etiqueta: string; className?: string; alFallar?: (detalle: string) => void }) {
  const lienzo = useRef<HTMLDivElement>(null);
  const motor = useRef<Motor | null>(null);
  const rellenos = useRef<Relleno[]>([]);
  const clave = personas.map(p => p.color).join('|');
  const avances = personas.map(p => metaDe(p.avance).toFixed(3)).join('|');

  useEffect(() => {
    const el = lienzo.current!;
    if (!hayWebGL()) { alFallar?.('este navegador no tiene WebGL activado'); return; }
    const lista = personas.slice(0, 3);
    const quieto = reducirMovimiento();
    const grupo = new THREE.Group();
    const ancho = 2.3 + (lista.length - 1) * 1.24;
    let m: ReturnType<typeof crearMotor>;
    try {
      m = crearMotor(el, 'anillos', (dt, t) => {
        for (const f of rellenos.current) {
          if (f.actual === f.meta) continue;
          f.tiempo = quieto ? SEGUNDOS : Math.min(SEGUNDOS, f.tiempo + dt);
          const k = 1 - (1 - f.tiempo / SEGUNDOS) ** 3;
          mostrar(f, f.tiempo >= SEGUNDOS ? f.meta : f.desde + (f.meta - f.desde) * k);
        }
        grupo.rotation.y = Math.sin(t * 0.5) * 0.35;
        grupo.rotation.x = -0.25 + Math.sin(t * 0.37) * 0.06;
        grupo.position.y = 1.15 + Math.sin(t * 0.8) * 0.04;
      }, {
        fov: 30,
        alFallar,
        // Que los anillos quepan también en un lienzo angosto: la cámara se aleja según el aspecto.
        alAjustar: aspecto => {
          const t = Math.tan(THREE.MathUtils.degToRad(15));
          const z = Math.max(lista.length === 1 ? 4.6 : 6.4, (ancho / 2 + 0.25) / (t * aspecto), 1.45 / t);
          m.camara.position.set(0, 1.1 + z * 0.06, z);
          m.camara.lookAt(0, 1.1, 0);
          m.escena.fog = new THREE.Fog(0x141216, z - 0.4, z + 4.6);
        },
      });
    } catch (e) { alFallar?.(e instanceof Error ? e.message : String(e)); return; }
    luces(m.escena, { alcance: 2.6 });
    const vuelta = new Vuelta();
    rellenos.current = [];
    const anillo = (color: string, avance: number | null, x: number, giro: number) => {
      const g = new THREE.Group();
      const c = new THREE.Color(color);
      const pista = new THREE.Mesh(new THREE.TorusGeometry(RADIO, 0.11, 24, 160), new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color('#2b2731'), 0.93), roughness: 0.6, metalness: 0.05 }));
      pista.castShadow = true;
      const lleno = new THREE.MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 0.1, emissive: c, emissiveIntensity: 0.18 });
      const arco = new THREE.Mesh(new THREE.TubeGeometry(vuelta, TRAMOS, GROSOR, LADOS), lleno);
      arco.castShadow = true;
      const bola = new THREE.SphereGeometry(GROSOR, LADOS, 16);
      const inicio = new THREE.Mesh(bola, lleno), punta = new THREE.Mesh(bola, lleno);
      inicio.position.set(0, RADIO, 0);
      g.add(pista, arco, inicio, punta);
      const f: Relleno = { arco, inicio, punta, desde: 0, actual: 0, meta: metaDe(avance), tiempo: 0 };
      mostrar(f, 0);
      rellenos.current.push(f);
      g.position.x = x;
      g.rotation.x = giro;
      return g;
    };
    // Entrelazados como eslabones: centros a 1,24 (menos que dos radios) y uno sí, uno no, inclinado sobre X.
    lista.forEach((p, i) => grupo.add(anillo(p.color, p.avance, (i - (lista.length - 1) / 2) * 1.24, i % 2 ? 1.15 : 0)));
    grupo.position.y = 1.15;
    m.escena.add(grupo);
    motor.current = m;
    m.pedirCuadro();
    return () => { motor.current = null; rellenos.current = []; m.detener(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  // Cambió lo que lleva alguien: el relleno va de donde está a su nuevo valor, sin rehacer la escena.
  useEffect(() => {
    rellenos.current.forEach((f, i) => {
      const meta = metaDe(personas[i]?.avance ?? null);
      if (meta !== f.meta) Object.assign(f, { desde: f.actual, meta, tiempo: 0 });
    });
    motor.current?.pedirCuadro();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avances]);

  return <div ref={lienzo} className={className ?? 'anillos3d'} role="img" aria-label={etiqueta} />;
}
