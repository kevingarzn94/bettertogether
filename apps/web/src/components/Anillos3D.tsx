import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { crearMotor, hayWebGL, luces } from '../lab3d/motor';

export interface Anillo3D { color: string; avance: number | null }

/**
 * Anillos de energía en 3D (prueba para Inicio, selector «Anillos: plano / 3D»): uno por persona, entrelazados como eslabones.
 * Cada anillo: la pista completa tenue y el arco de lo que lleva hoy, encima. Con «reducir movimiento», imagen quieta.
 * Si el navegador no puede con WebGL, avisa con `alFallar` para volver a los anillos planos.
 */
export function Anillos3D({ personas, etiqueta, className, alFallar }: { personas: Anillo3D[]; etiqueta: string; className?: string; alFallar?: (detalle: string) => void }) {
  const lienzo = useRef<HTMLDivElement>(null);
  const clave = personas.map(p => `${p.color}:${p.avance?.toFixed(3)}`).join('|');

  useEffect(() => {
    const el = lienzo.current!;
    if (!hayWebGL()) { alFallar?.('este navegador no tiene WebGL activado'); return; }
    const lista = personas.slice(0, 3);
    const grupo = new THREE.Group();
    const ancho = 2.3 + (lista.length - 1) * 1.24;
    let m: ReturnType<typeof crearMotor>;
    try {
      m = crearMotor(el, 'anillos', (_dt, t) => {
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
    const anillo = (color: string, avance: number | null, x: number, giro: number) => {
      const g = new THREE.Group();
      const c = new THREE.Color(color);
      const pista = new THREE.Mesh(new THREE.TorusGeometry(1, 0.11, 24, 120), new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.05, transparent: true, opacity: 0.28 }));
      pista.castShadow = true;
      g.add(pista);
      if (avance != null && avance > 0.005) {
        const arco = new THREE.Mesh(new THREE.TorusGeometry(1, 0.15, 32, 160, Math.PI * 2 * Math.min(1, avance)), new THREE.MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 0.1, emissive: c, emissiveIntensity: 0.12 }));
        arco.rotation.z = Math.PI / 2;
        arco.scale.x = -1;
        arco.castShadow = true;
        g.add(arco);
      }
      g.position.x = x;
      g.rotation.x = giro;
      return g;
    };
    // Entrelazados como eslabones: centros a 1,24 (menos que dos radios) y uno sí, uno no, inclinado sobre X.
    lista.forEach((p, i) => grupo.add(anillo(p.color, p.avance, (i - (lista.length - 1) / 2) * 1.24, i % 2 ? 1.15 : 0)));
    grupo.position.y = 1.15;
    m.escena.add(grupo);
    m.pedirCuadro();
    return () => m.detener();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  return <div ref={lienzo} className={className ?? 'anillos3d'} role="img" aria-label={etiqueta} />;
}
