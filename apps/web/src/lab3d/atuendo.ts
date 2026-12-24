import * as THREE from 'three';

/**
 * Cabello y tenis hechos con código, a la medida de cada cuerpo: se calculan sobre la malla en reposo y siguen a sus huesos.
 * Puntos en metros del modelo de referencia (como `aReposo`); `k` los lleva al tamaño del cuerpo.
 */
type Hueso = (nombre: string) => THREE.Bone;
const paso = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Malla que sigue a uno o dos huesos. `mezcla` dice cuánto manda el segundo. */
function seguir(g: THREE.BufferGeometry, mat: THREE.Material, huesos: THREE.Bone[], k: number, mezcla: (x: number, y: number, z: number) => number = () => 0) {
  const p = g.getAttribute('position'), n = p.count, idx = new Uint16Array(n * 4), pes = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const m = mezcla(p.getX(i), p.getY(i), p.getZ(i)); idx[i * 4 + 1] = huesos.length > 1 ? 1 : 0; pes[i * 4] = 1 - m; pes[i * 4 + 1] = m; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(pes, 4));
  g.scale(k, k, k); g.computeVertexNormals();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3);
  const m = new THREE.SkinnedMesh(g, mat);
  m.bind(new THREE.Skeleton(huesos, huesos.map(h => h.matrixWorld.clone().invert())), new THREE.Matrix4());
  m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
  return m;
}

/** Rejilla cerrada de `filas` × `cols` (la última columna se une con la primera). */
function rejilla(filas: number, cols: number, punto: (i: number, j: number) => [number, number, number]) {
  const pos: number[] = [], ind: number[] = [];
  for (let i = 0; i < filas; i++) for (let j = 0; j < cols; j++) pos.push(...punto(i, j));
  for (let i = 0; i < filas - 1; i++) for (let j = 0; j < cols; j++) { const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = a + cols, d = b + cols; ind.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind);
  return g;
}

/** Altura de la línea del cabello sobre el hueso de la cabeza, según hacia dónde mira (0 = frente, π = nuca). */
const LINEA: [number, number][] = [[0, 0.098], [0.55, 0.094], [0.95, 0.07], [1.25, 0.046], [1.45, 0.05], [1.75, 0.056], [2.15, 0.012], [Math.PI, -0.014]];
function linea(a: number) {
  for (let i = 1; i < LINEA.length; i++) if (a <= LINEA[i][0]) { const [a0, h0] = LINEA[i - 1], [a1, h1] = LINEA[i]; return h0 + (h1 - h0) * paso(a0, a1, a); }
  return LINEA[LINEA.length - 1][1];
}

export function cabello(reposo: Float32Array, indice: ArrayLike<number>, cabeza: THREE.Vector3, hueso: Hueso, k: number, recogido: boolean) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x2b1f1c, roughness: 0.8 });
  // Solo los triángulos de la cabeza: el cabello se apoya sobre el cráneo real.
  const tri: THREE.Triangle[] = [], v = (i: number) => new THREE.Vector3(reposo[i * 3], reposo[i * 3 + 1], reposo[i * 3 + 2]);
  for (let i = 0; i < indice.length; i += 3) if (reposo[indice[i] * 3 + 1] > cabeza.y - 0.05) tri.push(new THREE.Triangle(v(indice[i]), v(indice[i + 1]), v(indice[i + 2])));
  const c = new THREE.Vector3(0, cabeza.y + 0.06, 0.036), rayo = new THREE.Ray(c), toca = new THREE.Vector3();
  const alto = Math.max(...tri.flatMap(t => [t.a.y, t.b.y, t.c.y])) - cabeza.y; // 0,14 en el de referencia
  const FILAS = 26, COLS = 48, radio: number[] = [];
  const dir = (i: number, j: number) => new THREE.Vector3().setFromSphericalCoords(1, Math.max(0.001, (i / (FILAS - 1)) * 2.25), (j / COLS) * 2 * Math.PI);
  for (let i = 0; i < FILAS; i++) for (let j = 0; j < COLS; j++) {
    rayo.direction.copy(dir(i, j));
    let r = 0;
    for (const t of tri) if (rayo.intersectTriangle(t.a, t.b, t.c, false, toca)) r = Math.max(r, toca.distanceTo(c));
    // Las orejas no empujan el cabello hacia afuera.
    radio.push(Math.min(r || 0.08, 0.071 / Math.max(0.001, Math.abs(rayo.direction.x))));
  }
  const grosor = recogido ? 0.011 : 0.017;
  const g = rejilla(FILAS, COLS, (i, j) => {
    const d = dir(i, j), r = radio[i * COLS + j], y = c.y + d.y * r - cabeza.y, a = Math.acos(THREE.MathUtils.clamp(d.z / Math.max(1e-6, Math.hypot(d.x, d.z)), -1, 1));
    const m = paso(-0.004, 0.022, y - (linea(a) * alto) / 0.14);
    // Más volumen arriba; en el borde se mete bajo la piel y la línea queda limpia.
    const p = d.multiplyScalar(r - 0.006 + m * (0.006 + grosor * (0.45 + 0.55 * paso(0.05, 0.12, y))));
    return [c.x + p.x, c.y + p.y, c.z + p.z];
  });
  const mallas = [seguir(g, mat, [hueso('head')], k)];
  if (recogido) {
    const mono = new THREE.SphereGeometry(0.034, 20, 14); mono.scale(1, 0.86, 1); mono.rotateX(-0.5); mono.translate(0, cabeza.y + 0.147, -0.022);
    mallas.push(seguir(mono, mat, [hueso('head')], k));
  }
  return mallas;
}

