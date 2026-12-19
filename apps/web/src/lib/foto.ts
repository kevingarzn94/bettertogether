// Prepara la foto de perfil en el navegador: respeta la orientación de la cámara, recorta a cuadrado,
// reduce a 512 px y reencodifica en WebP. Canvas solo guarda píxeles: el archivo nuevo no lleva EXIF
// (ni GPS ni datos de la cámara). Se comprueba con tieneExif() antes de subir, por si algún navegador lo copiara.
import { MAX_BYTES_FOTO, recorteCuadrado, tieneExif } from '@core/foto.ts';

export async function prepararFoto(archivo: File): Promise<Blob> {
  if (!archivo.type.startsWith('image/')) throw new Error('Elige una imagen.');
  const bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  try {
    const { sx, sy, s, destino } = recorteCuadrado(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = destino;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Este navegador no puede procesar la imagen.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, sx, sy, s, s, 0, 0, destino, destino);
    const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/webp', 0.85));
    if (!blob || blob.type !== 'image/webp') throw new Error('Este navegador no puede guardar WebP. Prueba con otro navegador.');
    if (blob.size > MAX_BYTES_FOTO) throw new Error('La foto quedó muy pesada. Prueba con otra.');
    if (tieneExif(new Uint8Array(await blob.arrayBuffer()))) throw new Error('La foto conserva metadatos; no se sube.');
    return blob;
  } finally {
    bitmap.close();
  }
}
