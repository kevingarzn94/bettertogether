import * as THREE from 'three';

/**
 * Mueve el maniquí de MakeHuman (esqueleto «game_engine») con poses escritas a mano: se dice dónde van la cadera, las manos y
 * los pies, y la cinemática inversa dobla codos y rodillas. Así cada ejercicio cabe en unas líneas y no depende de animaciones ajenas.
 * Medidas en metros del modelo (mujer, 1,6 m aprox.); en otro cuerpo se escalan con `k`. Ejes: x izquierda de la persona, y arriba, z al frente.
 */
export type V3 = [number, number, number];
export interface Mano {
  /** Muñeca: posición absoluta, o relativa al hombro con `rel`. */
  p: V3; rel?: boolean;
  /** Todo (posición y direcciones) en los ejes del tronco, no del piso. */
  tor?: boolean;
  /** Hacia dónde apunta el codo. */
  codo?: V3;
  /** Hacia dónde apuntan los dedos y el eje de los nudillos (del meñique al índice). Sin ellos, la mano sigue al antebrazo. */
  dedos?: V3; nudillos?: V3;
}
export interface Pie {
  /** Tobillo. */
  p: V3; rel?: boolean;
  rodilla?: V3;
  /** Inclinación del pie en grados: positiva = punta hacia abajo. */
  punta?: number;
  /** Giro hacia afuera en grados. */
  giro?: number;
  /** Ladeo del pie en grados (de lado en el piso). */
  ladea?: number;
  /** Los dedos siguen apoyados en el piso cuando sube el talón. */
  dedosPlanos?: boolean;
}
export interface Pose {
  /** Cadera: altura, adelante (z) y corrimiento lateral. */
  cadera: V3;
  /** Grados. Inclinación de la cadera hacia adelante (−90 = boca arriba, 90 = boca abajo), giro sobre el eje vertical y ladeo. */
  inclina: number; gira?: number; ladea?: number;
  /** Curvatura de la columna en grados (positiva = redondear hacia adelante), y giro del tronco. */
  columna?: number; torsion?: number;
  /** Cabeza: inclinación relativa al tronco. */
  cabeza?: number;
  mano: Mano; manoD?: Mano;
  pie: Pie; pieD?: Pie;
  /** 0 mano abierta, 1 puño. */
  puno?: number;
}

const R = Math.PI / 180;
const Y = new THREE.Vector3(0, 1, 0);
const v = (a: V3) => new THREE.Vector3(...a);
const espejo = (a: V3): V3 => [-a[0], a[1], a[2]];
const espejoMano = (m: Mano): Mano => ({ ...m, p: espejo(m.p), codo: m.codo && espejo(m.codo), dedos: m.dedos && espejo(m.dedos), nudillos: m.nudillos && espejo(m.nudillos) });
const espejoPie = (m: Pie): Pie => ({ ...m, p: espejo(m.p), rodilla: m.rodilla && espejo(m.rodilla) });

/** Giro que lleva el par (dirección, normal) de reposo al par nuevo. */
function base(dir: THREE.Vector3, normal: THREE.Vector3) {
  const d = dir.clone().normalize();
  const n = normal.clone().addScaledVector(d, -normal.dot(d)).normalize();
  return new THREE.Matrix4().makeBasis(d, n, d.clone().cross(n));
}
const entre = (d0: THREE.Vector3, n0: THREE.Vector3, d1: THREE.Vector3, n1: THREE.Vector3) =>
  new THREE.Quaternion().setFromRotationMatrix(base(d1, n1).multiply(base(d0, n0).transpose()));
const eje = (x: number, y: number, z: number, g: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x, y, z), g * R);

interface Reposo { hueso: THREE.Object3D; padre: string | null; p: THREE.Vector3; q: THREE.Quaternion }

export class Esqueleto {
  private r = new Map<string, Reposo>();
  private giro = new Map<string, THREE.Quaternion>();
  private pos = new Map<string, THREE.Vector3>();
  readonly k: number;
  private raiz: THREE.Object3D;

