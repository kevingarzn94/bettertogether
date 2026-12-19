// Primer inicio de sesión: «¿Cuál de estos perfiles eres tú?» y el hogar (se crea solo o se entra con la invitación).
import { useEffect, useState } from 'react';
import { estadoLocal } from '../data/store';
import { descartarInvitacion, ningunoSoyYo, prepararHogar, salir, subirPerfilLocal } from '../data/sesion';
import { Icono } from '../components/Icono';

export function ElegirPerfil() {
  const local = estadoLocal();
  const [elegido, setElegido] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const p = local.perfiles.find(x => x.id === elegido);
  const dias = p ? Object.values(local.habitos[p.id] ?? {}).filter(l => l.length).length : 0;
  const pesos = p ? (local.pesos[p.id] ?? []).length : 0;

  const subir = async () => {
    if (!elegido) return;
    setEnviando(true); setError(null);
    const e = await subirPerfilLocal(elegido);
    setEnviando(false); setError(e);
  };

  return (
    <section className="cuenta" aria-labelledby="elegir-titulo">
      <div className="cuenta__caja">
        <p className="eyebrow eyebrow--claro">Tu cuenta</p>
        <h1 id="elegir-titulo" className="titulo cuenta__titulo">¿Cuál de estos perfiles <em>eres tú</em>?</h1>
        <p className="lead lead--claro">En este navegador hay perfiles del modo de prueba sin subir. Elige el tuyo: solo ese se sube a tu cuenta y deja de aparecer en el modo de prueba.</p>
        <fieldset className="campo cuenta__opciones">
          <legend className="sr">Perfiles de este navegador</legend>
          {local.perfiles.map(x => (
            <label key={x.id} className="opcion-perfil">
              <input type="radio" name="perfil" value={x.id} checked={elegido === x.id} onChange={() => setElegido(x.id)} />
              <span className="avatar avatar--chico" style={{ background: x.color }} aria-hidden="true">{x.nombre[0]}</span>
              <span>{x.nombre} {x.apellido}</span>
            </label>
          ))}
        </fieldset>
        {p && (
          <div className="cuenta__confirmar" role="group" aria-label="Confirmar subida">
            <p>Se subirá a tu cuenta, visible solo para ti hasta que decidas compartir:</p>
            <ul>
              <li>El perfil de <strong>{p.nombre}</strong> (datos, meta y «Lo que no como»)</li>
              <li>Si marcaste una condición especial de salud</li>
              <li>{dias} {dias === 1 ? 'día' : 'días'} de hábitos y {pesos} {pesos === 1 ? 'registro' : 'registros'} de peso</li>
              <li>El menú de esta semana, si tu hogar aún no tiene uno</li>
            </ul>
            <p className="nota nota--claro">Los demás perfiles se quedan solo en este navegador. La copia local no se borra: puedes borrarla después desde Perfil.</p>
            <button type="button" className="boton boton--principal boton--grande" onClick={() => void subir()} disabled={enviando}>
              {enviando ? 'Subiendo…' : <>Sí, soy {p.nombre}: subirlo <Icono nombre="flecha" tam={20} /></>}
            </button>
          </div>
        )}
        <p className="cuenta__error" role="alert">{error ?? ''}</p>
        <div className="cuenta__pie">
          <button type="button" className="enlace enlace--claro" onClick={ningunoSoyYo}>Ninguno soy yo: crear mi perfil desde cero</button>
          <button type="button" className="enlace enlace--claro" onClick={() => void salir()}>Cerrar sesión</button>
        </div>
      </div>
    </section>
  );
}

/** Paso automático: entrar al hogar de la invitación o crear el propio. Sin pantalla de «Crear hogar / Tengo un código». */
export function PreparandoHogar({ paso, nombre }: { paso: 'unirse' | 'crear-hogar'; nombre: string }) {
  useEffect(() => { void prepararHogar(paso, nombre); }, [paso, nombre]);
  return (
    <section className="cuenta" aria-busy="true">
      <p className="cuenta__cargando" role="status">{paso === 'unirse' ? 'Entrando al hogar que te invitó…' : 'Preparando tu hogar…'}</p>
    </section>
  );
}

/** Invitación con un hogar propio que ya tiene menú: se avisa antes de dejarlo. */
export function CambiarDeHogar({ hogar, nombre }: { hogar: string; nombre: string }) {
  const [enviando, setEnviando] = useState(false);
  const unirme = async () => { setEnviando(true); await prepararHogar('unirse', nombre); setEnviando(false); };
  return (
    <section className="cuenta" aria-labelledby="cambiar-titulo">
      <div className="cuenta__caja">
        <p className="eyebrow eyebrow--claro">Invitación</p>
        <h1 id="cambiar-titulo" className="titulo cuenta__titulo">Vas a dejar tu hogar actual <em>y su menú</em></h1>
        <p className="lead lead--claro">Cada persona está en un solo hogar. Si aceptas, entras al hogar de quien te invitó y se borran «{hogar}» y su menú.</p>
        <p className="nota nota--claro">Tu perfil, tus hábitos, tu peso y tu foto siguen contigo.</p>
        <div className="cuenta__acciones">
          <button type="button" className="boton boton--principal boton--grande" onClick={() => void unirme()} disabled={enviando}>
            {enviando ? 'Un momento…' : <>Sí, unirme <Icono nombre="flecha" tam={20} /></>}
          </button>
          <button type="button" className="boton boton--borde-claro boton--grande" onClick={descartarInvitacion} disabled={enviando}>Quedarme en mi hogar</button>
        </div>
      </div>
    </section>
  );
}

/** Invitación con un hogar propio que tiene más personas: no se puede cambiar. */
export function HogarOcupado({ hogar }: { hogar: string }) {
  return (
    <section className="cuenta" aria-labelledby="ocupado-titulo">
      <div className="cuenta__caja">
        <p className="eyebrow eyebrow--claro">Invitación</p>
        <h1 id="ocupado-titulo" className="titulo cuenta__titulo">Ya estás en un hogar <em>con más personas</em></h1>
        <p className="lead lead--claro">Cada persona está en un solo hogar, y en «{hogar}» hay más integrantes. Por ahora no puedes cambiarte a otro hogar.</p>
        <button type="button" className="boton boton--principal boton--grande" onClick={descartarInvitacion}>Entendido</button>
      </div>
    </section>
  );
}

/** Abrió un enlace de invitación de su propio hogar. */
export function YaEnEsteHogar({ hogar }: { hogar: string }) {
  return (
    <section className="cuenta" aria-labelledby="ya-titulo">
      <div className="cuenta__caja">
        <p className="eyebrow eyebrow--claro">Invitación</p>
        <h1 id="ya-titulo" className="titulo cuenta__titulo">Ya estás en <em>este hogar</em></h1>
        <p className="lead lead--claro">Esta invitación es de «{hogar}», tu hogar. No cambia nada y la invitación sigue libre para la persona a quien se la enviaste.</p>
        <button type="button" className="boton boton--principal boton--grande" onClick={descartarInvitacion}>Entendido</button>
      </div>
    </section>
  );
}
