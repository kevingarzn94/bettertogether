import type { Ruta } from '../lib/router';
import { Icono, type NombreIcono } from './Icono';
import { salir, useSesion } from '../data/sesion';

export const SECCIONES: { ruta: Ruta; nombre: string; icono: NombreIcono }[] = [
  { ruta: '/', nombre: 'Inicio', icono: 'inicio' },
  { ruta: '/comida', nombre: 'Comida', icono: 'comida' },
  { ruta: '/mercado', nombre: 'Mercado', icono: 'mercado' },
  { ruta: '/movimiento', nombre: 'Movimiento', icono: 'movimiento' },
  { ruta: '/progreso', nombre: 'Progreso', icono: 'progreso' },
];

export function Navegacion({ ruta }: { ruta: Ruta }) {
  const { fase } = useSesion();
  return (
    <nav className="nav claro" aria-label="Secciones">
      <a className="nav__marca marca" href="#/" aria-label="Better Together, inicio">
        <span className="marca-aros" aria-hidden="true" />
        <span>Better <em>Together</em></span>
      </a>
      <ul>
        {SECCIONES.map(s => (
          <li key={s.ruta}>
            <a href={`#${s.ruta}`} aria-current={ruta === s.ruta ? 'page' : undefined}>
              <Icono nombre={s.icono} />
              <span>{s.nombre}</span>
            </a>
          </li>
        ))}
      </ul>
      <a className="nav__perfil" href="#/perfil" aria-current={ruta === '/perfil' ? 'page' : undefined}>
        <Icono nombre="perfil" />
        <span>Perfil</span>
      </a>
      {fase === 'con-sesion' && (
        <button type="button" className="nav__salir" onClick={() => void salir()} aria-label="Cerrar sesión" title="Cerrar sesión">
          <Icono nombre="salir" />
          <span>Salir</span>
        </button>
      )}
      {fase === 'sin-sesion' && (
        <a className="nav__salir nav__entrar" href="#/entrar" aria-label="Entrar a mi cuenta" title="Entrar a mi cuenta">
          <Icono nombre="entrar" />
          <span>Entrar</span>
        </a>
      )}
    </nav>
  );
}
