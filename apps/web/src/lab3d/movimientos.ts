import { mezclar, type Mano, type Pie, type Pose, type V3 } from './esqueleto';

/**
 * Los movimientos de la app, hechos aquí (sin animaciones de terceros). Cada uno es una lista de momentos [cuándo, pose]:
 * los de repetición van y vuelven; los de ciclo dan la vuelta. Medidas en metros del modelo; ver esqueleto.ts.
 */
export type Equipo =
  | { t: 'mancuernas' } | { t: 'copa' } | { t: 'mochila' }
  | { t: 'barra'; en: 'manos' | 'espalda' | 'cadera'; /** Largo sin discos, en metros. */ corta?: number }
  | { t: 'banco'; p: V3; largo: number; ancho?: number; alto: number }
  | { t: 'cajon'; p: V3; alto: number }
  | { t: 'barraFija'; y: number; z?: number }
  | { t: 'polea'; p: V3 } | { t: 'colchoneta'; z?: number; largo?: number; x?: boolean }
  | { t: 'prensa' } | { t: 'apoyaPies' } | { t: 'bici' } | { t: 'lazo' };

export interface Movimiento {
  momentos: [number, Partial<Pose>][];
  /** ida-vuelta (repetición), ciclo (se repite hacia adelante) o quieto (se sostiene, solo respira). */
  modo: 'repite' | 'ciclo' | 'quieto';
  /** Segundos de: ida, pausa, vuelta, pausa. En ciclo, solo el primero. */
  tiempos: [number, number, number, number];
  equipo?: Equipo[];
  /** Cámara: giro en grados (0 = de frente, 90 = de perfil) y encuadre. */
  camara: { giro: number; alto?: number; ancho?: number; centro?: V3 };
}

const PISO = 0.07;
const ABAJO: V3 = [0, -1, 0], ARRIBA: V3 = [0, 1, 0], FRENTE: V3 = [0, 0, 1];
/** Agarre con las palmas hacia abajo o atrás (prono), hacia arriba (supino) o mirándose (neutro). Lado izquierdo. */
const PRONO: V3 = [-1, 0, 0], SUPINO: V3 = [1, 0, 0];

const colgando: Mano = { p: [0.05, -0.43, 0.03], rel: true, codo: [0.25, 0, -1], dedos: ABAJO, nudillos: FRENTE };
const pie = (x = 0.1, z = 0, mas: Partial<Pie> = {}): Pie => ({ p: [x, PISO, z], ...mas });
const DE_PIE: Pose = { cadera: [0, 0.815, 0], inclina: 0, columna: 0, cabeza: 0, mano: colgando, pie: pie(), puno: 0.15 };
const manosPecho: Mano = { p: [-0.1, -0.13, 0.2], rel: true, codo: [0.5, -1, -0.1], dedos: [-0.3, 0.9, 0.3], nudillos: [0, 0.3, -0.9] };
const palmaPiso = (x: number, y: number, z: number, codo: V3 = [0.6, 0.3, -1]): Mano => ({ p: [x, y, z], codo, dedos: FRENTE, nudillos: PRONO });

/** Boca abajo en línea recta de tobillos a hombros: con la altura del hombro y dónde están los pies sale todo lo demás. */
function recta(hombroY: number, pieZ: number): Pick<Pose, 'cadera' | 'inclina' | 'pie'> & { z: number } {
  const a = Math.asin((hombroY - 0.14) / 1.2);
  return {
    cadera: [0, 0.14 + 0.745 * Math.sin(a), pieZ + 0.745 * Math.cos(a)], inclina: 90 - (a * 180) / Math.PI,
    pie: { p: [0.09, 0.14, pieZ], rodilla: [0, -1, 0], punta: 75, giro: 0, dedosPlanos: true }, z: pieZ + 1.2 * Math.cos(a),
  };
}
/** Boca arriba en línea recta, colgado de una barra baja, con los talones en pieZ. */
function rectaSupina(hombroY: number, pieZ: number): Pick<Pose, 'cadera' | 'inclina' | 'pie'> {
  const a = Math.asin((hombroY - 0.08) / 1.2);
  return {
    cadera: [0, 0.08 + 0.745 * Math.sin(a), pieZ - 0.745 * Math.cos(a)], inclina: -(90 - (a * 180) / Math.PI),
    pie: { p: [0.09, 0.08, pieZ], rodilla: [0, 1, 0], punta: -50, giro: 4 },
  };
}
const sinZ = <T extends { z: number }>({ z: _z, ...r }: T): Omit<T, 'z'> => r;

const boca_arriba: Pose = {
  cadera: [0, 0.1, 0], inclina: -90, columna: 0, cabeza: 0, puno: 0,
  mano: { p: [0.27, 0.05, -0.08], codo: [1, 0.2, 0], dedos: FRENTE, nudillos: PRONO }, pie: pie(0.12, 0.42, { rodilla: ARRIBA }),
};
const cuadrupedia: Pose = {
  cadera: [0, 0.43, 0], inclina: 82, columna: 0, cabeza: -10, puno: 0,
  mano: palmaPiso(0.15, 0.05, 0.44, [0.2, 0, -1]), pie: { p: [0.1, 0.065, -0.35], rodilla: [0, -1, 0.3], punta: 160, giro: 0 },
};
const enBanco: Pose = {
  cadera: [0, 0.53, 0], inclina: -90, columna: -4, cabeza: 0, puno: 1,
  mano: { p: [0.17, 0.09, 0.12], rel: true, codo: [0.7, -1, 0.25], dedos: ARRIBA, nudillos: PRONO }, pie: pie(0.2, 0.3, { rodilla: [0.2, 1, 0.4] }),
};
const sentado: Pose = { ...DE_PIE, cadera: [0, 0.52, 0], pie: pie(0.13, 0.36, { rodilla: [0.1, 1, 0.5] }) };
const bisagra: Partial<Pose> = { cadera: [0, 0.76, -0.2], inclina: 72, columna: -4, cabeza: -28 };
const colgado = (y: number, mas: Partial<Pose> = {}): Pose => ({
  cadera: [0, y, 0], inclina: 0, columna: 0, cabeza: 0, puno: 1,
  mano: { p: [0.25, 1.92, 0], codo: [0.6, -1, 0.15], dedos: ARRIBA, nudillos: PRONO },
  pie: { p: [0.0, -0.66, -0.17], rel: true, punta: 45, giro: 0 }, ...mas,
});
const PALANCA: Equipo[] = [{ t: 'barraFija', y: 2.0 }];
const BANCO_PLANO: Equipo = { t: 'banco', p: [0, 0, -0.42], largo: 1.15, alto: 0.42 };

