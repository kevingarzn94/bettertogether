// Pantallas de cuenta (CP-03a): funcionales y sencillas, en modo oscuro. El diseño final llega en CP-03b.
import { useState, type FormEvent, type ReactNode } from 'react';
import { normalizarCelular } from '@core/nube.ts';
import { codigoPendiente, crearCuenta, entrar, irACodigoDeRecuperacion, nuevaClave, olvide, reenviar, useSesion, verificarCodigo, type TipoCodigo } from '../data/sesion';
import { Icono } from '../components/Icono';

const CLAVE_MINIMA = 8;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Marco({ eyebrow, titulo, children, pie }: { eyebrow: string; titulo: ReactNode; children: ReactNode; pie?: ReactNode }) {
  return (
    <section className="cuenta" aria-labelledby="cuenta-titulo">
      <div className="cuenta__caja">
        <a className="marca cuenta__marca" href="#/"><span className="marca-aros" aria-hidden="true" /> Better <em>Together</em></a>
        <p className="eyebrow eyebrow--claro">{eyebrow}</p>
        <h1 id="cuenta-titulo" className="titulo cuenta__titulo">{titulo}</h1>
        {children}
        {pie && <div className="cuenta__pie">{pie}</div>}
      </div>
    </section>
  );
}

/** En «Crear cuenta» e «Iniciar sesión», si llegó con un enlace de invitación. */
function NotaInvitacion() {
  const { invitacion } = useSesion();
  if (!invitacion) return null;
  return <p className="nota nota--claro cuenta__invitacion" role="note">Al terminar entras al hogar que te invitó.</p>;
}

function MensajeError({ texto }: { texto: string | null }) {
  return <p className="cuenta__error" role="alert" aria-live="assertive">{texto ?? ''}</p>;
}

function Clave({ valor, alCambiar, etiqueta = 'Contraseña', nueva = false }: { valor: string; alCambiar: (v: string) => void; etiqueta?: string; nueva?: boolean }) {
  const [ver, setVer] = useState(false);
  return (
    <label className="campo">
      <span className="campo__etiqueta">{etiqueta}{nueva && <small> · mínimo {CLAVE_MINIMA} caracteres</small>}</span>
      <span className="campo__con-boton">
        <input type={ver ? 'text' : 'password'} value={valor} onChange={e => alCambiar(e.target.value)} required
          minLength={nueva ? CLAVE_MINIMA : undefined} autoComplete={nueva ? 'new-password' : 'current-password'} spellCheck={false} />
        <button type="button" className="campo__boton" onClick={() => setVer(v => !v)} aria-pressed={ver} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
          <Icono nombre={ver ? 'ojoCerrado' : 'ojo'} tam={20} />
        </button>
      </span>
    </label>
  );
}

function useEnvio() {
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enviar = async (fn: () => Promise<string | null>) => {
    setEnviando(true); setError(null);
    const e = await fn();
    setEnviando(false); setError(e);
  };
  return { error, setError, enviando, enviar };
}

export function CrearCuenta() {
  const [d, setD] = useState({ nombre: '', apellido: '', celular: '', correo: '', clave: '' });
  const { error, setError, enviando, enviar } = useEnvio();
  const campo = (k: keyof typeof d) => (e: { target: { value: string } }) => setD(prev => ({ ...prev, [k]: e.target.value }));

  const alEnviar = (ev: FormEvent) => {
    ev.preventDefault();
    const cel = normalizarCelular(d.celular);
    if (!d.nombre.trim()) return setError('Escribe tu nombre.');
    if (cel.error) return setError(cel.error);
    if (!CORREO.test(d.correo.trim())) return setError('Revisa el correo.');
    if (d.clave.length < CLAVE_MINIMA) return setError(`La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.`);
    void enviar(() => crearCuenta({ ...d, celular: cel.valor }));
  };

  return (
    <Marco eyebrow="Crear cuenta" titulo={<>Empecemos <em>juntos</em></>}
      pie={<p>¿Ya tienes cuenta? <a href="#/entrar">Inicia sesión</a></p>}>
      <NotaInvitacion />
      <form className="cuenta__formulario" onSubmit={alEnviar} noValidate>
        <div className="cuenta__fila">
          <label className="campo"><span className="campo__etiqueta">Nombre</span>
            <input value={d.nombre} onChange={campo('nombre')} required maxLength={60} autoComplete="given-name" /></label>
          <label className="campo"><span className="campo__etiqueta">Apellido</span>
            <input value={d.apellido} onChange={campo('apellido')} maxLength={60} autoComplete="family-name" /></label>
        </div>
        <label className="campo"><span className="campo__etiqueta">Celular <small>· opcional</small></span>
          <span className="campo__prefijo"><span aria-hidden="true">+57</span>
            <input type="tel" inputMode="tel" value={d.celular} onChange={campo('celular')} autoComplete="tel-national" aria-describedby="cel-ayuda" placeholder="300 000 0000" /></span>
          <small id="cel-ayuda">Si es de otro país, escríbelo con su indicativo (+…).</small>
        </label>
        <label className="campo"><span className="campo__etiqueta">Correo</span>
          <input type="email" inputMode="email" value={d.correo} onChange={campo('correo')} required autoComplete="email" spellCheck={false} /></label>
        <Clave valor={d.clave} alCambiar={v => setD(prev => ({ ...prev, clave: v }))} nueva />
        <MensajeError texto={error} />
        <button type="submit" className="boton boton--principal boton--grande" disabled={enviando}>
          {enviando ? 'Creando…' : <>Crear cuenta <Icono nombre="flecha" tam={20} /></>}
        </button>
      </form>
    </Marco>
  );
}

