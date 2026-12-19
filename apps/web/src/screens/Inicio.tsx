import type { CSSProperties } from 'react';
import { useMemo } from 'react';
import { HABITOS, alternarHabito, elegirPerfil, enNube, hoyISO, useEstado, yo, type Perfil } from '../data/store';
import { useSesion } from '../data/sesion';
import { FranjaModoPrueba } from '../components/FranjaModoPrueba';
import { Orbita } from '../components/Orbita';
import { Icono } from '../components/Icono';
import { Numero } from '../components/Numero';
import { Anillo } from '../components/Anillo';
import { metasDe } from './Asistente';
import { saludo } from '../lib/motion';
import { OBJETIVO } from '@core/energia.ts';

const animos = [
  'Hoy cuenta cualquier paso, por pequeño que sea.',
  '¡Buen comienzo! Lo sencillo, sostenido, gana.',
  'Vas muy bien. Sigue a tu ritmo.',
  'Qué buen día llevas.',
  'Casi todo en verde. Respira y disfruta.',
  'Día completo. Celebra, también descansando.',
];

export function Inicio({ perfil }: { perfil: Perfil }) {
  const { perfiles, habitos } = useEstado();
  const { fotos } = useSesion();
  const nube = enNube();
  // Con cuenta: se ven las personas que me comparten todo (las de solo tarjeta no tienen hábitos que mostrar), y cada quien marca solo los suyos.
  const visibles = nube ? perfiles.filter(p => !p.soloTarjeta) : perfiles;
  const soloLectura = nube && perfil.id !== yo();
  const metas = useMemo(() => metasDe(perfil), [perfil]);
  const hoy = hoyISO();
  const hechos = habitos[perfil.id]?.[hoy] ?? [];
  const fecha = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <FranjaModoPrueba />
      <section className="hero" aria-labelledby="hola">
        <Orbita intensidad={0.8} juntar={hechos.length === HABITOS.length} />
        <div className="hero__contenido">
          <p className="eyebrow eyebrow--claro">{fecha}</p>
          <h1 id="hola" className="titulo titulo--hero">{saludo()}, <em>{perfil.nombre}</em></h1>
          <div className="quienes" role="group" aria-label="Cambiar de perfil">
            {visibles.map(p => (
              <button key={p.id} type="button" className="avatar" style={{ '--c': p.color } as CSSProperties}
                aria-pressed={p.id === perfil.id} onClick={() => elegirPerfil(p.id)} title={p.nombre}>
                {fotos[p.id] ? <img className="avatar__foto" src={fotos[p.id]} alt="" /> : <span aria-hidden="true">{p.nombre.slice(0, 1).toUpperCase()}</span>}
                <span className="sr">Ver perfil de {p.nombre}</span>
              </button>
            ))}
            <a className="avatar avatar--mas" href={nube ? '#/perfil' : '#/nuevo'} title={nube ? 'Invitar a mi hogar' : 'Agregar a alguien'}>
              <Icono nombre="mas" tam={18} /><span className="sr">{nube ? 'Invitar a mi hogar' : 'Agregar a alguien'}</span>
            </a>
          </div>
        </div>
      </section>

      <div className="contenido contenido--inicio">
        <section className="tarjeta tarjeta--habitos revela" style={{ '--i': 0 } as CSSProperties} aria-labelledby="hoy">
          <div className="tarjeta__cabeza">
            <div>
              <p className="eyebrow">Hoy</p>
              <h2 id="hoy" className="subtitulo">Pequeñas cosas que <em>suman</em></h2>
              <p className="texto-suave" aria-live="polite">{animos[hechos.length]}</p>
            </div>
            <Anillo valor={hechos.length} total={HABITOS.length} etiqueta="Hábitos de hoy" />
          </div>
          <ul className="habitos">
            {HABITOS.map(h => {
              const activo = hechos.includes(h.id);
              return (
                <li key={h.id}>
                  <button type="button" className="habito" aria-pressed={activo} disabled={soloLectura} onClick={() => alternarHabito(perfil.id, hoy, h.id)}>
                    <span className="habito__check"><Icono nombre="check" tam={16} /></span>
                    <span><strong>{h.nombre}</strong><small>{h.detalle}</small></span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {metas && (
          <section className="tarjeta revela" style={{ '--i': 1 } as CSSProperties} aria-labelledby="punto">
            <p className="eyebrow">Tu punto de partida · {OBJETIVO[perfil.objetivo].nombre}</p>
            <h2 id="punto" className="subtitulo">{perfil.ocultarNumeros ? <>Tu plan, en <em>porciones</em></> : <>Tu energía <em>diaria</em></>}</h2>
            {perfil.ocultarNumeros ? (
              <p className="texto-suave">Elegiste no ver calorías ni peso. Cuando llegue tu menú verás tus porciones en medidas caseras: palma, puño, taza y cucharada.</p>
            ) : (
              <>
                <div className="cifras">
                  <div className="cifra"><Numero valor={metas.kcal} unidad="kcal" /><span>Energía</span></div>
                  <div className="cifra"><Numero valor={metas.proteinaG} unidad="g" /><span>Proteína</span></div>
                  <div className="cifra"><Numero valor={metas.fibraG} unidad="g" /><span>Fibra</span></div>
                </div>
                <p className="nota">Estimación orientativa. La afinamos con tus tendencias reales cada 3–4 semanas.</p>
              </>
            )}
            {metas.avisos.length > 0 && <ul className="avisos">{metas.avisos.map(a => <li key={a}>{a}</li>)}</ul>}
          </section>
        )}

        <section className="revela inicio__viene" style={{ '--i': 2 } as CSSProperties} aria-labelledby="viene">
          <p className="eyebrow">Lo que estamos construyendo</p>
          <h2 id="viene" className="subtitulo">Lo que <em>viene</em></h2>
          <div className="rejilla-accesos">
            <a className="acceso" href="#/comida"><Icono nombre="comida" /><strong>Menús que rotan</strong><span>Cocinas del mundo en 20 minutos, a tu medida</span></a>
            <a className="acceso" href="#/mercado"><Icono nombre="mercado" /><strong>Mercado exacto</strong><span>La lista se arma sola desde el menú</span></a>
            <a className="acceso" href="#/movimiento"><Icono nombre="movimiento" /><strong>Ejercicios en 3D</strong><span>Ver cómo se hace antes de hacerlo</span></a>
            <a className="acceso" href="#/progreso"><Icono nombre="progreso" /><strong>Tu progreso</strong><span>Tendencias, constancia y logros</span></a>
          </div>
        </section>
      </div>
    </>
  );
}