type Lado = { pie: Pie; mano: Mano };
/** Izquierda y derecha hacen lo mismo con media vuelta de diferencia. */
function alternar(n: number, lado: (c: number) => Lado, cuerpo: (c: number) => Partial<Pose>): [number, Partial<Pose>][] {
  const der = ({ pie: p, mano: m }: Lado) => ({ pieD: { ...p, p: [-p.p[0], p.p[1], p.p[2]] as V3 }, manoD: { ...m, p: [-m.p[0], m.p[1], m.p[2]] as V3, codo: [-m.codo![0], m.codo![1], m.codo![2]] as V3 } });
  return Array.from({ length: n + 1 }, (_, i) => { const c = (i / n) % 1; return [i / n, { ...cuerpo(c), ...lado(c), ...der(lado((c + 0.5) % 1)) }]; });
}
/** Caminar o trotar en el sitio, como en una banda: el pie apoya adelante, se desliza atrás y vuelve por el aire. */
function andar({ largo, alto, apoyo, inclina, rebote, brazo, codo }: { largo: number; alto: number; apoyo: number; inclina: number; rebote: number; brazo: number; codo: number }) {
  return alternar(24, c => {
    let p: Pie;
    if (c < apoyo) { const u = c / apoyo, t = Math.max(0, (u - 0.6) / 0.4); p = { p: [0.075, PISO + 0.07 * t, largo * (1 - 2 * u) + 0.02], punta: 38 * t - 14 * Math.max(0, 1 - u * 5), giro: 4, dedosPlanos: t > 0 }; }
    else { const u = (c - apoyo) / (1 - apoyo), s = Math.sin(u * Math.PI); p = { p: [0.075, PISO + 0.07 * (1 - u) + alto * s * (1 - 0.35 * u), -largo + 2 * largo * (0.5 - 0.5 * Math.cos(u * Math.PI)) + 0.02], punta: 38 * (1 - u) + (alto > 0.2 ? 40 * s * (1 - u) : 0) - 14 * u, giro: 4, dedosPlanos: false }; }
    // El brazo va al contrario de su pierna.
    const b = -Math.cos((c - apoyo * 0.05) * 2 * Math.PI);
    return { pie: p, mano: { p: [0.02, codo + 0.05 * Math.max(0, b), 0.08 + brazo * b], rel: true, codo: [0.25, -0.2, -1] } };
  }, c => ({ cadera: [0, (alto > 0.2 ? 0.755 : 0.795) + rebote * Math.cos((c - apoyo / 2) * 4 * Math.PI) * (alto > 0.2 ? -1 : 1), 0], inclina, columna: 0, cabeza: 0, torsion: 7 * Math.cos(c * 2 * Math.PI), puno: 0.85 }));
}
const marchar = () => alternar(20, c => {
  const u = Math.max(0, Math.sin(c * 2 * Math.PI));
  return { pie: { p: [0.09, PISO + 0.38 * u, 0.15 * u], punta: 16 * u, giro: 3 }, mano: { p: [0.03, -0.24 + 0.06 * u, 0.1 - 0.16 * Math.sin(c * 2 * Math.PI)], rel: true, codo: [0.25, -0.2, -1] } };
}, () => ({ cadera: [0, 0.812, 0], inclina: 2, columna: 0, cabeza: 0, puno: 0.85 }));
const vuelta = (n: number, f: (a: number) => Partial<Pose>): [number, Partial<Pose>][] => Array.from({ length: n + 1 }, (_, i) => [i / n, f((i / n) * 2 * Math.PI)]);

const flex0 = recta(0.49, -1.12), flex1 = recta(0.2, -1.12);
const inc0 = recta(0.9, -0.95), inc1 = recta(0.66, -0.95);
const tabla = recta(0.29, -1.15);

