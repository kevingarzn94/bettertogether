import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as clonarEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Musculo } from '@core/ejercicios.ts';
import { Esqueleto } from './esqueleto';
import { cabello, tenis } from './atuendo';

/** Cuerpo de la app: MakeHuman (CC0) con ropa deportiva de cortes rectos y los músculos que trabajan resaltados en lima. */
export interface Cuerpo {
  grupo: THREE.Group;
  esqueleto: Esqueleto;
  resaltar: (principales: readonly Musculo[], ayudan: readonly Musculo[]) => void;
  forma: (estaturaCm: number, pesoKg: number) => void;
}

const paso = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const franja = (y: number, a: number, b: number, s = 0.03) => paso(a - s, a + s, y) * (1 - paso(b - s, b + s, y));

type Vertice = { x: number; y: number; z: number; nx: number; ny: number; nz: number; w: (h: string) => number; brazo: number };
/** Zona de cada músculo en la pose de reposo (metros del modelo mujer): aproximada, para orientar, no un atlas de anatomía. */
const ZONAS: Record<Musculo, (v: Vertice) => number> = {
  cuadriceps: v => v.w('thigh') * paso(-0.15, 0.45, v.nz) * franja(v.y, 0.47, 0.76),
  isquios: v => v.w('thigh') * paso(-0.1, 0.5, -v.nz) * franja(v.y, 0.46, 0.7),
  gluteos: v => (v.w('pelvis') + v.w('thigh')) * paso(-0.1, 0.45, -v.nz) * franja(v.y, 0.71, 0.9),
  gemelos: v => v.w('calf') * paso(-0.2, 0.4, -v.nz) * franja(v.y, 0.22, 0.42),
  abdomen: v => (v.w('spine') + v.w('pelvis')) * paso(0, 0.5, v.nz) * franja(v.y, 0.86, 1.1) * (1 - paso(0.07, 0.12, Math.abs(v.x))),
  oblicuos: v => (v.w('spine') + v.w('pelvis')) * franja(v.y, 0.9, 1.08) * paso(0.07, 0.11, Math.abs(v.x)) * paso(-0.5, 0, v.nz),
  lumbar: v => (v.w('spine') + v.w('pelvis')) * paso(0, 0.5, -v.nz) * franja(v.y, 0.89, 1.03) * (1 - paso(0.07, 0.12, Math.abs(v.x))),
  dorsales: v => v.w('spine') * paso(-0.25, 0.3, -v.nz) * franja(v.y, 1.0, 1.21),
  'espalda-alta': v => (v.w('spine') + v.w('clavicle')) * paso(0, 0.5, -v.nz) * franja(v.y, 1.17, 1.33),
  pecho: v => (v.w('spine') + v.w('clavicle')) * paso(0, 0.5, v.nz) * franja(v.y, 1.1, 1.27),
  hombros: v => (v.w('upperarm') + v.w('clavicle')) * (1 - paso(0.05, 0.12, v.brazo)) * paso(0.11, 0.15, Math.abs(v.x)),
  biceps: v => v.w('upperarm') * franja(v.brazo, 0.08, 0.21) * paso(-0.1, 0.5, v.nz),
  triceps: v => v.w('upperarm') * franja(v.brazo, 0.05, 0.2) * paso(-0.1, 0.5, -v.nz),
  antebrazos: v => v.w('lowerarm'),
};

interface Zonas { reposo: THREE.BufferAttribute; normal: THREE.BufferAttribute; pesos: Record<Musculo, Float32Array> }
const cache = new WeakMap<THREE.BufferGeometry, Zonas>();

/** Posición real de cada vértice en reposo y cuánto pertenece a cada músculo. Se calcula una vez por archivo. */
function zonasDe(m: THREE.SkinnedMesh, k: number, hombro: THREE.Vector3): Zonas {
  const g = m.geometry, hecho = cache.get(g);
  if (hecho) return hecho;
  const n = g.getAttribute('position').count, idx = g.getAttribute('skinIndex'), pes = g.getAttribute('skinWeight'), nor = g.getAttribute('normal');
  const nombres = m.skeleton.bones.map(b => b.name.replace(/_(0\d_)?[lr]$|_0\d$/, ''));
  const giros = m.skeleton.bones.map((b, i) => new THREE.Matrix3().getNormalMatrix(b.matrixWorld.clone().multiply(m.skeleton.boneInverses[i])));
  const reposo = new Float32Array(n * 3);
  const pesos = Object.fromEntries(Object.keys(ZONAS).map(z => [z, new Float32Array(n)])) as Record<Musculo, Float32Array>;
  const p = new THREE.Vector3(), nn = new THREE.Vector3();
  const influencias = m.morphTargetInfluences?.slice();
  m.morphTargetInfluences?.fill(0);
  for (let i = 0; i < n; i++) {
    m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld).divideScalar(k);
    let mayor = 0, hm = 0;
    const w = new Map<string, number>();
    for (let c = 0; c < 4; c++) {
      const peso = pes.getComponent(i, c), h = idx.getComponent(i, c);
      if (peso > mayor) { mayor = peso; hm = h; }
      w.set(nombres[h], (w.get(nombres[h]) ?? 0) + peso);
    }
    nn.fromBufferAttribute(nor, i).applyMatrix3(giros[hm]).normalize();
    reposo.set([p.x, p.y, p.z], i * 3);
    const v: Vertice = { x: p.x, y: p.y, z: p.z, nx: nn.x, ny: nn.y, nz: nn.z, w: h => w.get(h) ?? 0, brazo: Math.hypot(Math.abs(p.x) - hombro.x / k, p.y - hombro.y / k, p.z - hombro.z / k) };
    for (const z in ZONAS) pesos[z as Musculo][i] = Math.min(1, Math.max(0, ZONAS[z as Musculo](v)));
  }
  // La camiseta alisa el pecho: ahí cada normal es el promedio de sus vecinas.
  const normal = new Float32Array(n * 3), pecho: number[] = [];
  for (let i = 0; i < n; i++) { nn.fromBufferAttribute(nor, i).toArray(normal, i * 3); const x = Math.abs(reposo[i * 3]), y = reposo[i * 3 + 1]; if (reposo[i * 3 + 2] > 0.04 && x > 0.03 && x < 0.15 && y > 1.02 && y < 1.24) pecho.push(i); }
  for (const i of pecho) {
    nn.set(0, 0, 0);
    for (const j of pecho) {
      const d = Math.hypot(reposo[i * 3] - reposo[j * 3], reposo[i * 3 + 1] - reposo[j * 3 + 1], reposo[i * 3 + 2] - reposo[j * 3 + 2]);
      if (d < 0.03) nn.addScaledVector(p.fromBufferAttribute(nor, j), (1 - d / 0.03) * (d < 0.008 ? 0.3 : 1));
    }
    if (nn.lengthSq() > 1e-6) nn.normalize().toArray(normal, i * 3);
  }
  influencias?.forEach((x, i) => { m.morphTargetInfluences![i] = x; });
  const z = { reposo: new THREE.BufferAttribute(reposo, 3), normal: new THREE.BufferAttribute(normal, 3), pesos };
  cache.set(g, z);
  return z;
}

