import { useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  actualizarPerfil, borrarDatosLocales, borrarPerfil, borrarTodo, enNube, exportarJSON, hayDatosLocales, hoyISO, metasDe,
  quitarPeso, registrarPeso, useEstado, type Perfil as TPerfil,
} from '../data/store';
import { compartirCon, invitar, quitarFoto, renombrarHogar, salir, salirDelHogar, subirFoto, usarCodigo, useSesion } from '../data/sesion';
import { urlDeRegreso } from '../data/supabase';
import { ACTIVIDAD, OBJETIVO, type Actividad, type Metas, type Objetivo } from '@core/energia.ts';
import { alSalirDelHogar, compartiblesDe } from '@core/nube.ts';
import { enlaceDeInvitacion, enlaceDeRecomendacion } from '@core/invitacion.ts';
import { cambioTendencia, promedioMovil, type RegistroPeso } from '@core/peso.ts';
import { INGREDIENTES } from '@core/recetas.ts';
import { NOMBRE_CATEGORIA } from '@core/mercado.ts';
import { Asistente } from './Asistente';
import { Avatar } from '../components/Avatar';
import { Icono } from '../components/Icono';
import { EnlaceParaCompartir } from '../components/EnlaceParaCompartir';
import { prepararFoto } from '../lib/foto';
import { ir } from '../lib/router';

const kcal = (n: number) => n.toLocaleString('es-CO');

