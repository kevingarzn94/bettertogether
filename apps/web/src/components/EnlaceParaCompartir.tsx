import { useState } from 'react';
import { Icono } from './Icono';

const puedeCompartir = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

/** Un enlace con «Copiar enlace» y, donde el navegador lo permite (el celular), «Compartir» (WhatsApp, mensajes…). */
export function EnlaceParaCompartir({ url, titulo, texto }: { url: string; titulo: string; texto: string }) {
  const [estado, setEstado] = useState<string>('');

  const copiar = async () => {
    try { await navigator.clipboard.writeText(url); setEstado('Enlace copiado.'); }
    catch { setEstado('No se pudo copiar: selecciona el enlace y cópialo a mano.'); }
  };
  const compartir = async () => {
    try { await navigator.share({ title: titulo, text: texto, url }); setEstado(''); }
    catch (e) { if ((e as Error)?.name !== 'AbortError') setEstado('No se pudo abrir «Compartir». Copia el enlace.'); }
  };

  return (
    <div className="enlace-compartir">
      <code className="enlace-compartir__url">{url}</code>
      <div className="acciones">
        {puedeCompartir() && (
          <button type="button" className="boton boton--principal" onClick={() => void compartir()}><Icono nombre="flecha" tam={18} /> Compartir</button>
        )}
        <button type="button" className="boton boton--borde" onClick={() => void copiar()}>Copiar enlace</button>
      </div>
      <p className="nota" role="status" aria-live="polite">{estado}</p>
    </div>
  );
}