  constructor(raiz: THREE.Object3D) {
    this.raiz = raiz;
    raiz.updateWorldMatrix(true, true);
    const inv = raiz.matrixWorld.clone().invert();
    raiz.traverse(o => {
      if (!(o as THREE.Bone).isBone) return;
      const m = inv.clone().multiply(o.matrixWorld);
      const p = new THREE.Vector3(), q = new THREE.Quaternion();
      m.decompose(p, q, new THREE.Vector3());
      this.r.set(o.name, { hueso: o, padre: (o.parent as THREE.Bone)?.isBone ? o.parent!.name : null, p, q });
    });
    for (const h of ['pelvis', 'spine_03', 'upperarm_l', 'hand_l', 'thigh_l', 'foot_l', 'head']) if (!this.r.has(h)) throw new Error(`al modelo le falta el hueso ${h}`);
    // Largo de pierna del modelo de referencia (mujer): 0,372 + 0,379.
    this.k = (this.largo('thigh_l', 'calf_l') + this.largo('calf_l', 'foot_l')) / 0.751;
  }

  private largo(a: string, b: string) { return this.r.get(a)!.p.distanceTo(this.r.get(b)!.p); }
  private rel(a: string, b: string) { return this.r.get(b)!.p.clone().sub(this.r.get(a)!.p); }
  reposo(h: string) { return this.r.get(h)!.p; }
  /** Posición del hueso en la última pose. */
  punto(h: string) { return this.pos.get(h)!; }
  giroDe(h: string) { return this.giro.get(h)!; }

  /** Fija el giro de un hueso (respecto al reposo, en ejes del modelo) y calcula dónde queda. */
  private poner(h: string, d: THREE.Quaternion, pos?: THREE.Vector3) {
    const r = this.r.get(h)!;
    const dp = r.padre ? this.giro.get(r.padre) ?? new THREE.Quaternion() : new THREE.Quaternion();
    const p = pos ?? this.pos.get(r.padre!)!.clone().add(this.rel(r.padre!, h).applyQuaternion(dp));
    this.giro.set(h, d.clone()); this.pos.set(h, p);
    const qPadre = r.padre ? dp.clone().multiply(this.r.get(r.padre)!.q) : new THREE.Quaternion();
    r.hueso.quaternion.copy(qPadre.invert().multiply(d.clone().multiply(r.q)));
    if (pos && r.padre) {
      const rp = this.r.get(r.padre)!, pp = this.pos.get(r.padre)!;
      r.hueso.position.copy(pos.clone().sub(pp).applyQuaternion(dp.clone().multiply(rp.q).invert()));
    }
  }

