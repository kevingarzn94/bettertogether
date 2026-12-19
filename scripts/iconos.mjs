// npm run iconos → PNG de la app instalable a partir del mismo dibujo de apps/web/public/icon.svg
// (fondo tinta, aro blanco y aro coral). Sin dependencias: dibuja con supermuestreo y escribe PNG con zlib.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const TINTA = [0x10, 0x10, 0x10];
const BLANCO = [0xff, 0xff, 0xff];
const CORAL = [0xff, 0x9a, 0xa8];
const SS = 4; // 4×4 muestras por píxel

/** Dibujo en coordenadas 0–64, como el SVG. `escala`: tamaño del dibujo dentro del lienzo (las maskable dejan margen). */
function dibujar(lado, { redondeo, escala = 1 }) {
  const px = new Uint8Array(lado * lado * 4);
  const u = 64 / (lado * escala);
  const desfase = (64 - 64 * escala) / 2 / escala;
  const dentroDelFondo = (x, y) => {
    if (!redondeo) return true;
    const r = 16, cx = Math.min(Math.max(x, r), 64 - r), cy = Math.min(Math.max(y, r), 64 - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  };
  const aro = (x, y, cx) => Math.abs(Math.hypot(x - cx, y - 32) - 13) <= 2;
  for (let j = 0; j < lado; j++) {
    for (let i = 0; i < lado; i++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sj = 0; sj < SS; sj++) for (let si = 0; si < SS; si++) {
        // El lienzo completo es fondo; el dibujo (aros) se escala hacia el centro.
        const xl = ((i + (si + 0.5) / SS) / lado) * 64, yl = ((j + (sj + 0.5) / SS) / lado) * 64;
        if (!dentroDelFondo(xl, yl)) continue;
        const x = (i + (si + 0.5) / SS) * u - desfase, y = (j + (sj + 0.5) / SS) * u - desfase;
        const c = aro(x, y, 38) ? CORAL : aro(x, y, 26) ? BLANCO : TINTA;
        r += c[0]; g += c[1]; b += c[2]; a += 255;
      }
      const n = SS * SS, k = (j * lado + i) * 4;
      const al = a / n;
      px[k + 3] = Math.round(al);
      if (al) { px[k] = Math.round(r / (a / 255)); px[k + 1] = Math.round(g / (a / 255)); px[k + 2] = Math.round(b / (a / 255)); }
    }
  }
  return px;
}

const TABLA = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = TABLA[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function trozo(tipo, datos) {
  const t = Buffer.from(tipo, 'ascii');
  const largo = Buffer.alloc(4); largo.writeUInt32BE(datos.length);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(Buffer.concat([t, datos])));
  return Buffer.concat([largo, t, datos, c]);
}
function png(lado, px) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lado, 0); ihdr.writeUInt32BE(lado, 4); ihdr[8] = 8; ihdr[9] = 6; // RGBA de 8 bits
  const filas = Buffer.alloc(lado * (lado * 4 + 1));
  for (let j = 0; j < lado; j++) { filas[j * (lado * 4 + 1)] = 0; Buffer.from(px.buffer, j * lado * 4, lado * 4).copy(filas, j * (lado * 4 + 1) + 1); }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), trozo('IHDR', ihdr), trozo('IDAT', deflateSync(filas, { level: 9 })), trozo('IEND', Buffer.alloc(0))]);
}

const salida = new URL('../apps/web/public/', import.meta.url);
const iconos = [
  ['icon-192.png', 192, { redondeo: true }],
  ['icon-512.png', 512, { redondeo: true }],
  // Android recorta las «maskable» con su propia forma: fondo a sangre y dibujo dentro de la zona segura (80 %).
  ['icon-maskable-512.png', 512, { redondeo: false, escala: 0.8 }],
  // iOS redondea solo las esquinas: fondo a sangre.
  ['apple-touch-icon.png', 180, { redondeo: false, escala: 0.9 }],
];
for (const [nombre, lado, op] of iconos) {
  writeFileSync(new URL(nombre, salida), png(lado, dibujar(lado, op)));
  console.log(`  ${nombre} (${lado} px)`);
}