export function Perfil({ perfil }: { perfil: TPerfil }) {
  const nube = enNube();
  const conCuentas = useSesion().fase === 'sin-sesion';
  const [editando, setEditando] = useState(false);
  const [propuesta, setPropuesta] = useState<Partial<TPerfil> | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const metas = metasDe(perfil);

  // Al cambiar algo que mueve la meta, se muestra el cambio y se acepta a mano: nunca se aplica solo.
  const proponer = (cambios: Partial<TPerfil>) => {
    const antes = metasDe(perfil);
    const despues = metasDe({ ...perfil, ...cambios });
    const mueve = !!antes !== !!despues || (antes && despues && (antes.kcal !== despues.kcal || antes.proteinaG !== despues.proteinaG));
    if (mueve) { setPropuesta(cambios); return; }
    actualizarPerfil(perfil.id, cambios);
    setEditando(false);
  };

  if (propuesta) {
    return (
      <div className="contenido contenido--pagina">
        <CambioDeMeta antes={metas} despues={metasDe({ ...perfil, ...propuesta })} oculto={perfil.ocultarNumeros}
          alAceptar={() => { actualizarPerfil(perfil.id, propuesta); setPropuesta(null); setEditando(false); }}
          alVolver={() => setPropuesta(null)} />
      </div>
    );
  }

  if (editando) {
    if (nube) return <div className="contenido contenido--pagina"><EditarPerfil perfil={perfil} alGuardar={proponer} alCancelar={() => setEditando(false)} /></div>;
    const { id: _i, creado: _c, actualizado: _a, color: _k, ...borrador } = perfil;
    void _i; void _c; void _a; void _k;
    return (
      <div className="contenido contenido--pagina">
        <Asistente titulo="Editar perfil" inicial={borrador} alCancelar={() => setEditando(false)} alGuardar={b => proponer(b)} />
      </div>
    );
  }

  const descargar = () => {
    const url = URL.createObjectURL(new Blob([exportarJSON()], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `better-together-${hoyISO()}.json` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="contenido contenido--pagina">
      <header className="pagina-cabeza revela perfil-cabeza">
        <Avatar perfil={perfil} tam={88} />
        <div>
          <p className="eyebrow">Perfil</p>
          <h1 className="titulo">{perfil.nombre} <em>{perfil.apellido}</em></h1>
          <p className="lead">{OBJETIVO[perfil.objetivo].nombre} · actividad {ACTIVIDAD[perfil.actividad].nombre.toLowerCase()}</p>
          {nube && <Foto />}
        </div>
      </header>

      <section className="tarjeta revela" style={{ '--i': 1 } as CSSProperties} aria-labelledby="datos">
        <h2 id="datos" className="subtitulo">Tus <em>datos</em></h2>
        <dl className="datos">
          <div><dt>Estatura</dt><dd>{perfil.estaturaCm} cm</dd></div>
          {!perfil.ocultarNumeros && <div><dt>Peso</dt><dd>{perfil.pesoKg.toLocaleString('es-CO')} kg</dd></div>}
          {!perfil.ocultarNumeros && perfil.pesoObjetivoKg != null && <div><dt>Objetivo</dt><dd>{perfil.pesoObjetivoKg.toLocaleString('es-CO')} kg</dd></div>}
          {!perfil.ocultarNumeros && metas && <div><dt>Energía</dt><dd>{kcal(metas.kcal)} kcal</dd></div>}
          {!perfil.ocultarNumeros && metas && <div><dt>Proteína</dt><dd>{metas.proteinaG} g</dd></div>}
        </dl>
        <div className="acciones">
          <button type="button" className="boton boton--principal" onClick={() => setEditando(true)}>Editar datos</button>
          <button type="button" className="boton boton--borde" onClick={() => actualizarPerfil(perfil.id, { ocultarNumeros: !perfil.ocultarNumeros })}>
            {perfil.ocultarNumeros ? 'Mostrar calorías y peso' : 'Ocultar calorías y peso'}
          </button>
        </div>
      </section>

      <Peso perfil={perfil} />

      <NoComo perfil={perfil} />

      {nube && <HogarYCompartir nombre={perfil.nombre} />}

      {nube && <Recomendar />}

      <section className="tarjeta revela" style={{ '--i': 5 } as CSSProperties} aria-labelledby="privacidad">
        <h2 id="privacidad" className="subtitulo">Privacidad y <em>datos</em></h2>
        {nube
          ? <p className="texto-suave">Tus datos están en tu cuenta y son privados: solo los ven las personas de tu hogar a las que se los compartas.</p>
          : conCuentas
            ? (
              <div className="modo-prueba" role="note">
                <p><strong>Estás en modo de prueba: tus datos viven solo en este navegador.</strong></p>
                <p className="texto-suave">Con una cuenta se guardan en la nube, los ves en cualquier dispositivo y puedes compartir el menú y el mercado con tu hogar. Al crearla eliges cuál de estos perfiles eres tú y se sube solo ese.</p>
                <div className="acciones">
                  <a className="boton boton--principal" href="#/crear-cuenta">Crear cuenta y subir mis datos</a>
                  <a className="boton boton--borde" href="#/entrar">Iniciar sesión</a>
                </div>
              </div>
            )
            : <p className="texto-suave">Modo de prueba: todo se guarda solo en este navegador.</p>}
        <div className="acciones">
          <button type="button" className="boton boton--borde" onClick={descargar}>Descargar copia (.json)</button>
          {!nube && (!confirmar
            ? <button type="button" className="boton boton--peligro" onClick={() => setConfirmar(true)}>Borrar este perfil</button>
            : (
              <span className="confirmar" role="group" aria-label="Confirmar borrado">
                ¿Seguro? No se puede deshacer.
                <button type="button" className="boton boton--peligro" onClick={() => { borrarPerfil(perfil.id); ir('/'); }}>Sí, borrar</button>
                <button type="button" className="boton boton--fantasma" onClick={() => setConfirmar(false)}>No</button>
              </span>
            ))}
          {nube && <BorrarLocales />}
          {nube && <button type="button" className="boton boton--borde" onClick={() => void salir()}><Icono nombre="salir" tam={20} /> Cerrar sesión</button>}
        </div>
        {!nube && <button type="button" className="enlace" onClick={() => { if (confirm('¿Borrar todos los perfiles de este navegador?')) { borrarTodo(); ir('/'); } }}>Borrar todo lo de este navegador</button>}
      </section>
    </div>
  );
}

/** «Tu meta pasa de X a Y kcal», con la fórmula. Solo se aplica si la persona acepta. */
function CambioDeMeta({ antes, despues, oculto, alAceptar, alVolver }: { antes: Metas | null; despues: Metas | null; oculto: boolean; alAceptar: () => void; alVolver: () => void }) {
  return (
    <section className="tarjeta tarjeta--ancha" aria-labelledby="meta-cambio" role="alertdialog" aria-describedby="meta-detalle">
      <p className="eyebrow">Antes de guardar</p>
      <h2 id="meta-cambio" className="subtitulo">Tu meta <em>cambia</em></h2>
      <div id="meta-detalle">
        {oculto
          ? <p className="texto-suave">Con estos cambios tu meta diaria se recalcula. Tienes ocultas las calorías; puedes verlas en la fórmula.</p>
          : despues && antes
            ? <p className="lead">Tu meta pasa de <strong>{kcal(antes.kcal)}</strong> a <strong>{kcal(despues.kcal)} kcal</strong> y la proteína de {antes.proteinaG} a {despues.proteinaG} g al día.</p>
            : despues
              ? <p className="lead">Con estos datos tu meta queda en <strong>{kcal(despues.kcal)} kcal</strong> y {despues.proteinaG} g de proteína al día.</p>
              : <p className="lead">Con estos datos no se puede calcular una meta: las porciones vuelven a la base.</p>}
        {despues && (
          <details className="formula">
            <summary><Icono nombre="info" tam={18} /> Cómo se calcula</summary>
            <ul>{despues.formula.map(f => <li key={f}>{f}</li>)}</ul>
            {despues.avisos.map(a => <p key={a}>{a}</p>)}
          </details>
        )}
      </div>
      <div className="acciones">
        <button type="button" className="boton boton--principal" onClick={alAceptar}>Aceptar y guardar</button>
        <button type="button" className="boton boton--borde" onClick={alVolver}>Volver sin guardar</button>
      </div>
    </section>
  );
}

/** Con cuenta: editar nombre, estatura, actividad, objetivo y peso objetivo («Lo que no como» se edita en su tarjeta). */
function EditarPerfil({ perfil, alGuardar, alCancelar }: { perfil: TPerfil; alGuardar: (c: Partial<TPerfil>) => void; alCancelar: () => void }) {
  const [d, setD] = useState({
    nombre: perfil.nombre, apellido: perfil.apellido, estaturaCm: String(perfil.estaturaCm || ''), actividad: perfil.actividad,
    objetivo: perfil.objetivo, pesoObjetivoKg: perfil.pesoObjetivoKg == null ? '' : String(perfil.pesoObjetivoKg),
  });
  const [error, setError] = useState<string | null>(null);
  const enviar = (ev: FormEvent) => {
    ev.preventDefault();
    const estatura = Number(d.estaturaCm.replace(',', '.'));
    const objetivoKg = d.pesoObjetivoKg.trim() ? Number(d.pesoObjetivoKg.replace(',', '.')) : null;
    if (!d.nombre.trim()) return setError('Escribe tu nombre.');
    if (!(estatura >= 100 && estatura <= 230)) return setError('La estatura debe estar entre 100 y 230 cm.');
    if (objetivoKg != null && !(objetivoKg >= 25 && objetivoKg <= 350)) return setError('El peso objetivo debe estar entre 25 y 350 kg.');
    alGuardar({ nombre: d.nombre.trim(), apellido: d.apellido.trim(), estaturaCm: estatura, actividad: d.actividad, objetivo: d.objetivo, pesoObjetivoKg: objetivoKg });
  };
  return (
    <form className="tarjeta tarjeta--ancha formulario" onSubmit={enviar} aria-labelledby="editar-titulo" noValidate>
      <h2 id="editar-titulo" className="subtitulo">Editar <em>perfil</em></h2>
      <div className="formulario__fila">
        <label className="campo"><span className="campo__etiqueta">Nombre</span><input value={d.nombre} onChange={e => setD({ ...d, nombre: e.target.value })} maxLength={60} autoComplete="given-name" /></label>
        <label className="campo"><span className="campo__etiqueta">Apellido</span><input value={d.apellido} onChange={e => setD({ ...d, apellido: e.target.value })} maxLength={60} autoComplete="family-name" /></label>
      </div>
      <div className="formulario__fila">
        <label className="campo"><span className="campo__etiqueta">Estatura <small>· cm</small></span><input inputMode="decimal" value={d.estaturaCm} onChange={e => setD({ ...d, estaturaCm: e.target.value })} /></label>
        <label className="campo"><span className="campo__etiqueta">Peso objetivo <small>· kg, opcional</small></span><input inputMode="decimal" value={d.pesoObjetivoKg} onChange={e => setD({ ...d, pesoObjetivoKg: e.target.value })} /></label>
      </div>
      <label className="campo"><span className="campo__etiqueta">Actividad</span>
        <select value={d.actividad} onChange={e => setD({ ...d, actividad: e.target.value as Actividad })}>
          {Object.entries(ACTIVIDAD).map(([k, v]) => <option key={k} value={k}>{v.nombre} · {v.detalle}</option>)}
        </select></label>
      <label className="campo"><span className="campo__etiqueta">Objetivo</span>
        <select value={d.objetivo} onChange={e => setD({ ...d, objetivo: e.target.value as Objetivo })}>
          {Object.entries(OBJETIVO).map(([k, v]) => <option key={k} value={k}>{v.nombre}</option>)}
        </select></label>
      <p className="asistente__error" role="alert">{error ?? ''}</p>
      <div className="acciones">
        <button type="submit" className="boton boton--principal">Guardar</button>
        <button type="button" className="boton boton--borde" onClick={alCancelar}>Cancelar</button>
      </div>
    </form>
  );
}

/** Registrar el peso del día (regla deslizable si ya hay uno), historial y tendencia de 7 días. */
function Peso({ perfil }: { perfil: TPerfil }) {
  const { pesos } = useEstado();
  const lista = pesos[perfil.id] ?? [];
  const ultimo = lista[lista.length - 1];
  const [abierto, setAbierto] = useState(false);
  const [valor, setValor] = useState(String(ultimo?.pesoKg ?? ''));
  const [fecha, setFecha] = useState(hoyISO());
  const [error, setError] = useState<string | null>(null);
  const [pendiente, setPendiente] = useState<{ fecha: string; n: number } | null>(null);
  const oculto = perfil.ocultarNumeros;

  const aplicar = (fechaPeso: string, n: number) => {
    registrarPeso(perfil.id, fechaPeso, n);
    setError(null); setAbierto(false); setPendiente(null); setFecha(hoyISO());
  };
  const guardarPeso = (ev: FormEvent) => {
    ev.preventDefault();
    const n = Math.round(Number(valor.replace(',', '.')) * 10) / 10;
    if (!(n >= 25 && n <= 350)) return setError('El peso debe estar entre 25 y 350 kg.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > hoyISO()) return setError('Elige una fecha de hoy o anterior.');
    // El último peso define la meta: si este registro la mueve, se muestra antes → después y se acepta a mano.
    const esElUltimo = !ultimo || fecha >= ultimo.fecha;
    const antes = metasDe(perfil);
    const despues = esElUltimo ? metasDe({ ...perfil, pesoKg: n, pesoFecha: fecha }) : antes;
    if (antes && despues && (antes.kcal !== despues.kcal || antes.proteinaG !== despues.proteinaG)) return setPendiente({ fecha, n });
    aplicar(fecha, n);
  };

  if (pendiente) {
    return (
      <CambioDeMeta antes={metasDe(perfil)} despues={metasDe({ ...perfil, pesoKg: pendiente.n, pesoFecha: pendiente.fecha })} oculto={oculto}
        alAceptar={() => aplicar(pendiente.fecha, pendiente.n)} alVolver={() => setPendiente(null)} />
    );
  }

  const cambio = cambioTendencia(lista);
  return (
    <section className="tarjeta revela" style={{ '--i': 2 } as CSSProperties} aria-labelledby="peso">
      <h2 id="peso" className="subtitulo">Tu <em>peso</em></h2>
      <p className="texto-suave">Un registro por día. Lo que importa es la tendencia (promedio de 7 días), no el número de un día.</p>
      {!abierto
        ? <button type="button" className="boton boton--principal" onClick={() => { setValor(String(ultimo?.pesoKg ?? '')); setAbierto(true); }}>Registrar mi peso</button>
        : (
          <form className="formulario" onSubmit={guardarPeso} aria-label="Registrar peso">
            {ultimo
              ? (
                <label className="campo"><span className="campo__etiqueta">Peso <small>· kg</small> <output className="peso__valor">{oculto ? '••' : Number(valor).toLocaleString('es-CO', { minimumFractionDigits: 1 })}</output></span>
                  <input type="range" min={Math.max(25, Math.floor(ultimo.pesoKg - 10))} max={Math.min(350, Math.ceil(ultimo.pesoKg + 10))} step={0.1}
                    value={valor} onChange={e => setValor(e.target.value)} aria-valuetext={oculto ? 'oculto' : `${valor} kilos`} /></label>
              )
              : <label className="campo"><span className="campo__etiqueta">Peso <small>· kg</small></span><input inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} autoFocus /></label>}
            <label className="campo"><span className="campo__etiqueta">Fecha</span><input type="date" value={fecha} max={hoyISO()} onChange={e => setFecha(e.target.value)} /></label>
            <p className="asistente__error" role="alert">{error ?? ''}</p>
            <div className="acciones">
              <button type="submit" className="boton boton--principal">Guardar</button>
              <button type="button" className="boton boton--fantasma" onClick={() => setAbierto(false)}>Cancelar</button>
            </div>
          </form>
        )}
      {oculto
        ? <p className="nota">Tienes ocultos el peso y las calorías. Usa «Mostrar calorías y peso» para ver tu historial.</p>
        : lista.length > 0 && (
          <>
            <Tendencia lista={lista} />
            {cambio != null && <p className="nota">Tendencia: {cambio === 0 ? 'estable' : `${cambio > 0 ? '+' : ''}${cambio.toLocaleString('es-CO')} kg`} desde el primer registro.</p>}
            <details className="formula">
              <summary>Historial ({lista.length})</summary>
              <ul className="historial">
                {[...lista].reverse().map(r => (
                  <li key={r.fecha}>
                    <span>{new Date(`${r.fecha}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    <strong>{r.pesoKg.toLocaleString('es-CO')} kg</strong>
                    {lista.length > 1 && <button type="button" className="boton boton--fantasma" onClick={() => { if (confirm('¿Borrar este registro?')) quitarPeso(perfil.id, r.fecha); }} aria-label={`Borrar el registro del ${r.fecha}`}>Borrar</button>}
                  </li>
                ))}
              </ul>
            </details>
          </>
        )}
    </section>
  );
}

/** Línea simple: puntos de cada registro y la línea del promedio de 7 días. */
function Tendencia({ lista }: { lista: RegistroPeso[] }) {
  const puntos = promedioMovil(lista);
  if (puntos.length < 2) return null;
  const W = 320, H = 96, M = 8;
  const t0 = Date.parse(puntos[0].fecha), t1 = Date.parse(puntos[puntos.length - 1].fecha);
  const valores = puntos.flatMap(p => [p.pesoKg, p.promedio]);
  const min = Math.min(...valores) - 0.5, max = Math.max(...valores) + 0.5;
  const x = (f: string) => M + ((Date.parse(f) - t0) / Math.max(1, t1 - t0)) * (W - 2 * M);
  const y = (v: number) => M + (1 - (v - min) / (max - min)) * (H - 2 * M);
  const linea = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(p.fecha).toFixed(1)},${y(p.promedio).toFixed(1)}`).join(' ');
  return (
    <svg className="tendencia" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Tendencia de peso: de ${puntos[0].promedio} a ${puntos[puntos.length - 1].promedio} kg (promedio de 7 días)`}>
      {puntos.map(p => <circle key={p.fecha} cx={x(p.fecha)} cy={y(p.pesoKg)} r={2.5} className="tendencia__punto" />)}
      <path d={linea} className="tendencia__linea" />
    </svg>
  );
}

/** Foto de perfil: elegir o tomar; se recorta a cuadrado, 512 px y WebP en el navegador (sin metadatos). */
function Foto() {
  const entrada = useRef<HTMLInputElement>(null);
  const { fotos, usuario } = useSesion();
  const [estado, setEstado] = useState<string | null>(null);
  const tiene = !!(usuario && fotos[usuario.id]);
  const elegir = async (archivo: File | undefined) => {
    if (!archivo) return;
    setEstado('Preparando la foto…');
    try {
      const imagen = await prepararFoto(archivo);
      setEstado('Subiendo…');
      setEstado(await subirFoto(imagen));
    } catch (e) {
      setEstado(e instanceof Error ? e.message : 'No se pudo usar esa imagen.');
    } finally {
      if (entrada.current) entrada.current.value = '';
    }
  };
  return (
    <div className="acciones">
      <input ref={entrada} type="file" accept="image/*" className="sr" id="foto-perfil" onChange={e => void elegir(e.target.files?.[0])} />
      <label htmlFor="foto-perfil" className="boton boton--borde"><Icono nombre="camara" tam={20} /> {tiene ? 'Cambiar foto' : 'Agregar foto'}</label>
      {tiene && <button type="button" className="boton boton--fantasma" onClick={async () => setEstado(await quitarFoto())}>Quitar foto</button>}
      {estado && <span className="nota" role="status">{estado}</span>}
    </div>
  );
}

/** Hogar: nombre, miembros, compartir por persona, «Invitar a mi hogar» y «Unirme al hogar de alguien». */
function HogarYCompartir({ nombre: miNombre }: { nombre: string }) {
  const { hogar, tarjetas, compartoCon, meComparten, usuario } = useSesion();
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [rol, setRol] = useState<'integrante' | 'invitado'>('integrante');
  const [enlace, setEnlace] = useState<string | null>(null);
  const [nombre, setNombre] = useState<string | null>(null);
  const [unirme, setUnirme] = useState<string | null>(null);
  if (!hogar || !usuario) return null;
  const otros = tarjetas.filter(t => t.user_id !== usuario.id);
  const compartibles = compartiblesDe(tarjetas, usuario.id);
  const esAdmin = hogar.rol === 'admin';
  const ROL = { admin: 'Administra', integrante: 'Integrante', invitado: 'Invitado' } as const;

  const alternar = async (otro: string, activo: boolean) => {
    setOcupado(otro); setError(null);
    setError(await compartirCon(otro, activo));
    setOcupado(null);
  };
  const crearEnlace = async () => {
    setError(null);
    const r = await invitar(rol);
    if (r.error || !r.codigo) setError(r.error ?? 'No se pudo crear la invitación.');
    else setEnlace(enlaceDeInvitacion(urlDeRegreso(), r.codigo));
  };
  const guardarNombre = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = await renombrarHogar(nombre ?? '');
    setError(e);
    if (!e) setNombre(null);
  };
  const usar = (ev: FormEvent) => { ev.preventDefault(); setError(usarCodigo(unirme ?? '')); };

  return (
    <section className="tarjeta revela" style={{ '--i': 4 } as CSSProperties} aria-labelledby="hogar">
      {nombre === null
        ? (
          <div className="perfil__cabeza-hogar">
            <h2 id="hogar" className="subtitulo">{hogar.nombre}</h2>
            {esAdmin && <button type="button" className="boton boton--fantasma" onClick={() => setNombre(hogar.nombre)}>Cambiar nombre</button>}
          </div>
        )
        : (
          <form className="acciones" onSubmit={ev => void guardarNombre(ev)}>
            <label className="campo campo--en-linea"><span className="sr">Nombre del hogar</span>
              <input id="hogar" value={nombre} onChange={e => setNombre(e.target.value)} maxLength={60} required autoFocus /></label>
            <button type="submit" className="boton boton--principal">Guardar</button>
            <button type="button" className="boton boton--fantasma" onClick={() => setNombre(null)}>Cancelar</button>
          </form>
        )}
      <p className="texto-suave">Tu hogar es la gente con la que cocinas, comes y entrenas. Todos ven el menú, el mercado y una tarjeta mínima de cada quien (nombre, color, lo que no come y su factor de porción). Lo demás solo lo ve quien tú elijas.</p>

      <h3 className="perfil__subtitulo">Compartir todo <small>(perfil, hábitos, peso y salud)</small></h3>
      {compartibles.length === 0
        ? <p className="nota">Cuando alguien más entre a tu hogar como integrante, aparecerá aquí.</p>
        : (
          <ul className="miembros">
            {compartibles.map(t => {
              const activo = compartoCon.includes(t.user_id);
              return (
                <li key={t.user_id}>
                  <Avatar perfil={{ id: t.user_id, nombre: t.nombre ?? '?', apellido: '', color: t.color ?? '#8c8c8c' }} tam={36} />
                  <span className="miembros__nombre">{t.nombre ?? 'Miembro'} <small>{ROL[t.rol]}{meComparten.includes(t.user_id) ? ' · te comparte todo' : ''}</small></span>
                  <label className="interruptor">
                    <input type="checkbox" role="switch" checked={activo} disabled={ocupado === t.user_id}
                      onChange={e => void alternar(t.user_id, e.target.checked)} aria-label={`Compartir todo con ${t.nombre ?? 'este miembro'}`} />
                    <span aria-hidden="true" />
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      {otros.some(t => t.rol === 'invitado') && <p className="nota">A los invitados no se les puede compartir: solo ven el menú.</p>}

      <h3 className="perfil__subtitulo">Invitar a mi hogar <small>(pareja o convivientes)</small></h3>
      {esAdmin
        ? (
          <>
            <p className="texto-suave">Para quien vive y come contigo. Si quieres que alguien use la app con su propio hogar, mejor recomiéndala.</p>
            <div className="acciones">
              <label className="campo campo--en-linea"><span className="sr">Rol</span>
                <select value={rol} onChange={e => { setRol(e.target.value as 'integrante' | 'invitado'); setEnlace(null); }}>
                  <option value="integrante">Integrante (edita menú y mercado)</option>
                  <option value="invitado">Invitado (solo ve el menú)</option>
                </select></label>
              <button type="button" className="boton boton--borde" onClick={() => void crearEnlace()}>{enlace ? 'Crear otro enlace' : 'Crear enlace'}</button>
            </div>
            {enlace && (
              <div className="codigo-invitacion" role="status">
                <p>Envíaselo solo a esa persona. <strong>Se muestra esta vez</strong>, sirve una vez y vence en 7 días.</p>
                <EnlaceParaCompartir url={enlace} titulo="Te invito a mi hogar en Better Together"
                  texto="Te invito a mi hogar en Better Together: menú y mercado compartidos. Crea tu cuenta con este enlace:" />
              </div>
            )}
          </>
        )
        : <p className="nota">Solo quien administra el hogar puede invitar.</p>}

      <h3 className="perfil__subtitulo">Unirme al hogar de alguien</h3>
      {unirme === null
        ? <button type="button" className="enlace" onClick={() => setUnirme('')}>Tengo un enlace o un código de invitación</button>
        : (
          <form className="acciones" onSubmit={usar}>
            <label className="campo campo--en-linea"><span className="sr">Enlace o código de invitación</span>
              <input value={unirme} onChange={e => setUnirme(e.target.value)} placeholder="Pega el enlace o el código" autoComplete="off" spellCheck={false} required /></label>
            <button type="submit" className="boton boton--borde">Unirme</button>
            <button type="button" className="boton boton--fantasma" onClick={() => setUnirme(null)}>Cancelar</button>
          </form>
        )}
      <SalirDelHogar hogar={hogar.nombre} otros={otros.length} miNombre={miNombre} alFallar={setError} />
      <p className="asistente__error" role="alert">{error ?? ''}</p>
    </section>
  );
}

/** «Salir del hogar» con confirmación: dice qué pasa con el hogar y su menú antes de hacerlo. */
function SalirDelHogar({ hogar, otros, miNombre, alFallar }: { hogar: string; otros: number; miNombre: string; alFallar: (e: string | null) => void }) {
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const salirYa = async () => {
    setEnviando(true);
    const e = await salirDelHogar(miNombre);
    setEnviando(false);
    alFallar(e);
    if (!e) setConfirmar(false);
  };
  return (
    <>
      <h3 className="perfil__subtitulo">Salir del hogar</h3>
      {!confirmar
        ? <button type="button" className="boton boton--peligro" onClick={() => setConfirmar(true)}>Salir de «{hogar}»</button>
        : (
          <div className="confirmar confirmar--bloque" role="group" aria-label="Confirmar salida del hogar">
            {alSalirDelHogar(otros) === 'se-borra'
              ? <p><strong>Eres la última persona en «{hogar}»: el hogar y su menú se borran.</strong></p>
              : <p>Dejas «{hogar}». Sus integrantes conservan el hogar y el menú, y dejas de compartir datos con ellos (y ellos contigo).</p>}
            <p>Quedas en un hogar propio nuevo y vacío. Tu perfil, tus hábitos, tu peso y tu foto siguen contigo.</p>
            <div className="acciones">
              <button type="button" className="boton boton--peligro" onClick={() => void salirYa()} disabled={enviando}>{enviando ? 'Un momento…' : 'Sí, salir del hogar'}</button>
              <button type="button" className="boton boton--fantasma" onClick={() => setConfirmar(false)} disabled={enviando}>No</button>
            </div>
          </div>
        )}
    </>
  );
}

/** «Recomendar Better Together»: la bienvenida, sin código. Esa persona arma su propio hogar. */
function Recomendar() {
  const [ver, setVer] = useState(false);
  return (
    <section className="tarjeta revela" style={{ '--i': 5 } as CSSProperties} aria-labelledby="recomendar">
      <h2 id="recomendar" className="subtitulo">Recomendar <em>Better Together</em></h2>
      <p className="texto-suave">Para amigos o familia que viven aparte: crean su cuenta y su propio hogar. Entre hogares no se comparte nada.</p>
      {ver
        ? <EnlaceParaCompartir url={enlaceDeRecomendacion(urlDeRegreso())} titulo="Better Together"
            texto="Te recomiendo Better Together: menús que rotan, mercado exacto y movimiento a tu ritmo." />
        : <button type="button" className="boton boton--borde" onClick={() => setVer(true)}>Recomendar</button>}
    </section>
  );
}

function BorrarLocales() {
  const [confirmar, setConfirmar] = useState(false);
  const [hay, setHay] = useState(hayDatosLocales());
  if (!hay) return null;
  return !confirmar
    ? <button type="button" className="boton boton--peligro" onClick={() => setConfirmar(true)}>Borrar la copia de este navegador</button>
    : (
      <span className="confirmar" role="group" aria-label="Confirmar borrado de la copia local">
        Se borra lo que quedó en este navegador del modo de prueba (también los perfiles ya subidos). Tu cuenta no cambia.
        <button type="button" className="boton boton--peligro" onClick={() => { borrarDatosLocales(); setHay(false); setConfirmar(false); }}>Sí, borrar</button>
        <button type="button" className="boton boton--fantasma" onClick={() => setConfirmar(false)}>No</button>
      </span>
    );
}

const GRUPOS = (['proteinas', 'huevos', 'lacteos', 'verduras', 'frutas', 'granos', 'panaderia', 'enlatados', 'despensa'] as const)
  .map(cat => ({ cat, lista: Object.values(INGREDIENTES).filter(i => i.categoria === cat).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) }))
  .filter(g => g.lista.length);

/** «Lo que no como»: dato privado del perfil. El menú evita las recetas que lo contengan. */
function NoComo({ perfil }: { perfil: TPerfil }) {
  const elegidos = perfil.noComo ?? [];
  const alternar = (id: string) =>
    actualizarPerfil(perfil.id, { noComo: elegidos.includes(id) ? elegidos.filter(x => x !== id) : [...elegidos, id] });
  return (
    <section className="tarjeta revela" style={{ '--i': 3 } as CSSProperties} aria-labelledby="nocomo">
      <h2 id="nocomo" className="subtitulo">Lo que no <em>como</em></h2>
      <p className="texto-suave">Opcional y privado. Al generar el menú o cambiar un plato se evitan las recetas que lo tengan.</p>
      {elegidos.length > 0 && (
        <div className="chips chips--mini" aria-label="Ingredientes que evitas">
          {elegidos.map(id => (
            <button key={id} type="button" className="chip chip--boton" aria-pressed="true" onClick={() => alternar(id)}>
              {INGREDIENTES[id]?.nombre ?? id} <span aria-hidden="true">×</span><span className="sr"> (quitar)</span>
            </button>
          ))}
        </div>
      )}
      <details className="formula">
        <summary>{elegidos.length ? 'Editar la lista' : 'Elegir ingredientes'}</summary>
        {GRUPOS.map(g => (
          <fieldset key={g.cat} className="campo nocomo__grupo">
            <legend>{NOMBRE_CATEGORIA[g.cat]}</legend>
            <div className="chips chips--mini">
              {g.lista.map(i => (
                <button key={i.id} type="button" className="chip chip--boton" aria-pressed={elegidos.includes(i.id)} onClick={() => alternar(i.id)}>{i.nombre}</button>
              ))}
            </div>
          </fieldset>
        ))}
      </details>
    </section>
  );
}