  /** Dos huesos hacia un punto, doblando la articulación hacia `polo`. */
  private miembro(a: string, b: string, c: string, meta: THREE.Vector3, polo: THREE.Vector3, polo0: THREE.Vector3, gPadre: THREE.Quaternion) {
    const rp = this.r.get(a)!.padre!;
    const ini = this.pos.get(rp)!.clone().add(this.rel(rp, a).applyQuaternion(gPadre));
    const l1 = this.largo(a, b), l2 = this.largo(b, c);
    const d = meta.clone().sub(ini);
    const dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.998);
    d.normalize();
    const p = polo.clone().addScaledVector(d, -polo.dot(d));
    if (p.lengthSq() < 1e-6) p.set(0, 0, 1).addScaledVector(d, -d.z);
    p.normalize();
    const cos = THREE.MathUtils.clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
    const medio = ini.clone().addScaledVector(d, l1 * cos).addScaledVector(p, l1 * Math.sqrt(1 - cos * cos));
    const fin = ini.clone().addScaledVector(d, dist);
    const n = p.clone().cross(d);
    const u0 = this.rel(a, b), f0 = this.rel(b, c), d0 = this.rel(a, c).normalize();
    const n0 = polo0.clone().addScaledVector(d0, -polo0.dot(d0)).normalize().cross(d0);
    this.poner(a, entre(u0, n0, medio.clone().sub(ini), n));
    const antebrazo = entre(f0, n0, fin.clone().sub(medio), n);
    this.poner(b, antebrazo);
    return { antebrazo, dir: fin.clone().sub(medio).normalize() };
  }

  aplicar(pose: Pose) {
    const k = this.k;
    const gC = eje(0, 1, 0, pose.gira ?? 0).multiply(eje(1, 0, 0, pose.inclina)).multiply(eje(0, 0, 1, pose.ladea ?? 0));
    for (const h of this.r.keys()) if (this.r.get(h)!.padre === null) { this.giro.set(h, new THREE.Quaternion()); this.pos.set(h, this.r.get(h)!.p.clone()); }
    this.poner('pelvis', gC, v(pose.cadera).multiplyScalar(k));
    // Columna: la curva y el giro se reparten en tres vértebras.
    const col = pose.columna ?? 0, tor = pose.torsion ?? 0;
    let g = gC;
    for (const [h, parte] of [['spine_01', 0.3], ['spine_02', 0.35], ['spine_03', 0.35]] as const) {
      g = g.clone().multiply(eje(0, 1, 0, tor * parte)).multiply(eje(1, 0, 0, col * parte));
      this.poner(h, g);
    }
    const cab = pose.cabeza ?? 0;
    this.poner('neck_01', g.clone().multiply(eje(1, 0, 0, cab * 0.5)));
    this.poner('head', g.clone().multiply(eje(1, 0, 0, cab)));

    for (const l of ['l', 'r'] as const) {
      const m = l === 'l' ? pose.mano : pose.manoD ?? espejoMano(pose.mano);
      // El hombro acompaña un poco cuando el brazo sube.
      const s = l === 'l' ? 1 : -1;
      this.poner(`clavicle_${l}`, g);
      let hombro = this.pos.get(`clavicle_${l}`)!.clone().add(this.rel(`clavicle_${l}`, `upperarm_${l}`).applyQuaternion(g));
      const dirV = (a: V3) => (m.tor ? v(a).applyQuaternion(g) : v(a));
      const meta = dirV(m.p).multiplyScalar(k); if (m.rel) meta.add(hombro);
      const arriba = meta.clone().sub(hombro).normalize().dot(Y.clone().applyQuaternion(g));
      const gCl = g.clone().multiply(eje(0, 0, 1, s * Math.max(0, arriba) * 22));
      this.poner(`clavicle_${l}`, gCl);
      hombro = this.pos.get(`clavicle_${l}`)!.clone().add(this.rel(`clavicle_${l}`, `upperarm_${l}`).applyQuaternion(gCl));
      if (m.rel) meta.copy(dirV(m.p).multiplyScalar(k)).add(hombro);
      // En reposo el codo del modelo apunta hacia atrás.
      const { antebrazo, dir } = this.miembro(`upperarm_${l}`, `lowerarm_${l}`, `hand_${l}`, meta, dirV(m.codo ?? [s * 0.2, 0, -1]), new THREE.Vector3(0, 0, -1), gCl);
      const dedos0 = this.rel(`hand_${l}`, `middle_01_${l}`), nud0 = this.rel(`pinky_01_${l}`, `index_01_${l}`);
      let gM = antebrazo;
      if (m.dedos || m.nudillos) {
        const dd = m.dedos ? dirV(m.dedos) : dir.clone();
        const nn = m.nudillos ? dirV(m.nudillos) : nud0.clone().applyQuaternion(antebrazo);
        gM = entre(dedos0, nud0, dd, nn);
        // Medio giro de la muñeca lo hace el antebrazo, como en el cuerpo: así la piel no se retuerce.
        const dif = gM.clone().multiply(antebrazo.clone().invert());
        const pr = dir.dot(new THREE.Vector3(dif.x, dif.y, dif.z));
        let ang = 2 * Math.atan2(pr, dif.w); if (ang > Math.PI) ang -= 2 * Math.PI; if (ang < -Math.PI) ang += 2 * Math.PI;
        this.poner(`lowerarm_${l}`, new THREE.Quaternion().setFromAxisAngle(dir, ang * 0.55).multiply(antebrazo));
      }
      this.poner(`hand_${l}`, gM);
      const eN = nud0.clone().normalize().applyQuaternion(gM);
      const puno = pose.puno ?? 0;
      for (const d of ['index', 'middle', 'ring', 'pinky']) {
        let a = 0;
        for (const [i, max] of [[1, 62], [2, 80], [3, 45]] as const) {
          a -= puno * max * s; // hacia la palma
          const h = `${d}_0${i}_${l}`;
          if (this.r.has(h)) this.poner(h, new THREE.Quaternion().setFromAxisAngle(eN, a * R).multiply(gM));
        }
      }
      for (let i = 1; i <= 3; i++) if (this.r.has(`thumb_0${i}_${l}`)) this.poner(`thumb_0${i}_${l}`, new THREE.Quaternion().setFromAxisAngle(eN, -puno * 14 * i * s * R).multiply(gM));

      const f = l === 'l' ? pose.pie : pose.pieD ?? espejoPie(pose.pie);
      const cad = this.pos.get('pelvis')!.clone().add(this.rel('pelvis', `thigh_${l}`).applyQuaternion(gC));
      const pm = v(f.p).multiplyScalar(k); if (f.rel) pm.add(cad);
      const giro = (f.giro ?? 6) * s;
      this.miembro(`thigh_${l}`, `calf_${l}`, `foot_${l}`, pm, v(f.rodilla ?? [Math.sin(giro * R) * 1.2, 0, 1]), new THREE.Vector3(0, 0, 1), gC);
      const yaw = eje(0, 1, 0, giro);
      const gF = eje(0, 0, 1, f.ladea ?? 0).multiply(yaw).multiply(eje(1, 0, 0, f.punta ?? 0));
      this.poner(`foot_${l}`, gF);
      if (this.r.has(`ball_${l}`)) this.poner(`ball_${l}`, f.dedosPlanos ? yaw : gF);
    }
    this.raiz.updateMatrixWorld(true);
  }
}