export function tenis(reposo: Float32Array, hueso: Hueso, k: number) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x7d7590, roughness: 0.6 });
  // Suela clara, puntera y cordones pintados por posición: no hace falta textura.
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aTenis; varying vec3 vTenis;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTenis = aTenis;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTenis;').replace('#include <color_fragment>', `
      vec3 t = vTenis; // x: −1 a 1 de lado a lado; y: altura en metros; z: 0 talón, 1 punta
      vec3 claro = vec3(0.86, 0.84, 0.9);
      float suela = 1.0 - smoothstep(0.0195, 0.0205, t.y);
      float cordon = step(0.5, fract(t.z * 26.0)) * step(abs(t.x), 0.42) * step(0.47, t.z) * step(t.z, 0.7) * step(0.03, t.y);
      float talon = (1.0 - smoothstep(0.075, 0.08, t.z)) * step(0.02, t.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.09, 0.13), step(abs(t.x), 0.5) * step(0.44, t.z) * step(t.z, 0.72) * step(0.03, t.y) * 0.75);
      diffuseColor.rgb = mix(diffuseColor.rgb, claro, max(max(suela, cordon), talon));`);
  };
  mat.customProgramCacheKey = () => 'tenis';
  const FILAS = 34, COLS = 32;
  return (['l', 'r'] as const).map(l => {
    const s = l === 'l' ? 1 : -1, pts: [number, number, number][] = [];
    for (let i = 0; i < reposo.length; i += 3) if (reposo[i] * s > 0.02 && reposo[i + 1] < 0.095) pts.push([reposo[i] * s, reposo[i + 1], reposo[i + 2]]);
    const z0 = Math.min(...pts.map(p => p[2])) - 0.01, z1 = Math.max(...pts.map(p => p[2])) + 0.012, largo = z1 - z0;
    const corte = (z: number) => { const q = pts.filter(p => Math.abs(p[2] - z) < 0.022); const xs = q.map(p => p[0]); return { a: Math.min(...xs), b: Math.max(...xs), y: Math.max(...q.map(p => p[1])) }; };
    const cortes = Array.from({ length: FILAS }, (_, i) => corte(THREE.MathUtils.clamp(z0 + (i / (FILAS - 1)) * largo, z0 + 0.018, z1 - 0.02)));
    const suave = (f: (c: (typeof cortes)[number]) => number, i: number) => { let t = 0, n = 0; for (let j = -3; j <= 3; j++) { const c = cortes[i + j]; if (c) { const w = 4 - Math.abs(j); t += f(c) * w; n += w; } } return t / n; };
    const marca: number[] = [];
    const g = rejilla(FILAS, COLS, (i, j) => {
      const u = i / (FILAS - 1), punta = Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - u / 0.14) ** 2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.84) / 0.16) ** 2.6));
      const a = suave(c => c.a, i), b = suave(c => c.b, i), cx = (a + b) / 2, w = ((b - a) / 2 + 0.006) * punta;
      // Caña a la altura del tobillo, empeine que baja y puntera redonda.
      const alto = Math.max(0.042, Math.min(0.09, Math.max(suave(c => c.y, i) + 0.009, 0.09 * (1 - paso(0.36, 0.5, u))))) * (0.45 + 0.55 * punta);
      const t = (j / COLS) * 2 * Math.PI, co = Math.cos(t), se = Math.sin(t);
      const y = alto / 2 + (alto / 2) * Math.sign(se) * Math.abs(se) ** 0.55;
      const suela = y < 0.02 ? 0.003 : 0;
      marca.push(co, y, u);
      return [s * (cx + (w + suela * punta) * Math.sign(co) * Math.abs(co) ** 0.7), y, z0 + u * largo];
    });
    if (s > 0) { const x = g.getIndex()!; for (let i = 0; i < x.count; i += 3) { const b = x.getX(i + 1); x.setX(i + 1, x.getX(i + 2)); x.setX(i + 2, b); } }
    g.setAttribute('aTenis', new THREE.Float32BufferAttribute(marca, 3));
    const bola = hueso(`ball_${l}`).getWorldPosition(new THREE.Vector3()).z / k;
    return seguir(g, mat, [hueso(`foot_${l}`), hueso(`ball_${l}`)], k, (_x, _y, z) => paso(bola - 0.02, bola + 0.02, z));
  });
}