function vestir(k: number) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xd0a68f, roughness: 0.66, metalness: 0 });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aReposo; attribute float aMusculo; varying vec3 vReposo; varying float vMusculo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvReposo = aReposo; vMusculo = aMusculo;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vReposo; varying float vMusculo;')
      .replace('#include <color_fragment>', `
        vec3 r = vReposo; float ax = abs(r.x);
        float f = 0.0025;
        if (r.y < 0.062) discard; // el pie va dentro del tenis
        // Camiseta: del cuello a la cintura, con manga corta. Licra: de la cintura al tobillo.
        float cuello = 1.325 - 0.055 * smoothstep(0.0, 0.09, r.z) + 0.02 * smoothstep(0.03, 0.12, ax);
        float manga = 1.0 - smoothstep(0.235 - f, 0.235 + f, ax);
        float arriba = smoothstep(0.93 - f, 0.93 + f, r.y) * (1.0 - smoothstep(cuello - f, cuello + f, r.y)) * manga;
        float abajo = (1.0 - smoothstep(0.935, 0.935 + f, r.y)) * smoothstep(0.125 - f, 0.125 + f, r.y) * (1.0 - smoothstep(0.215 - f, 0.215 + f, ax));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.138, 0.18), arriba);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.041, 0.058), abajo);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.86, 0.1), vMusculo * 0.82);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.3, 0.42, 0.04) * vMusculo * 0.35;');
  };
  mat.customProgramCacheKey = () => `cuerpo-app-${k > 0}`;
  return mat;
}

export function crearCuerpo(gltf: GLTF, recogido = true): Cuerpo {
  const modelo = clonarEsqueleto(gltf.scene);
  modelo.updateMatrixWorld(true);
  const esqueleto = new Esqueleto(modelo);
  const mallas: { malla: THREE.SkinnedMesh; zonas: Zonas; musculo: THREE.BufferAttribute }[] = [];
  modelo.traverse(o => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const zonas = zonasDe(m, esqueleto.k, esqueleto.reposo('upperarm_l'));
    // Geometría propia (comparte los búferes): cada cuerpo resalta sus músculos.
    const g = new THREE.BufferGeometry();
    g.index = m.geometry.index; Object.assign(g.attributes, m.geometry.attributes); g.morphAttributes = m.geometry.morphAttributes; g.morphTargetsRelative = m.geometry.morphTargetsRelative;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3);
    const musculo = new THREE.BufferAttribute(new Float32Array(zonas.reposo.count), 1);
    g.setAttribute('normal', zonas.normal); g.setAttribute('aReposo', zonas.reposo); g.setAttribute('aMusculo', musculo);
    m.geometry = g; m.material = vestir(esqueleto.k);
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    mallas.push({ malla: m, zonas, musculo });
  });
  const grupo = new THREE.Group();
  grupo.add(modelo);
  const hueso = (h: string) => modelo.getObjectByName(h) as THREE.Bone;
  const piel = mallas.reduce((a, b) => (b.zonas.reposo.count > a.zonas.reposo.count ? b : a));
  const puntos = piel.zonas.reposo.array as Float32Array, k = esqueleto.k;
  grupo.add(...cabello(puntos, piel.malla.geometry.index!.array, esqueleto.reposo('head').clone().divideScalar(k), hueso, k, recogido), ...tenis(puntos, hueso, k));
  return {
    grupo, esqueleto,
    resaltar(principales, ayudan) {
      for (const { zonas, musculo } of mallas) {
        const a = musculo.array as Float32Array;
        a.fill(0);
        for (const [lista, fuerza] of [[ayudan, 0.32], [principales, 1]] as const) for (const z of lista) { const w = zonas.pesos[z]; for (let i = 0; i < a.length; i++) a[i] = Math.max(a[i], w[i] * fuerza); }
        musculo.needsUpdate = true;
      }
    },
    forma(cm, kg) {
      const imc = kg / (cm / 100) ** 2;
      for (const { malla } of mallas) {
        const d = malla.morphTargetDictionary, inf = malla.morphTargetInfluences;
        if (!d || !inf) continue;
        inf[d.delgado] = THREE.MathUtils.clamp((22 - imc) / 4, 0, 1.4);
        inf[d.robusto] = THREE.MathUtils.clamp((imc - 22) / 5.5, 0, 2.2);
      }
    },
  };
}
