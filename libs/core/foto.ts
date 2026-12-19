// Foto de perfil: recorte cuadrado centrado y tamaño final (la imagen se procesa en el navegador, apps/web/src/lib/foto.ts).
export const LADO_FOTO = 512;
export const MAX_BYTES_FOTO = 2 * 1024 * 1024; // igual que el límite del bucket «avatars»

/** Cuadrado centrado más grande que cabe en la imagen, y el lado final (sin agrandar imágenes pequeñas). */
export function recorteCuadrado(ancho: number, alto: number, lado = LADO_FOTO): { sx: number; sy: number; s: number; destino: number } {
  if (!(ancho > 0) || !(alto > 0)) throw new Error('Imagen sin tamaño');
  const s = Math.min(ancho, alto);
  return { sx: Math.floor((ancho - s) / 2), sy: Math.floor((alto - s) / 2), s, destino: Math.min(lado, s) };
}

/**
 * ¿El archivo trae metadatos EXIF (que pueden incluir la ubicación GPS)? Busca el marcador APP1 «Exif» de JPEG
 * o el bloque EXIF de WebP. Sirve para comprobar que la imagen reencodificada con canvas ya no los tiene:
 * canvas solo guarda píxeles, así que toBlob() escribe un archivo nuevo sin EXIF, sin GPS y sin datos de la cámara.
 */
export function tieneExif(bytes: Uint8Array): boolean {
  const esJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  if (esJpeg) {
    let i = 2;
    while (i + 4 < bytes.length && bytes[i] === 0xff) {
      const marca = bytes[i + 1];
      const largo = (bytes[i + 2] << 8) | bytes[i + 3];
      if (marca === 0xe1 && String.fromCharCode(...bytes.slice(i + 4, i + 8)) === 'Exif') return true;
      if (marca === 0xda) break; // empieza la imagen: ya no hay más encabezados
      i += 2 + largo;
    }
    return false;
  }
  const esWebp = String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if (esWebp) {
    for (let i = 12; i + 8 <= bytes.length;) {
      const tipo = String.fromCharCode(...bytes.slice(i, i + 4));
      if (tipo === 'EXIF') return true;
      const largo = bytes[i + 4] | (bytes[i + 5] << 8) | (bytes[i + 6] << 16) | (bytes[i + 7] << 24);
      i += 8 + largo + (largo % 2);
    }
  }
  return false;
}