type Num = number | undefined;
const mz = (a: Num, b: Num, t: number) => (a === undefined && b === undefined ? undefined : (a ?? 0) + ((b ?? 0) - (a ?? 0)) * t);
const mv = (a: V3 | undefined, b: V3 | undefined, t: number): V3 | undefined => (a && b ? [mz(a[0], b[0], t)!, mz(a[1], b[1], t)!, mz(a[2], b[2], t)!] : a ?? b);
const mm = (a: Mano, b: Mano, t: number): Mano => ({ p: mv(a.p, b.p, t)!, rel: a.rel, tor: a.tor, codo: mv(a.codo, b.codo, t), dedos: mv(a.dedos, b.dedos, t), nudillos: mv(a.nudillos, b.nudillos, t) });
const mp = (a: Pie, b: Pie, t: number): Pie => ({ p: mv(a.p, b.p, t)!, rel: a.rel, rodilla: mv(a.rodilla, b.rodilla, t), punta: mz(a.punta, b.punta, t), giro: mz(a.giro, b.giro, t), ladea: mz(a.ladea, b.ladea, t), dedosPlanos: a.dedosPlanos ?? b.dedosPlanos });

/** Pose intermedia. Lo que no diga la segunda se queda como en la primera. */
export function mezclar(a: Pose, b0: Partial<Pose>, t: number): Pose {
  const b = { ...a, ...b0 };
  return {
    cadera: mv(a.cadera, b.cadera, t)!, inclina: mz(a.inclina, b.inclina, t)!, gira: mz(a.gira, b.gira, t), ladea: mz(a.ladea, b.ladea, t),
    columna: mz(a.columna, b.columna, t), torsion: mz(a.torsion, b.torsion, t), cabeza: mz(a.cabeza, b.cabeza, t), puno: mz(a.puno, b.puno, t),
    mano: mm(a.mano, b.mano, t), manoD: a.manoD || b.manoD ? mm(a.manoD ?? espejoMano(a.mano), b.manoD ?? espejoMano(b.mano), t) : undefined,
    pie: mp(a.pie, b.pie, t), pieD: a.pieD || b.pieD ? mp(a.pieD ?? espejoPie(a.pie), b.pieD ?? espejoPie(b.pie), t) : undefined,
  };
}
