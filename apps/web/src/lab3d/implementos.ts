import * as THREE from 'three';
import type { Esqueleto } from './esqueleto';
import type { Equipo } from './movimientos';

/** Implementos de cada ejercicio, con formas simples. Los que se agarran siguen a las manos en cada cuadro. */
export function crearImplementos(lista: readonly Equipo[], e: Esqueleto): { grupo: THREE.Group; seguir: (t: number) => void } {
  const grupo = new THREE.Group();
  const k = e.k;
  grupo.scale.setScalar(k);
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9b6bf, roughness: 0.35, metalness: 0.75 });
  const oscuro = new THREE.MeshStandardMaterial({ color: 0x3a3642, roughness: 0.7 });
  const gris = new THREE.MeshStandardMaterial({ color: 0x8d879a, roughness: 0.55, metalness: 0.2 });
  const cojin = new THREE.MeshStandardMaterial({ color: 0x4b4556, roughness: 0.85 });
  const lima = new THREE.MeshStandardMaterial({ color: 0xc4e64a, roughness: 0.5 });
  const seguidores: ((t: number) => void)[] = [];
  const malla = (g: THREE.BufferGeometry, m: THREE.Material, p?: [number, number, number], en: THREE.Object3D = grupo) => {
    const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; if (p) x.position.set(...p); en.add(x); return x;
  };
  const caja = (w: number, h: number, d: number, m: THREE.Material, p: [number, number, number], en?: THREE.Object3D) => malla(new THREE.BoxGeometry(w, h, d), m, p, en);
  const cil = (r: number, l: number, m: THREE.Material, p?: [number, number, number], en?: THREE.Object3D, lados = 20) => malla(new THREE.CylinderGeometry(r, r, l, lados), m, p, en);
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

  /** Centro del puño y eje de lo que se agarra (en metros del modelo de referencia). */
  const agarre = (l: 'l' | 'r') => {
    const s = l === 'l' ? 1 : -1;
    const mano = e.punto(`hand_${l}`), nudillo = e.punto(`middle_01_${l}`);
    const dedos = nudillo.clone().sub(mano).normalize();
    const eje = e.punto(`index_01_${l}`).clone().sub(e.punto(`pinky_01_${l}`)).normalize();
    const palma = dedos.clone().cross(eje).multiplyScalar(s).normalize();
    return { p: nudillo.clone().addScaledVector(palma, 0.03 * k).divideScalar(k), eje, dedos };
  };
  const entreAgarres = () => { const a = agarre('l'), b = agarre('r'); return { c: a.p.clone().add(b.p).multiplyScalar(0.5), d: a.p.clone().sub(b.p).normalize(), a, b }; };
  /** Tubo que une dos puntos y se estira con ellos. */
  const cuerda = (r: number, m: THREE.Material) => {
    const t = cil(r, 1, m, undefined, undefined, 8);
    return (a: THREE.Vector3, b: THREE.Vector3) => { const d = b.clone().sub(a); t.position.copy(a).addScaledVector(d, 0.5); t.scale.set(1, d.length(), 1); t.quaternion.setFromUnitVectors(Y, d.normalize()); };
  };
  const mancuerna = () => {
    const g = new THREE.Group();
    const barra = cil(0.014, 0.16, metal, undefined, g); barra.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { const c = cil(0.05, 0.06, gris, [s * 0.088, 0, 0], g, 6); c.rotation.z = Math.PI / 2; }
    grupo.add(g); return g;
  };

  for (const q of lista) {
    if (q.t === 'mancuernas') {
      const m = { l: mancuerna(), r: mancuerna() };
      seguidores.push(() => { for (const l of ['l', 'r'] as const) { const a = agarre(l); m[l].position.copy(a.p); m[l].quaternion.setFromUnitVectors(X, a.eje); } });
    } else if (q.t === 'copa') {
      const m = mancuerna(); m.scale.setScalar(1.25);
      seguidores.push(() => { const { c, a, b } = entreAgarres(), d = a.dedos.clone().add(b.dedos).normalize(); m.position.copy(c).addScaledVector(d, -0.055); m.quaternion.setFromUnitVectors(X, d);/* las manos sostienen el disco de arriba */ });
    } else if (q.t === 'mochila') {
      const g = new THREE.Group(); grupo.add(g);
      caja(0.27, 0.34, 0.15, lima, [0, -0.24, 0], g); caja(0.2, 0.16, 0.05, oscuro, [0, -0.3, 0.09], g);
      for (const s of [-1, 1]) caja(0.025, 0.09, 0.03, oscuro, [s * 0.08, -0.035, 0], g);
      seguidores.push(() => g.position.copy(entreAgarres().c));
    } else if (q.t === 'barra') {
      const g = new THREE.Group(); grupo.add(g);
      const b = cil(0.014, q.corta ?? 1.5, metal, undefined, g); b.rotation.z = Math.PI / 2;
      if (!q.corta) for (const s of [-1, 1]) { for (const [x, r] of [[0.6, 0.2], [0.645, 0.15]]) { const d = cil(r, 0.035, r > 0.18 ? oscuro : lima, [s * x, 0, 0], g, 36); d.rotation.z = Math.PI / 2; } }
      seguidores.push(() => {
        if (q.en === 'manos') { const { c, d } = entreAgarres(); g.position.copy(c); g.quaternion.setFromUnitVectors(X, d); }
        else if (q.en === 'espalda') g.position.copy(entreAgarres().c);
        else g.position.copy(e.punto('pelvis')).divideScalar(k).add(new THREE.Vector3(0, 0.035, 0.135).applyQuaternion(e.giroDe('pelvis')));
      });
    } else if (q.t === 'banco') {
      const w = q.ancho ?? 0.28;
      caja(w, 0.07, q.largo, cojin, [q.p[0], q.alto - 0.035, q.p[2]]);
      for (const s of [-1, 1]) for (const f of [-1, 1]) caja(0.035, q.alto - 0.07, 0.035, metal, [q.p[0] + s * (w / 2 - 0.04), (q.alto - 0.07) / 2, q.p[2] + f * (q.largo / 2 - 0.06)]);
    } else if (q.t === 'cajon') {
      caja(0.6, q.alto, 0.36, oscuro, [q.p[0], q.alto / 2, q.p[2]]); caja(0.6, 0.012, 0.36, lima, [q.p[0], q.alto + 0.001, q.p[2]]);
    } else if (q.t === 'barraFija') {
      const b = cil(0.016, 1.3, metal, [0, q.y, q.z ?? 0]); b.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) cil(0.024, q.y, oscuro, [s * 0.65, q.y / 2, q.z ?? 0]);
    } else if (q.t === 'polea') {
      const fin = new THREE.Vector3(...q.p), poner = cuerda(0.005, metal);
      const atras = q.p[2] + 0.1;
      caja(0.1, Math.max(q.p[1] + 0.12, 1.1), 0.06, oscuro, [0, Math.max(q.p[1] + 0.12, 1.1) / 2, q.p[1] > 1.5 ? atras + 0.5 : atras]);
      if (q.p[1] > 1.5) caja(0.06, 0.05, 0.64, oscuro, [0, q.p[1] + 0.06, atras + 0.2]);
      const r = cil(0.045, 0.03, metal, q.p); r.rotation.z = Math.PI / 2;
      seguidores.push(() => poner(entreAgarres().c, fin));
    } else if (q.t === 'colchoneta') {
      const l = q.largo ?? 1.7; caja(q.x ? l : 0.62, 0.016, q.x ? 0.62 : l, cojin, [0, 0.008, q.x ? 0 : q.z ?? 0]);
    } else if (q.t === 'prensa') {
      const esp = caja(0.42, 0.08, 0.72, cojin, [0, 0.52, -0.66]); esp.rotation.x = 0.82;
      const as = caja(0.42, 0.08, 0.3, cojin, [0, 0.19, -0.18]); as.rotation.x = -0.2;
      const placa = caja(0.52, 0.34, 0.035, metal, [0, 0, 0]);
      for (const s of [-1, 1]) { const r = cil(0.018, 1.25, oscuro, [s * 0.3, 0.62, 0.24]); r.rotation.x = 0.74; cil(0.014, 0.16, metal, [s * 0.27, 0.28, -0.27]); }
      seguidores.push(() => { const p = e.punto('foot_l').clone().add(e.punto('foot_r')).multiplyScalar(0.5 / k), n = new THREE.Vector3(0, -1, 0).applyQuaternion(e.giroDe('foot_l')); placa.position.copy(p).addScaledVector(n, 0.095).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(e.giroDe('foot_l')), 0.05); placa.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); });
    } else if (q.t === 'apoyaPies') {
      const placa = caja(0.5, 0.26, 0.03, metal, [0, 0, 0]);
      seguidores.push(() => {
        const g = e.giroDe('foot_l'), n = new THREE.Vector3(0, -1, 0).applyQuaternion(g), p = e.punto('foot_l').clone().add(e.punto('foot_r')).multiplyScalar(0.5 / k);
        placa.position.copy(p).addScaledVector(n, 0.092).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(g), 0.05); placa.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      });
      for (const s of [-1, 1]) caja(0.04, 0.2, 0.04, oscuro, [s * 0.2, 0.1, 0.72]);
    } else if (q.t === 'bici') {
      const tubo = (a: [number, number, number], b: [number, number, number], r = 0.02) => { const f = cuerda(r, oscuro); f(new THREE.Vector3(...a), new THREE.Vector3(...b)); };
      tubo([0, 0.33, 0.2], [0, 0.78, -0.1]); tubo([0, 0.33, 0.2], [0, 0.9, 0.52]); tubo([0, 0.33, 0.2], [0, 0.05, -0.25]); tubo([0, 0.33, 0.2], [0, 0.05, 0.75]); tubo([0, 0.9, 0.52], [0, 1.04, 0.6]);
      caja(0.17, 0.05, 0.26, cojin, [0, 0.81, -0.11]);
      const man = cil(0.014, 0.46, metal, [0, 1.06, 0.61]); man.rotation.z = Math.PI / 2;
      const rueda = cil(0.24, 0.03, lima, [0, 0.33, 0.62], undefined, 40); rueda.rotation.z = Math.PI / 2;
      for (const z of [-0.25, 0.75]) caja(0.42, 0.04, 0.06, oscuro, [0, 0.025, z]);
      const eje = new THREE.Vector3(0, 0.31, 0.27);
      for (const l of ['l', 'r'] as const) {
        const s = l === 'l' ? 1 : -1, biela = cuerda(0.012, metal), pedal = caja(0.09, 0.02, 0.07, metal, [0, 0, 0]);
        seguidores.push(() => { const p = e.punto(`ball_${l}`).clone().divideScalar(k); p.y -= 0.045; pedal.position.copy(p); biela(new THREE.Vector3(s * 0.05, eje.y, eje.z), new THREE.Vector3(s * 0.05, p.y, p.z)); });
      }
    } else if (q.t === 'lazo') {
      const g = new THREE.BufferGeometry(), n = 40; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const lin = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xd7f75b })); lin.frustumCulled = false; grupo.add(lin);
      seguidores.push(t => {
        const { a, b, c } = entreAgarres(), p = g.getAttribute('position') as THREE.BufferAttribute;
        // El lazo pasa bajo los pies cuando el cuerpo está arriba (un cuarto de vuelta).
        const f = t * 2 * Math.PI - Math.PI / 2, dir = new THREE.Vector3(0, -Math.cos(f), Math.sin(f));
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1), x = a.p.x + (b.p.x - a.p.x) * u, arco = Math.sin(u * Math.PI) ** 0.6;
          const largo = 0.99 - 0.0 * u;
          p.setXYZ(i, x * (1 + 0.15 * arco), a.p.y + (b.p.y - a.p.y) * u + dir.y * arco * largo * (dir.y < 0 ? c.y / 0.99 : 1), a.p.z + dir.z * arco * largo * 0.8);
        }
        p.needsUpdate = true;
      });
    }
  }
  return { grupo, seguir: t => seguidores.forEach(f => f(t)) };
}
