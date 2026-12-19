import { useState } from 'react';
import { useSesion } from '../data/sesion';
import { Icono } from './Icono';

const CLAVE = 'better-together:franja-cuenta:cerrada';
const cerrada = () => { try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; } };

/** Modo de prueba con cuentas disponibles y sin sesión: invita a crear cuenta. Si se cierra, no vuelve en este navegador. */
export function FranjaModoPrueba() {
  const { fase } = useSesion();
  const [oculta, setOculta] = useState(cerrada);
  if (fase !== 'sin-sesion' || oculta) return null;
  const cerrar = () => { try { localStorage.setItem(CLAVE, '1'); } catch { /* sin almacenamiento: solo por esta visita */ } setOculta(true); };
  return (
    <aside className="franja" aria-label="Modo de prueba">
      <p><strong>Modo de prueba</strong> · <a href="#/crear-cuenta">Crea tu cuenta</a> para guardar en la nube y compartir con tu hogar</p>
      <button type="button" className="franja__cerrar" onClick={cerrar} aria-label="Cerrar este aviso"><Icono nombre="cerrar" tam={18} /></button>
    </aside>
  );
}
