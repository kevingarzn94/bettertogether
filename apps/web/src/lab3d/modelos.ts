import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as clonarEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';

/** Maniquíes del laboratorio: fuente, licencia y armado en docs/creditos-3d.md. */
export type IdModelo = 'makehuman' | 'blender' | 'mannequin' | 'superhero';
export type Sexo = 'female' | 'male';
export interface Modelo {
  id: IdModelo;
  nombre: string;
  fuente: string;
  licencia: string;
  /** Archivo por sexo (el Mannequin es uno solo). */
  archivo: Record<Sexo, string>;
  /** Peso del archivo para la red (gzip), en KB. */
  kb: number;
  anima: boolean;
  /** Tiene formas de peso (morph targets «delgado» y «robusto»). */
  formas: boolean;
}

export const MODELOS: Modelo[] = [
  { id: 'makehuman', nombre: 'MakeHuman', fuente: 'MPFB 2 (MakeHuman para Blender)', licencia: 'CC0', archivo: { female: 'humano-f.glb', male: 'humano-m.glb' }, kb: 164, anima: true, formas: true },
  { id: 'blender', nombre: 'Blender Studio', fuente: 'Human Base Meshes 1.4.1', licencia: 'CC0', archivo: { female: 'cuerpo-f.glb', male: 'cuerpo-m.glb' }, kb: 82, anima: false, formas: false },
  { id: 'mannequin', nombre: 'Mannequin', fuente: 'Quaternius · Universal Animation Library', licencia: 'CC0', archivo: { female: 'mannequin.glb', male: 'mannequin.glb' }, kb: 117, anima: true, formas: false },
  { id: 'superhero', nombre: 'Superhero (actual)', fuente: 'Quaternius · Universal Base Characters', licencia: 'CC0', archivo: { female: 'maniqui-f.glb', male: 'maniqui-m.glb' }, kb: 87, anima: true, formas: false },
];
export const modelo = (id: IdModelo) => MODELOS.find(m => m.id === id)!;

const cache = new Map<string, Promise<GLTF>>();
/** glTF comprimido con meshopt (skill threejs-loaders). Se clona por escena con SkeletonUtils. */
export function cargarModelo(archivo: string, limite = 25000): Promise<GLTF> {
  if (!cache.has(archivo)) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const carga = Promise.race([
      loader.loadAsync(`${import.meta.env.BASE_URL}3d/${archivo}`),
      new Promise<never>((_, no) => setTimeout(() => no(new Error(`el modelo tardó más de ${limite / 1000} s en llegar`)), limite)),
    ]);
    // Que una carga fallida (red, decodificador) no quede guardada: el siguiente intento vuelve a pedirla.
    carga.catch(() => cache.delete(archivo));
    cache.set(archivo, carga);
  }
  return cache.get(archivo)!;
}

/**
 * Ropa deportiva del maniquí de MakeHuman, dibujada en el sombreador: el atributo de color marca el tronco y la cadera
 * (sin brazos, cuello ni piernas bajo la rodilla) y la altura en reposo (unidades locales) hace los cortes rectos de la pantaloneta y del cuello.
 */
function vestir(material: THREE.MeshStandardMaterial, corte: number, cuello: number) {
  material.vertexColors = true;
  material.onBeforeCompile = sh => {
    sh.uniforms.uCorte = { value: corte };
    sh.uniforms.uCuello = { value: cuello };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vAlto;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlto = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAlto;\nuniform float uCorte;\nuniform float uCuello;')
      .replace('#include <color_fragment>', `
        float ropa = step(0.5, vColor.r) * step(uCorte, vAlto) * step(vAlto, uCuello);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.078, 0.095), ropa);`);
  };
  material.customProgramCacheKey = () => 'maniqui-ropa';
}

export interface Maniqui {
  modelo: THREE.Object3D;
  /** Alto en reposo (metros) y altura del piso, para escalar a la estatura. */
  alto: number;
  base: number;
  /** Centro horizontal: algunos archivos traen el cuerpo corrido del origen. */
  centro: THREE.Vector3;
  /** Mallas con formas de peso. */
  formas: THREE.Mesh[];
}

/** Copia lista para la escena: sombras, ropa (MakeHuman), su alto y su centro. */
export function prepararManiqui(gltf: GLTF): Maniqui {
  const modelo = clonarEsqueleto(gltf.scene);
  const formas: THREE.Mesh[] = [];
  modelo.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true; m.frustumCulled = false;
    const extras = (m.userData ?? {}) as { corte?: number; cuello?: number };
    const padre = (m.parent?.userData ?? {}) as { corte?: number; cuello?: number };
    const corte = extras.corte ?? padre.corte, cuello = extras.cuello ?? padre.cuello;
    if (corte != null && cuello != null && m.geometry.getAttribute('color')) {
      // Los cortes vienen como proporción del alto (0 = pies, 1 = cabeza): se pasan a las unidades locales de la malla.
      m.geometry.computeBoundingBox();
      const { min, max } = m.geometry.boundingBox!;
      const local = (r: number) => min.y + r * (max.y - min.y);
      m.material = (m.material as THREE.MeshStandardMaterial).clone();
      vestir(m.material as THREE.MeshStandardMaterial, local(corte), local(cuello));
    }
    if (m.morphTargetDictionary && 'delgado' in m.morphTargetDictionary) formas.push(m);
  });
  const caja = new THREE.Box3().setFromObject(modelo, true);
  return { modelo, alto: caja.max.y - caja.min.y, base: caja.min.y, centro: caja.getCenter(new THREE.Vector3()), formas };
}

/**
 * Peso → forma del cuerpo, sin juzgar: con formas (MakeHuman) se mezclan «delgado» o «robusto» según el IMC;
 * sin formas, un ensanche suave del contorno. Topes para no exagerar. Es una aproximación visual, no una medida.
 */
export function aplicarPeso(m: Maniqui, grupo: THREE.Object3D, estaturaCm: number, pesoKg: number) {
  const s = estaturaCm / 100 / m.alto;
  const imc = pesoKg / (estaturaCm / 100) ** 2;
  let contorno = THREE.MathUtils.clamp(1 + (imc - 22) * 0.016, 0.9, 1.18);
  if (m.formas.length) {
    // Las formas de MakeHuman son suaves (≈ 3 cm entre 50 % y 150 % de peso): se extrapolan hasta 2,2× y, desde IMC 28, se suma un ensanche leve.
    const delgado = THREE.MathUtils.clamp((22 - imc) / 4, 0, 1.4);
    const robusto = THREE.MathUtils.clamp((imc - 22) / 5.5, 0, 2.2);
    for (const malla of m.formas) {
      const d = malla.morphTargetDictionary!;
      malla.morphTargetInfluences![d.delgado] = delgado;
      malla.morphTargetInfluences![d.robusto] = robusto;
    }
    contorno = THREE.MathUtils.clamp(1 + Math.max(0, imc - 28) * 0.009, 1, 1.12) * (imc < 17 ? 1 - (17 - imc) * 0.01 : 1);
  }
  grupo.scale.set(s * contorno, s, s * contorno);
}
