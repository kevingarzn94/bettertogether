// Prepara la foto de perfil en el navegador: respeta la orientación de la cámara, recorta a cuadrado,
// reduce a 512 px y reencodifica en WebP o, si el navegador no sabe (Safari en iPhone), en JPEG.
// Canvas solo guarda píxeles: el archivo nuevo no lleva EXIF (ni GPS ni datos de la cámara).
// Se comprueba con tieneExif() antes de subir, por si algún navegador lo copiara.
import { MAX_BYTES_FOTO, recorteCuadrado, tieneExif } from '@core/foto.ts';

/** Error con un mensaje para la persona: qué pasó y qué hacer. */
export class ErrorFoto extends Error {}

const esImagen = (a: File) => a.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|webp|gif|avif)$/i.test(a.name);

/** Decodifica la imagen. Si createImageBitmap no puede (p. ej. HEIC en algunos navegadores), prueba con <img>. */
async function decodificar(archivo: File): Promise<{ fuente: CanvasImageSource; ancho: number; alto: number; cerrar: () => void }> {
  try {
    const b = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
    return { fuente: b, ancho: b.width, alto: b.height, cerrar: () => b.close() };
  } catch {
    const url = URL.createObjectURL(archivo);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      return { fuente: img, ancho: img.naturalWidth, alto: img.naturalHeight, cerrar: () => URL.revokeObjectURL(url) };
    } catch {
      URL.revokeObjectURL(url);
      const formato = /\.(heic|heif)$/i.test(archivo.name) || /heic|heif/i.test(archivo.type) ? 'HEIC' : (archivo.type.replace('image/', '').toUpperCase() || 'desconocido');
      throw new ErrorFoto(`Este navegador no pudo abrir la foto (formato ${formato}). Prueba con otra foto o con una captura de pantalla de ella.`);
    }
  }
}

const codificar = (canvas: HTMLCanvasElement, tipo: string, calidad: number) =>
  new Promise<Blob | null>(r => canvas.toBlob(r, tipo, calidad));

export async function prepararFoto(archivo: File): Promise<Blob> {
  if (!esImagen(archivo)) throw new ErrorFoto('Ese archivo no es una imagen. Elige una foto del carrete o toma una nueva.');
  const img = await decodificar(archivo);
  try {
    const { sx, sy, s, destino } = recorteCuadrado(img.ancho, img.alto);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = destino;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ErrorFoto('Este navegador no deja preparar la foto. Prueba de nuevo o con otro navegador.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.fuente, sx, sy, s, s, 0, 0, destino, destino);
    // WebP si se puede; si no (Safari devuelve PNG), JPEG. El bucket «avatars» acepta los dos.
    let blob = await codificar(canvas, 'image/webp', 0.85);
    if (!blob || blob.type !== 'image/webp') blob = await codificar(canvas, 'image/jpeg', 0.86);
    if (!blob || blob.type !== 'image/jpeg' && blob.type !== 'image/webp') throw new ErrorFoto('Este navegador no pudo guardar la foto. Prueba de nuevo o con otro navegador.');
    if (blob.size > MAX_BYTES_FOTO) throw new ErrorFoto('La foto quedó muy pesada. Prueba con otra.');
    if (tieneExif(new Uint8Array(await blob.arrayBuffer()))) throw new ErrorFoto('La foto conserva datos de la cámara y por privacidad no se sube. Prueba con otra.');
    return blob;
  } finally {
    img.cerrar();
  }
}
