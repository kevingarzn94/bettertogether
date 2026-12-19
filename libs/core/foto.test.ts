// Imágenes inventadas, armadas byte a byte (sin fotos reales).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LADO_FOTO, recorteCuadrado, tieneExif } from './foto.ts';

test('recorte cuadrado centrado y reducido a 512 px sin agrandar', () => {
  assert.deepEqual(recorteCuadrado(4000, 3000), { sx: 500, sy: 0, s: 3000, destino: LADO_FOTO });
  assert.deepEqual(recorteCuadrado(1080, 1920), { sx: 0, sy: 420, s: 1080, destino: 512 });
  assert.deepEqual(recorteCuadrado(300, 200), { sx: 50, sy: 0, s: 200, destino: 200 });
  assert.throws(() => recorteCuadrado(0, 10));
});

const jpeg = (conExif: boolean) => new Uint8Array([
  0xff, 0xd8,
  ...(conExif ? [0xff, 0xe1, 0x00, 0x0a, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x47, 0x50] : []), // APP1 «Exif» (con «GP» de GPS)
  0xff, 0xe0, 0x00, 0x06, 0x4a, 0x46, 0x49, 0x46, // APP0 JFIF
  0xff, 0xda, 0x00, 0x02, 0x00, 0xff, 0xd9,
]);

const chunk = (tipo: string, datos: number[]) => [...tipo].map(c => c.charCodeAt(0)).concat([datos.length, 0, 0, 0], datos, datos.length % 2 ? [0] : []);
const webp = (conExif: boolean) => {
  const cuerpo = [...'WEBP'].map(c => c.charCodeAt(0)).concat(chunk('VP8 ', [1, 2, 3, 4]), conExif ? chunk('EXIF', [9, 9, 9]) : []);
  return new Uint8Array([...'RIFF'].map(c => c.charCodeAt(0)).concat([cuerpo.length, 0, 0, 0], cuerpo));
};

test('detecta EXIF en JPEG y WebP (el canvas del navegador escribe archivos sin él)', () => {
  assert.equal(tieneExif(jpeg(true)), true);
  assert.equal(tieneExif(jpeg(false)), false);
  assert.equal(tieneExif(webp(true)), true);
  assert.equal(tieneExif(webp(false)), false);
  assert.equal(tieneExif(new Uint8Array([1, 2, 3])), false);
});