export function Entrar() {
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const { error, enviando, enviar } = useEnvio();
  return (
    <Marco eyebrow="Iniciar sesión" titulo={<>Hola de <em>nuevo</em></>}
      pie={<p>¿No tienes cuenta? <a href="#/crear-cuenta">Crea una</a></p>}>
      <NotaInvitacion />
      <form className="cuenta__formulario" onSubmit={ev => { ev.preventDefault(); void enviar(() => entrar(correo, clave)); }}>
        <label className="campo"><span className="campo__etiqueta">Correo</span>
          <input type="email" inputMode="email" value={correo} onChange={e => setCorreo(e.target.value)} required autoComplete="username" spellCheck={false} /></label>
        <Clave valor={clave} alCambiar={setClave} />
        <a className="enlace enlace--claro" href="#/olvide">Olvidé mi contraseña</a>
        <MensajeError texto={error} />
        <button type="submit" className="boton boton--principal boton--grande" disabled={enviando}>
          {enviando ? 'Entrando…' : <>Entrar <Icono nombre="flecha" tam={20} /></>}
        </button>
      </form>
    </Marco>
  );
}

export function Olvide() {
  const [correo, setCorreo] = useState(codigoPendiente().correo);
  const [enviado, setEnviado] = useState(false);
  const { error, enviando, enviar } = useEnvio();
  const pedir = () => enviar(async () => { const e = await olvide(correo); setEnviado(!e); return e; });
  return (
    <Marco eyebrow="Recuperar acceso" titulo={<>¿Olvidaste tu <em>contraseña</em>?</>}
      pie={<p><a href="#/entrar">Volver a iniciar sesión</a></p>}>
      {!enviado ? (
        <form className="cuenta__formulario" onSubmit={ev => { ev.preventDefault(); void pedir(); }}>
          <p className="lead lead--claro">Escribe tu correo y te enviamos un enlace para poner una contraseña nueva.</p>
          <label className="campo"><span className="campo__etiqueta">Correo</span>
            <input type="email" inputMode="email" value={correo} onChange={e => setCorreo(e.target.value)} required autoComplete="email" spellCheck={false} /></label>
          <MensajeError texto={error} />
          <button type="submit" className="boton boton--principal boton--grande" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviarme el enlace'}</button>
        </form>
      ) : (
        <div className="cuenta__formulario" role="status">
          <p className="lead lead--claro"><strong>Te enviamos un enlace: ábrelo en este mismo navegador.</strong></p>
          <p className="nota nota--claro">
            Lo enviamos a {correo.trim()}. Si lo abres en otro navegador (por ejemplo, el de la app de Gmail en el celular), no funcionará:
            copia el enlace y pégalo en la barra de direcciones de este navegador. Revisa también la carpeta de spam.
          </p>
          <MensajeError texto={error} />
          <button type="button" className="boton boton--borde-claro boton--grande" disabled={enviando} onClick={() => void pedir()}>{enviando ? 'Enviando…' : 'Enviarlo de nuevo'}</button>
          <button type="button" className="enlace enlace--claro" onClick={() => irACodigoDeRecuperacion(correo)}>¿Te llegó un código?</button>
        </div>
      )}
    </Marco>
  );
}

