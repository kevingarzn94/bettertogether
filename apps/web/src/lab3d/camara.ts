import * as THREE from 'three';
import type { Movimiento } from './movimientos';

/** Pone la cámara para que el movimiento completo quepa, mirando desde su mejor ángulo. */
export function encuadrar(c: THREE.PerspectiveCamera, m: Movimiento, giro = m.camara.giro) {
  const alto = m.camara.alto ?? (m.camara.centro ? 1.1 : 1.85), ancho = m.camara.ancho ?? 1.25;
  const centro = new THREE.Vector3(...(m.camara.centro ?? [0, alto * 0.47, 0]));
  const t = Math.tan(THREE.MathUtils.degToRad(c.fov / 2));
  const d = Math.max(alto / 2 / t, ancho / 2 / (t * c.aspect)) * 1.06 + 0.12;
  const a = THREE.MathUtils.degToRad(giro);
  c.position.set(centro.x + Math.sin(a) * d, centro.y + d * 0.16, centro.z + Math.cos(a) * d);
  c.lookAt(centro); c.updateProjectionMatrix();
  return centro;
}