export const MOVIMIENTOS = {
  // ── Piernas: rodilla ──
  sentadilla: {
    modo: 'repite', tiempos: [1.6, 0.3, 1.2, 0.3], camara: { giro: 55 },
    momentos: [[0, { ...DE_PIE, pie: pie(0.14, 0.02, { giro: 14 }), mano: { p: [-0.02, -0.33, 0.24], rel: true, codo: [0.4, -1, -0.4] } }],
      [1, { cadera: [0, 0.42, -0.21], inclina: 38, columna: -6, cabeza: -22, mano: { p: [-0.08, -0.03, 0.42], rel: true, codo: [0.4, -1, -0.4] } }]],
  },
  'sentadilla-banco': {
    modo: 'repite', tiempos: [1.8, 0.5, 1.2, 0.3], camara: { giro: 62 }, equipo: [{ t: 'banco', p: [0, 0, -0.42], largo: 0.4, ancho: 0.7, alto: 0.4 }],
    momentos: [[0, { ...DE_PIE, pie: pie(0.14, 0.02, { giro: 12 }), mano: { p: [-0.02, -0.33, 0.24], rel: true, codo: [0.4, -1, -0.4] } }],
      [1, { cadera: [0, 0.5, -0.33], inclina: 32, columna: -4, cabeza: -16, mano: { p: [-0.08, -0.03, 0.42], rel: true, codo: [0.4, -1, -0.4] } }]],
  },
  'sentadilla-copa': {
    modo: 'repite', tiempos: [1.8, 0.3, 1.2, 0.3], camara: { giro: 45 }, equipo: [{ t: 'copa' }],
    momentos: [[0, { ...DE_PIE, puno: 0.5, pie: pie(0.15, 0.02, { giro: 16 }), mano: { p: [-0.11, -0.13, 0.2], rel: true, tor: true, codo: [0.3, -1, 0], dedos: [-0.35, 0.8, 0.5], nudillos: [0, 0.5, -0.85] } }],
      [1, { cadera: [0, 0.4, -0.17], inclina: 28, columna: -4, cabeza: -16 }]],
  },
  'sentadilla-barra': {
    modo: 'repite', tiempos: [2, 0.3, 1.2, 0.4], camara: { giro: 50 }, equipo: [{ t: 'barra', en: 'espalda' }],
    momentos: [[0, { ...DE_PIE, puno: 1, pie: pie(0.15, 0.02, { giro: 14 }), mano: { p: [0.17, -0.01, -0.06], rel: true, tor: true, codo: [0.35, -1, -0.45], dedos: [0, 0.95, -0.2], nudillos: PRONO } }],
      [1, { cadera: [0, 0.42, -0.24], inclina: 42, columna: -6, cabeza: -26 }]],
  },
  prensa: {
    modo: 'repite', tiempos: [1.2, 0.3, 1.8, 0.2], camara: { giro: 72, centro: [0, 0.5, -0.2] }, equipo: [{ t: 'prensa' }],
    momentos: [[0, { cadera: [0, 0.32, -0.3], inclina: -42, columna: 8, cabeza: 14, puno: 0.9, mano: { p: [0.25, 0.33, -0.28], codo: [0.6, 0, -1], dedos: ABAJO, nudillos: FRENTE }, pie: { p: [0.14, 0.64, -0.02], rodilla: [0.35, 1, -1], punta: -132, giro: 0 } }],
      [1, { pie: { p: [0.14, 0.82, 0.18], rodilla: [0.2, 1, -1], punta: -132, giro: 0 } }]],
  },
  'zancada-atras': {
    modo: 'repite', tiempos: [1.5, 0.3, 1.2, 0.3], camara: { giro: 68 },
    momentos: [[0, { ...DE_PIE, mano: manosPecho, pie: pie(0.09, 0.08), pieD: pie(-0.09, 0.08) }],
      [0.5, { cadera: [0, 0.71, -0.06], inclina: 5, pieD: { p: [-0.09, 0.17, -0.27], punta: 35, dedosPlanos: true } }],
      [1, { cadera: [0, 0.47, -0.16], inclina: 8, pieD: { p: [-0.09, 0.15, -0.6], punta: 62, dedosPlanos: true, rodilla: [0, -0.6, 1] } }]],
  },
  'subida-cajon': {
    modo: 'repite', tiempos: [1.5, 0.3, 1.5, 0.3], camara: { giro: 62, alto: 2.2 }, equipo: [{ t: 'cajon', p: [0, 0, 0.32], alto: 0.3 }],
    momentos: [[0, { ...DE_PIE, cadera: [0, 0.79, 0], inclina: 10, mano: { p: [0, -0.2, 0.2], rel: true, codo: [0.3, -0.4, -1] }, pie: { p: [0.1, 0.37, 0.26] }, pieD: { p: [-0.1, PISO, -0.08], dedosPlanos: true } }],
      [0.45, { cadera: [0, 0.93, 0.16], inclina: 20, pieD: { p: [-0.1, 0.22, -0.1], punta: 40, dedosPlanos: false } }],
      [0.8, { cadera: [0, 1.06, 0.24], inclina: 6, pieD: { p: [-0.1, 0.46, 0.14], punta: 15, dedosPlanos: false } }],
      [1, { cadera: [0, 1.115, 0.27], inclina: 0, pieD: { p: [-0.1, 0.37, 0.28], punta: 0, dedosPlanos: false } }]],
  },
  // ── Piernas: cadera ──
  'puente-gluteo': {
    modo: 'repite', tiempos: [1.2, 0.8, 1.4, 0.3], camara: { giro: 78, centro: [0, 0.3, -0.05], ancho: 1.7 }, equipo: [{ t: 'colchoneta', z: -0.2 }],
    momentos: [[0, boca_arriba], [1, { cadera: [0, 0.3, 0.02], inclina: -114, cabeza: 24 }]],
  },
  'peso-muerto-rumano': {
    modo: 'repite', tiempos: [2, 0.3, 1.3, 0.3], camara: { giro: 72 }, equipo: [{ t: 'mancuernas' }],
    momentos: [[0, { ...DE_PIE, puno: 1, mano: { p: [0.0, -0.43, 0.09], rel: true, codo: [0.4, 0, -1], dedos: ABAJO, nudillos: PRONO } }], [1, { ...bisagra, mano: { p: [0.0, -0.43, -0.03], rel: true, codo: [0.4, 0, -1], dedos: ABAJO, nudillos: PRONO } }]],
  },
  'peso-muerto': {
    modo: 'repite', tiempos: [1.4, 0.4, 1.8, 0.3], camara: { giro: 58 }, equipo: [{ t: 'barra', en: 'manos' }],
    momentos: [[0, { cadera: [0, 0.5, -0.23], inclina: 56, columna: -5, cabeza: -26, puno: 1, mano: { p: [0.07, -0.43, -0.03], rel: true, codo: [0.4, 0, -1], dedos: ABAJO, nudillos: PRONO }, pie: pie(0.11, 0.02, { giro: 8 }) }],
      [0.55, { cadera: [0, 0.7, -0.2], inclina: 46, cabeza: -18, mano: { p: [0.07, -0.43, 0.01], rel: true, codo: [0.4, 0, -1], dedos: ABAJO, nudillos: PRONO } }],
      [1, { cadera: [0, 0.815, 0], inclina: 0, columna: 0, cabeza: 0, mano: { p: [0.07, -0.425, 0.1], rel: true, codo: [0.4, 0, -1], dedos: ABAJO, nudillos: PRONO } }]],
  },
  'peso-muerto-una-pierna': {
    modo: 'repite', tiempos: [2, 0.4, 1.5, 0.4], camara: { giro: 75, ancho: 1.8 },
    momentos: [[0, { ...DE_PIE, mano: { p: [0.02, -0.42, 0.08], rel: true, codo: [0.3, 0, -1] }, pie: pie(0.05, 0), pieD: { p: [-0.09, 0.1, -0.06], punta: 15 } }],
      [1, { cadera: [0, 0.78, -0.07], inclina: 78, columna: -3, cabeza: -26, mano: { p: [0.02, -0.42, 0], rel: true, codo: [0.3, 0, -1] }, pieD: { p: [-0.09, 0.76, -0.8], rodilla: ABAJO, punta: 85 } }]],
  },
  'empuje-cadera': {
    modo: 'repite', tiempos: [1.2, 0.7, 1.6, 0.3], camara: { giro: 68, centro: [0, 0.4, -0.1], ancho: 1.7 }, equipo: [{ t: 'banco', p: [0, 0, -0.56], largo: 0.36, ancho: 1.1, alto: 0.37 }, { t: 'barra', en: 'cadera' }],
    momentos: [[0, { cadera: [0, 0.2, -0.04], inclina: -48, columna: 0, cabeza: 26, puno: 1, mano: { p: [0.27, 0.31, 0.02], codo: [1, 0, -0.6], dedos: [0, -0.4, 1], nudillos: PRONO }, pie: pie(0.14, 0.42, { rodilla: [0.15, 1, 0.2] }) }],
      [1, { cadera: [0, 0.46, 0], inclina: -90, cabeza: 30, mano: { p: [0.27, 0.55, -0.08], codo: [1, 0, -0.6], dedos: [0, 0.1, 1], nudillos: PRONO } }]],
  },
  'elevacion-talones': {
    modo: 'repite', tiempos: [0.9, 0.6, 1.3, 0.2], camara: { giro: 78, alto: 1.15, centro: [0, 0.5, 0] },
    momentos: [[0, DE_PIE], [1, { cadera: [0, 0.885, 0.03], pie: { p: [0.1, 0.145, 0.03], punta: 38, dedosPlanos: true } }]],
  },
  // ── Empujar ──
  flexion: {
    modo: 'repite', tiempos: [1.5, 0.2, 1.1, 0.3], camara: { giro: 66, centro: [0, 0.3, -0.35], ancho: 1.9 }, equipo: [{ t: 'colchoneta', z: -0.35, largo: 1.9 }],
    momentos: [[0, { ...sinZ(flex0), columna: 0, cabeza: -12, puno: 0, mano: palmaPiso(0.22, 0.05, flex0.z + 0.02) }], [1, { ...sinZ(flex1), cabeza: -14 }]],
  },
  'flexion-inclinada': {
    modo: 'repite', tiempos: [1.5, 0.2, 1.1, 0.3], camara: { giro: 66, centro: [0, 0.5, -0.3], ancho: 1.8 }, equipo: [{ t: 'banco', p: [0, 0, inc0.z + 0.1], largo: 0.36, ancho: 1, alto: 0.44 }],
    momentos: [[0, { ...sinZ(inc0), columna: 0, cabeza: -10, puno: 0, mano: palmaPiso(0.22, 0.485, inc0.z + 0.04) }], [1, { ...sinZ(inc1), cabeza: -12 }]],
  },
  'flexion-pica': {
    modo: 'repite', tiempos: [1.5, 0.2, 1.2, 0.3], camara: { giro: 74, centro: [0, 0.42, 0], ancho: 1.6 }, equipo: [{ t: 'colchoneta', z: 0 }],
    momentos: [[0, { cadera: [0, 0.8, -0.14], inclina: 146, columna: 0, cabeza: 0, puno: 0, mano: palmaPiso(0.2, 0.05, 0.34, [0.6, 0.4, -0.6]), pie: { p: [0.1, 0.15, -0.5], punta: 52, giro: 0, dedosPlanos: true } }], [1, { cadera: [0, 0.68, -0.07], inclina: 152 }]],
  },
  'press-mancuernas': {
    modo: 'repite', tiempos: [1.1, 0.3, 1.7, 0.2], camara: { giro: 52, centro: [0, 0.55, -0.2], ancho: 1.7 }, equipo: [BANCO_PLANO, { t: 'mancuernas' }],
    momentos: [[0, enBanco], [1, { mano: { p: [0.03, 0.42, 0.02], rel: true, codo: [0.7, -1, 0.25], dedos: ARRIBA, nudillos: PRONO } }]],
  },
  'press-banca': {
    modo: 'repite', tiempos: [1.1, 0.3, 1.8, 0.2], camara: { giro: 48, centro: [0, 0.55, -0.2], ancho: 1.9 }, equipo: [BANCO_PLANO, { t: 'barra', en: 'manos' }],
    momentos: [[0, { ...enBanco, mano: { ...enBanco.mano, p: [0.15, 0.1, 0.12] } }], [1, { mano: { p: [0.14, 0.4, 0], rel: true, codo: [0.7, -1, 0.25], dedos: ARRIBA, nudillos: PRONO } }]],
  },
  'press-hombro': {
    modo: 'repite', tiempos: [1.1, 0.3, 1.6, 0.2], camara: { giro: 28, alto: 2.15 }, equipo: [{ t: 'mancuernas' }],
    momentos: [[0, { ...DE_PIE, puno: 1, mano: { p: [0.11, 0.04, 0.06], rel: true, codo: [0.6, -1, 0.15], dedos: ARRIBA, nudillos: PRONO } }], [1, { mano: { p: [0.03, 0.43, 0.01], rel: true, codo: [1, -0.3, 0.1], dedos: ARRIBA, nudillos: PRONO } }]],
  },
  'elevacion-lateral': {
    modo: 'repite', tiempos: [1.1, 0.2, 1.6, 0.2], camara: { giro: 18, ancho: 1.7 }, equipo: [{ t: 'mancuernas' }],
    momentos: [[0, { ...DE_PIE, puno: 1, mano: { ...colgando, p: [0.09, -0.42, 0.03] } }], [0.5, { mano: { p: [0.31, -0.28, 0.06], rel: true, codo: [0.4, 0.3, -1], dedos: [0.75, -0.65, 0.1], nudillos: FRENTE } }], [1, { mano: { p: [0.42, -0.03, 0.07], rel: true, codo: [0.2, 0.3, -1], dedos: [1, -0.05, 0.1], nudillos: FRENTE } }]],
  },
  'extension-polea': {
    modo: 'repite', tiempos: [1, 0.4, 1.4, 0.2], camara: { giro: 62, alto: 2.15 }, equipo: [{ t: 'barra', en: 'manos', corta: 0.52 }, { t: 'polea', p: [0, 2.05, 0.36] }],
    momentos: [[0, { ...DE_PIE, inclina: 10, cabeza: -6, puno: 1, mano: { p: [-0.03, -0.13, 0.2], rel: true, codo: [0.12, -1, -0.45], dedos: [0, 0.35, 1], nudillos: PRONO } }], [1, { mano: { p: [0.0, -0.42, 0.09], rel: true, codo: [0.12, -0.3, -1], dedos: [0, -1, 0.35], nudillos: PRONO } }]],
  },
  'extension-cabeza': {
    modo: 'repite', tiempos: [1.1, 0.3, 1.6, 0.2], camara: { giro: 68, alto: 2.15 }, equipo: [{ t: 'copa' }],
    momentos: [[0, { ...DE_PIE, puno: 0.6, mano: { p: [-0.1, 0.13, -0.19], rel: true, codo: [0.15, 1, 0.5], dedos: [0, -0.3, -1], nudillos: [-0.6, 0.6, 0] } }], [1, { mano: { p: [-0.1, 0.42, -0.02], rel: true, codo: [0.3, 0.3, 1], dedos: [0, 1, -0.1], nudillos: [-0.6, 0, -0.6] } }]],
  },
  'fondos-banco': {
    modo: 'repite', tiempos: [1.4, 0.2, 1.1, 0.3], camara: { giro: 66, centro: [0, 0.45, 0.1], ancho: 1.6 }, equipo: [{ t: 'banco', p: [0, 0, -0.3], largo: 0.36, ancho: 1, alto: 0.42 }],
    momentos: [[0, { cadera: [0, 0.44, -0.02], inclina: 0, columna: 0, cabeza: 0, puno: 0.3, mano: { p: [0.19, 0.47, -0.2], codo: [0.1, 0, -1], dedos: [0, -0.35, 1], nudillos: PRONO }, pie: pie(0.12, 0.5, { rodilla: ARRIBA }) }], [1, { cadera: [0, 0.27, 0.02], inclina: 4 }]],
  },
  // ── Halar ──
  'remo-mancuernas': {
    modo: 'repite', tiempos: [1, 0.4, 1.5, 0.2], camara: { giro: 62 }, equipo: [{ t: 'mancuernas' }],
    momentos: [[0, { ...DE_PIE, ...bisagra, inclina: 62, cabeza: -22, puno: 1, mano: { p: [0.02, -0.42, 0], rel: true, codo: [0.2, 0.3, -1], dedos: ABAJO, nudillos: FRENTE } }], [1, { mano: { p: [0.07, -0.2, -0.16], rel: true, codo: [0.25, 1, -0.7], dedos: ABAJO, nudillos: FRENTE } }]],
  },
  'remo-mochila': {
    modo: 'repite', tiempos: [1, 0.5, 1.5, 0.2], camara: { giro: 62 }, equipo: [{ t: 'mochila' }],
    momentos: [[0, { ...DE_PIE, ...bisagra, inclina: 62, cabeza: -22, puno: 1, mano: { p: [-0.05, -0.41, 0], rel: true, codo: [0.3, 0.3, -1], dedos: ABAJO, nudillos: FRENTE } }], [1, { mano: { p: [-0.03, -0.22, -0.15], rel: true, codo: [0.35, 1, -0.7], dedos: ABAJO, nudillos: FRENTE } }]],
  },
  'remo-invertido': {
    modo: 'repite', tiempos: [1.1, 0.4, 1.6, 0.2], camara: { giro: 66, centro: [0, 0.5, 0.45], ancho: 1.8 }, equipo: [{ t: 'barraFija', y: 0.93, z: 0.31 }],
    momentos: [[0, { ...rectaSupina(0.52, 1.15), columna: 0, cabeza: 10, puno: 1, mano: { p: [0.24, 0.85, 0.3], codo: [0.6, -1, 0.1], dedos: ARRIBA, nudillos: PRONO } }], [1, { ...rectaSupina(0.76, 1.15), cabeza: 14 }]],
  },
  'remo-polea': {
    modo: 'repite', tiempos: [1, 0.5, 1.5, 0.2], camara: { giro: 68, centro: [0, 0.6, 0.35], ancho: 1.7 }, equipo: [{ t: 'banco', p: [0, 0, 0], largo: 0.5, ancho: 0.4, alto: 0.34 }, { t: 'polea', p: [0, 0.72, 1.15] }, { t: 'barra', en: 'manos', corta: 0.46 }, { t: 'apoyaPies' }],
    momentos: [[0, { cadera: [0, 0.44, 0], inclina: 14, columna: 4, cabeza: -8, puno: 1, mano: { p: [-0.03, -0.12, 0.41], rel: true, codo: [0.3, -0.6, -1], dedos: FRENTE, nudillos: PRONO }, pie: { p: [0.13, 0.22, 0.62], rodilla: ARRIBA, punta: -35, giro: 0 } }], [1, { inclina: -4, columna: -5, cabeza: 4, mano: { p: [0.0, -0.24, 0.1], rel: true, codo: [0.3, -0.35, -1], dedos: FRENTE, nudillos: PRONO } }]],
  },
  'jalon-pecho': {
    modo: 'repite', tiempos: [1.1, 0.4, 1.7, 0.2], camara: { giro: 38, alto: 2.2 }, equipo: [{ t: 'banco', p: [0, 0, 0], largo: 0.4, ancho: 0.42, alto: 0.42 }, { t: 'polea', p: [0, 2.1, 0.16] }, { t: 'barra', en: 'manos', corta: 0.95 }],
    momentos: [[0, { ...sentado, inclina: -4, cabeza: -4, puno: 1, mano: { p: [0.17, 0.38, 0.08], rel: true, codo: [0.7, -1, 0], dedos: ARRIBA, nudillos: PRONO } }], [1, { inclina: -16, columna: -6, cabeza: 4, mano: { p: [0.17, -0.02, 0.19], rel: true, codo: [0.5, -1, -0.4], dedos: ARRIBA, nudillos: PRONO } }]],
  },
  dominada: {
    modo: 'repite', tiempos: [1.4, 0.4, 2, 0.3], camara: { giro: 150, alto: 2.4, centro: [0, 1.25, 0] }, equipo: PALANCA,
    momentos: [[0, colgado(1.015)], [1, { cadera: [0, 1.37, 0.03], inclina: -14, columna: -8, cabeza: 6 }]],
  },
  'dominada-negativa': {
    modo: 'repite', tiempos: [0.9, 0.5, 5, 0.4], camara: { giro: 150, alto: 2.4, centro: [0, 1.25, 0] }, equipo: PALANCA,
    momentos: [[0, colgado(1.015)], [1, { cadera: [0, 1.37, 0.03], inclina: -14, columna: -8, cabeza: 6 }]],
  },
  colgarse: {
    modo: 'repite', tiempos: [0.9, 1.4, 1, 0.8], camara: { giro: 160, alto: 2.4, centro: [0, 1.25, 0] }, equipo: PALANCA,
    momentos: [[0, colgado(1.015)], [1, { cadera: [0, 1.035, 0.01], inclina: -5, columna: -5 }]],
  },
  curl: {
    modo: 'repite', tiempos: [1, 0.3, 1.6, 0.2], camara: { giro: 40 }, equipo: [{ t: 'mancuernas' }],
    momentos: [[0, { ...DE_PIE, puno: 1, mano: { p: [0.05, -0.43, 0.04], rel: true, codo: [0.12, -0.3, -1], dedos: ABAJO, nudillos: [0.7, 0, 0.7] } }], [0.5, { mano: { p: [0.05, -0.25, 0.21], rel: true, codo: [0.1, -1, -0.5], dedos: [0, 0, 1], nudillos: SUPINO } }], [1, { mano: { p: [0.04, -0.06, 0.13], rel: true, codo: [0.1, -1, 0.05], dedos: [0, 0.9, 0.2], nudillos: SUPINO } }]],
  },
  // ── Abdomen y espalda baja ──
  plancha: {
    modo: 'quieto', tiempos: [1.8, 0, 1.8, 0], camara: { giro: 66, centro: [0, 0.25, -0.4], ancho: 1.9 }, equipo: [{ t: 'colchoneta', z: -0.4, largo: 1.9 }],
    momentos: [[0, { ...sinZ(tabla), columna: 0, cabeza: -6, puno: 0.8, mano: { p: [0.1, 0.05, tabla.z + 0.19], codo: [0.1, -1, -0.2], dedos: FRENTE, nudillos: [-0.3, 1, 0] } }], [1, { columna: 2 }]],
  },
  'plancha-lateral': {
    modo: 'quieto', tiempos: [1.8, 0, 1.8, 0], camara: { giro: 12, centro: [0.1, 0.35, 0], ancho: 1.8 }, equipo: [{ t: 'colchoneta', x: true, largo: 1.8 }],
    momentos: [[0, { cadera: [0, 0.3, 0], inclina: 0, ladea: 74, columna: 0, cabeza: 0, puno: 0.5,
      mano: { p: [0.02, 0.42, 0], rel: true, codo: [0, 0, -1] }, manoD: { p: [-0.46, 0.05, 0.2], codo: [0, -1, -0.1], dedos: FRENTE, nudillos: [-0.2, 1, 0] },
      pie: { p: [0.7, 0.15, 0.02], rodilla: FRENTE, ladea: 74, giro: 0 }, pieD: { p: [0.7, 0.07, -0.02], rodilla: FRENTE, ladea: 74, giro: 0 } }], [1, { cadera: [0, 0.31, 0] }]],
  },
  'bicho-muerto': {
    modo: 'ciclo', tiempos: [6, 0, 0, 0], camara: { giro: 68, centro: [0, 0.35, 0], ancho: 1.8 }, equipo: [{ t: 'colchoneta', z: 0, largo: 1.8 }],
    momentos: (() => {
      const m: Mano = { p: [0, 0.42, 0], rel: true, codo: [1, 0, 0] }, md: Mano = { p: [0, 0.42, 0], rel: true, codo: [-1, 0, 0] };
      const pi: Pie = { p: [0.1, 0.46, 0.36], rodilla: [0, 1, -0.4], punta: -10 }, pd: Pie = { p: [-0.1, 0.46, 0.36], rodilla: [0, 1, -0.4], punta: -10 };
      const c: Partial<Pose> = { ...boca_arriba, mano: m, manoD: md, pie: pi, pieD: pd };
      return [[0, c], [0.22, { ...c, manoD: { p: [0, 0.08, -0.41], rel: true, codo: [-1, 0, 0] }, pie: { p: [0.1, 0.17, 0.73], rodilla: ARRIBA, punta: -20 } }], [0.28, { ...c, manoD: { p: [0, 0.08, -0.41], rel: true, codo: [-1, 0, 0] }, pie: { p: [0.1, 0.17, 0.73], rodilla: ARRIBA, punta: -20 } }], [0.5, c],
        [0.72, { ...c, mano: { p: [0, 0.08, -0.41], rel: true, codo: [1, 0, 0] }, pieD: { p: [-0.1, 0.17, 0.73], rodilla: ARRIBA, punta: -20 } }], [0.78, { ...c, mano: { p: [0, 0.08, -0.41], rel: true, codo: [1, 0, 0] }, pieD: { p: [-0.1, 0.17, 0.73], rodilla: ARRIBA, punta: -20 } }], [1, c]] as [number, Partial<Pose>][];
    })(),
  },
  abdominal: {
    modo: 'repite', tiempos: [1, 0.4, 1.4, 0.2], camara: { giro: 74, centro: [0, 0.25, -0.1], ancho: 1.6 }, equipo: [{ t: 'colchoneta', z: -0.15 }],
    momentos: [[0, { ...boca_arriba, puno: 0.2, mano: { p: [-0.07, 0.14, 0.03], rel: true, tor: true, codo: [1, 0.3, 0.1] } }], [1, { columna: 46, cabeza: 14 }]],
  },
  'perro-pajaro': {
    modo: 'ciclo', tiempos: [6, 0, 0, 0], camara: { giro: 72, centro: [0, 0.35, 0.05], ancho: 1.9 }, equipo: [{ t: 'colchoneta', z: 0.05, largo: 1.4 }],
    momentos: (() => {
      const md = palmaPiso(-0.15, 0.05, 0.44, [-0.2, 0, -1]); md.nudillos = [1, 0, 0];
      const pd: Pie = { ...cuadrupedia.pie, p: [-0.1, 0.065, -0.35] };
      const c: Partial<Pose> = { ...cuadrupedia, manoD: md, pieD: pd };
      const x1: Partial<Pose> = { ...c, manoD: { p: [-0.02, 0.05, 0.42], rel: true, codo: [-1, -0.4, 0], dedos: FRENTE, nudillos: [0.3, 1, 0] }, pie: { p: [0.1, 0.46, -0.73], rodilla: ABAJO, punta: 80 } };
      const x2: Partial<Pose> = { ...c, mano: { p: [0.02, 0.05, 0.42], rel: true, codo: [1, -0.4, 0], dedos: FRENTE, nudillos: [-0.3, 1, 0] }, pieD: { p: [-0.1, 0.46, -0.73], rodilla: ABAJO, punta: 80 } };
      return [[0, c], [0.18, x1], [0.32, x1], [0.5, c], [0.68, x2], [0.82, x2], [1, c]] as [number, Partial<Pose>][];
    })(),
  },
  // ── Calentar y soltar ──
  'gato-vaca': {
    modo: 'repite', tiempos: [2, 0.5, 2, 0.5], camara: { giro: 78, centro: [0, 0.35, 0.1], ancho: 1.5 }, equipo: [{ t: 'colchoneta', z: 0.05, largo: 1.4 }],
    momentos: [[0, { ...cuadrupedia, inclina: 104, columna: -34, cabeza: -30 }], [1, { cadera: [0, 0.43, 0.04], inclina: 34, columna: 78, cabeza: 26 }]],
  },
  marcha: { modo: 'ciclo', tiempos: [1.5, 0, 0, 0], camara: { giro: 45 }, momentos: marchar() },
  'circulos-brazos': {
    modo: 'ciclo', tiempos: [2.6, 0, 0, 0], camara: { giro: 38, alto: 2.15 },
    momentos: vuelta(16, a => ({ ...DE_PIE, mano: { p: [0.12, -0.41 * Math.cos(a), 0.4 * Math.sin(a)], rel: true, codo: [1, -0.2, -0.2] } })),
  },
  'estirar-isquios': {
    modo: 'quieto', tiempos: [2.2, 0, 2.2, 0], camara: { giro: 72 },
    momentos: [[0, { ...DE_PIE, cadera: [0, 0.71, -0.16], inclina: 38, columna: 0, cabeza: -10, mano: { p: [0.1, 0.63, 0.03], codo: [0.5, 0.3, -1] }, pie: { p: [0.09, 0.08, 0.26], punta: -28, rodilla: FRENTE }, pieD: { p: [-0.09, PISO, -0.1] } }], [1, { inclina: 44 }]],
  },
  'estirar-cuadriceps': {
    modo: 'quieto', tiempos: [2.2, 0, 2.2, 0], camara: { giro: 78 },
    momentos: [[0, { ...DE_PIE, puno: 0.6, mano: { p: [0.36, -0.14, 0.12], rel: true, codo: [0.3, -1, 0] }, manoD: { p: [-0.12, 0.88, -0.24], codo: [-0.4, 0, -1], dedos: [0.1, -1, -0.15], nudillos: [0, -0.15, 1] }, pie: pie(0.06, 0), pieD: { p: [-0.08, 0.75, -0.2], rodilla: [0, -1, 0.3], punta: 190 } }], [1, { inclina: -2 }]],
  },
  nino: {
    modo: 'quieto', tiempos: [2.4, 0, 2.4, 0], camara: { giro: 74, centro: [0, 0.2, 0.2], ancho: 1.6 }, equipo: [{ t: 'colchoneta', z: 0.15, largo: 1.6 }],
    momentos: [[0, { cadera: [0, 0.25, -0.24], inclina: 82, columna: 16, cabeza: -4, puno: 0, mano: palmaPiso(0.14, 0.05, 0.55, [1, 0.3, 0]), pie: { p: [0.1, 0.065, -0.31], rodilla: [0.25, 0.1, 1], punta: 160, giro: 0 } }], [1, { columna: 20 }]],
  },
  // ── Cardio ──
  caminar: { modo: 'ciclo', tiempos: [1.1, 0, 0, 0], camara: { giro: 55 }, momentos: andar({ largo: 0.21, alto: 0.09, apoyo: 0.6, inclina: 3, rebote: 0.018, brazo: 0.17, codo: -0.4 }) },
  trotar: { modo: 'ciclo', tiempos: [0.72, 0, 0, 0], camara: { giro: 58 }, momentos: andar({ largo: 0.24, alto: 0.3, apoyo: 0.38, inclina: 9, rebote: 0.05, brazo: 0.2, codo: -0.23 }) },
  'subir-escaleras': {
    modo: 'ciclo', tiempos: [3.4, 0, 0, 0], camara: { giro: 62, alto: 2.1 }, equipo: [{ t: 'cajon', p: [0, 0, 0.32], alto: 0.2 }],
    momentos: (() => {
      const m = (z: number): Mano => ({ p: [0.03, -0.25, z], rel: true, codo: [0.25, -0.3, -1] });
      const ab: Partial<Pose> = { ...DE_PIE, inclina: 3, mano: m(0.12), pie: { p: [0.1, PISO, -0.06], punta: 0 }, pieD: { p: [-0.1, PISO, -0.06], punta: 0 } };
      const s = 0.27;
      return [[0, ab], [0.12, { ...ab, inclina: 8, pie: { p: [0.1, 0.36, 0.14], punta: 5 } }], [0.22, { ...ab, cadera: [0, 0.8, 0.06], inclina: 12, pie: { p: [0.1, s, 0.26], punta: 0 } }],
        [0.38, { ...ab, cadera: [0, 0.98, 0.22], inclina: 5, pie: { p: [0.1, s, 0.26], punta: 0 }, pieD: { p: [-0.1, 0.36, 0.1], punta: 20 } }], [0.5, { ...ab, cadera: [0, 1.015, 0.26], pie: { p: [0.1, s, 0.26], punta: 0 }, pieD: { p: [-0.1, s, 0.26], punta: 0 } }],
        [0.64, { ...ab, cadera: [0, 0.95, 0.16], inclina: 8, pie: { p: [0.1, 0.3, -0.02], punta: 25 }, pieD: { p: [-0.1, s, 0.26], punta: 0 } }], [0.76, { ...ab, cadera: [0, 0.8, 0.03], inclina: 10, pie: { p: [0.1, PISO, -0.06], punta: 0 }, pieD: { p: [-0.1, s, 0.26], punta: 0 } }],
        [0.88, { ...ab, inclina: 5, pieD: { p: [-0.1, 0.3, 0.02], punta: 15 } }], [1, ab]] as [number, Partial<Pose>][];
    })(),
  },
  bicicleta: {
    modo: 'ciclo', tiempos: [1, 0, 0, 0], camara: { giro: 78, centro: [0, 0.75, 0.15], ancho: 1.6 }, equipo: [{ t: 'bici' }],
    momentos: vuelta(24, a => {
      const p = (f: number, x: number): Pie => ({ p: [x, 0.4 + 0.15 * Math.cos(f), 0.2 + 0.15 * Math.sin(f)], punta: 12 + 8 * Math.sin(f), giro: 0 });
      return { cadera: [0, 0.94, -0.06], inclina: 36, columna: 14, cabeza: -28, puno: 0.9, mano: { p: [0.2, 1.1, 0.55], codo: [0.6, -1, -0.2], dedos: [0, -0.25, 1], nudillos: PRONO }, pie: p(a, 0.1), pieD: p(a + Math.PI, -0.1) };
    }),
  },
  'saltar-lazo': {
    modo: 'ciclo', tiempos: [0.62, 0, 0, 0], camara: { giro: 35, alto: 2.2 }, equipo: [{ t: 'lazo' }],
    momentos: vuelta(16, a => {
      const h = Math.max(0, Math.sin(a)) * 0.09, b = Math.max(0, -Math.sin(a)) * 0.05;
      return { ...DE_PIE, cadera: [0, 0.8 + h - b, 0], puno: 1, mano: { p: [0.17, -0.27, 0.14], rel: true, codo: [0.2, -0.3, -1], dedos: [0.8, -0.1, 0.5], nudillos: [0, 0.3, 1] }, pie: { p: [0.07, PISO + 0.03 + h, 0], punta: 14 + h * 220, giro: 3, dedosPlanos: false } };
    }),
  },
} satisfies Record<string, Movimiento>;