export function Codigo() {
  const pendiente = codigoPendiente();
  const [correo, setCorreo] = useState(pendiente.correo);
  const [tipo] = useState<TipoCodigo>(pendiente.tipo);
  const [codigo, setCodigo] = useState('');
  const [reenviado, setReenviado] = useState(false);
  const { error, setError, enviando, enviar } = useEnvio();
  const enviarOtro = async () => { setError(null); const e = await reenviar(tipo, correo); setError(e); setReenviado(!e); };

  return (
    <Marco eyebrow={tipo === 'signup' ? 'Confirma tu correo' : 'Recuperar acceso'} titulo={<>Escribe el <em>código</em> que te llegó</>}
      pie={<p>{tipo === 'signup' ? <>¿Ya tenías cuenta? <a href="#/entrar">Inicia sesión</a></> : <a href="#/entrar">Volver a iniciar sesión</a>}</p>}>
      <form className="cuenta__formulario" onSubmit={ev => { ev.preventDefault(); void enviar(() => verificarCodigo(tipo, correo, codigo)); }}>
        <p className="lead lead--claro">
          Lo enviamos a {pendiente.correo ? <strong>{pendiente.correo}</strong> : 'tu correo'}. También puedes tocar el enlace del correo,
          pero el enlace solo funciona en este mismo navegador; el código funciona en cualquiera.
        </p>
        {!pendiente.correo && (
          <label className="campo"><span className="campo__etiqueta">Correo</span>
            <input type="email" value={correo} onChange={e => setCorreo(e.target.value)} required autoComplete="email" /></label>
        )}
        <label className="campo"><span className="campo__etiqueta">Código de 6 dígitos</span>
          <input className="campo__codigo" value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required aria-describedby="codigo-ayuda" /></label>
        <small id="codigo-ayuda" className="nota nota--claro">Revisa también la carpeta de spam. El código vence en una hora.</small>
        <MensajeError texto={error} />
        <button type="submit" className="boton boton--principal boton--grande" disabled={enviando || codigo.length !== 6}>{enviando ? 'Revisando…' : 'Confirmar'}</button>
        <button type="button" className="enlace enlace--claro" onClick={() => void enviarOtro()}>Reenviar el código</button>
        {reenviado && <p className="nota nota--claro" role="status">Listo: te enviamos un código nuevo.</p>}
      </form>
    </Marco>
  );
}

export function NuevaClave() {
  const [clave, setClave] = useState('');
  const [otra, setOtra] = useState('');
  const { error, setError, enviando, enviar } = useEnvio();
  return (
    <Marco eyebrow="Recuperar acceso" titulo={<>Tu contraseña <em>nueva</em></>}>
      <form className="cuenta__formulario" onSubmit={ev => {
        ev.preventDefault();
        if (clave.length < CLAVE_MINIMA) return setError(`Debe tener al menos ${CLAVE_MINIMA} caracteres.`);
        if (clave !== otra) return setError('Las dos contraseñas no coinciden.');
        void enviar(() => nuevaClave(clave));
      }}>
        <Clave valor={clave} alCambiar={setClave} etiqueta="Contraseña nueva" nueva />
        <Clave valor={otra} alCambiar={setOtra} etiqueta="Repítela" nueva />
        <MensajeError texto={error} />
        <button type="submit" className="boton boton--principal boton--grande" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar contraseña'}</button>
      </form>
    </Marco>
  );
}

/** «#/unirme?codigo=…» sin sesión: crear cuenta o iniciar sesión, y al terminar entra al hogar de quien invitó. */
export function Unirme() {
  const { invitacion } = useSesion();
  if (!invitacion) {
    return (
      <Marco eyebrow="Invitación" titulo={<>Este enlace <em>no sirve</em></>} pie={<p><a href="#/">Ir a la bienvenida</a></p>}>
        <p className="lead lead--claro">No trae un código de invitación válido. Pide a quien te invitó que te envíe un enlace nuevo.</p>
      </Marco>
    );
  }
  return (
    <Marco eyebrow="Invitación" titulo={<>Te invitaron a <em>un hogar</em></>}>
      <p className="lead lead--claro">Crea tu cuenta (o entra con la tuya) y quedas en el mismo hogar: el menú y el mercado se comparten. Tus datos siguen siendo tuyos: tú decides a quién se los muestras.</p>
      <div className="cuenta__acciones">
        <a className="boton boton--principal boton--grande" href="#/crear-cuenta">Crear cuenta <Icono nombre="flecha" tam={20} /></a>
        <a className="boton boton--borde-claro boton--grande" href="#/entrar">Iniciar sesión</a>
      </div>
      <p className="nota nota--claro">La invitación sirve una sola vez y vence en 7 días.</p>
    </Marco>
  );
}
