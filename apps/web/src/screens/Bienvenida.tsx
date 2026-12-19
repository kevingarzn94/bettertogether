import { useState } from 'react';
import { Orbita } from '../components/Orbita';
import { Icono } from '../components/Icono';
import { seguirSinCuenta } from '../data/sesion';

const ADELANTOS = [
  { titulo: 'Hoy', texto: '3 de 5 hábitos', clase: 'uno' },
  { titulo: 'Esta semana', texto: 'Menú griego y mexicano', clase: 'dos' },
  { titulo: 'Meta de habilidad', texto: 'Primera dominada · etapa 2', clase: 'tres' },
];

/** Con cuentas configuradas: «Crear cuenta» y «Iniciar sesión»; el modo local queda como enlace discreto. Sin Supabase: solo el modo local.
 *  `hayPerfiles`: este navegador tiene perfiles de prueba sin subir; «Probar sin cuenta» vuelve a ellos. */
export function Bienvenida({ conCuentas, hayPerfiles }: { conCuentas: boolean; hayPerfiles: boolean }) {
  const [juntar, setJuntar] = useState(false);
  const juntarAlPasar = {
    onPointerEnter: () => setJuntar(true), onPointerLeave: () => setJuntar(false),
    onFocus: () => setJuntar(true), onBlur: () => setJuntar(false),
  };
  return (
    <section className="bienvenida" aria-labelledby="bienvenida-titulo">
      <div className="bienvenida__escena" aria-hidden="true">
        <Orbita juntar={juntar} />
        {ADELANTOS.map(a => (
          <div key={a.clase} className={`adelanto adelanto--${a.clase}`}>
            <span>{a.titulo}</span>
            <strong>{a.texto}</strong>
          </div>
        ))}
      </div>
      <div className="bienvenida__contenido">
        <p className="eyebrow eyebrow--claro">Nuestro bienestar, a nuestro ritmo</p>
        <h1 id="bienvenida-titulo" className="titulo titulo--hero">Better <em>Together</em></h1>
        <p className="lead lead--claro">
          Comer rico sin repetir siempre lo mismo, saber exactamente qué comprar y movernos mejor. Cada quien con su meta, avanzando juntos.
        </p>
        {conCuentas ? (
          <div className="bienvenida__acciones">
            <a className="boton boton--principal boton--grande" href="#/crear-cuenta" {...juntarAlPasar}>
              Crear cuenta <Icono nombre="flecha" tam={20} />
            </a>
            <a className="boton boton--borde-claro boton--grande" href="#/entrar"><span className="solo-ancho">Ya tengo cuenta · </span>Iniciar sesión</a>
          </div>
        ) : (
          <a className="boton boton--principal boton--grande" href="#/nuevo" {...juntarAlPasar}>
            Crear mi perfil <Icono nombre="flecha" tam={20} />
          </a>
        )}
        <ul className="bienvenida__promesas">
          <li><strong>Menús que rotan</strong> con cocinas del mundo y porciones para cada persona</li>
          <li><strong>Lista de mercado</strong> semanal, quincenal o mensual</li>
          <li><strong>Movimiento seguro</strong>, ejercicios en 3D y progreso sin culpa</li>
        </ul>
        {conCuentas
          ? <p className="nota nota--claro bienvenida__local"><a href={hayPerfiles ? '#/' : '#/nuevo'} onClick={seguirSinCuenta}>Probar sin cuenta</a> · los datos quedan solo en este navegador.</p>
          : <p className="nota nota--claro">Modo de prueba: por ahora los datos se guardan solo en este navegador.</p>}
      </div>
    </section>
  );
}