export type IdMovimiento = keyof typeof MOVIMIENTOS;
export const movimiento = (id: string): Movimiento | null => (MOVIMIENTOS as Record<string, Movimiento>)[id] ?? null;

const suave = (t: number) => t * t * (3 - 2 * t);
/** Dónde va la repetición (0–1) a los `s` segundos. */
export function avanceDe(m: Movimiento, s: number): number {
  const [a, b, c, d] = m.tiempos;
  if (m.modo === 'ciclo') return (s / a) % 1;
  let t = s % (a + b + c + d);
  if (t < a) return suave(t / a);
  if ((t -= a) < b) return 1;
  if ((t -= b) < c) return suave(1 - t / c);
  return 0;
}

const completas = new Map<Movimiento, [number, Pose][]>();
export function poseDe(m: Movimiento, t: number): Pose {
  let l = completas.get(m);
  if (!l) {
    let ant = {} as Pose;
    l = m.momentos.map(([c, p]) => [c, (ant = { ...ant, ...p })]);
    completas.set(m, l);
  }
  let i = 0;
  while (i < l.length - 2 && t > l[i + 1][0]) i++;
  const [t0, a] = l[i], [t1, b] = l[i + 1];
  const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  // En las listas densas (ciclos) la mezcla es recta; entre pocas poses, suave en las esquinas.
  return mezclar(a, b, m.modo === 'ciclo' && l.length < 12 ? suave(u) : u);
}
