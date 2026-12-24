import { lazy, Suspense, useEffect } from 'react';
import { crearPerfil, estadoLocal, useEstado } from './data/store';
import { avisar, datosDeLaCuenta, recargar, salir, useSesion } from './data/sesion';
import { ir, useRuta, RUTAS_DE_CUENTA, type Ruta } from './lib/router';
import { Navegacion } from './components/Navegacion';
import { Bienvenida } from './screens/Bienvenida';
import { Asistente, borradorVacio } from './screens/Asistente';
import { Inicio } from './screens/Inicio';
import { Progreso } from './screens/Progreso';
import { Perfil } from './screens/Perfil';
import { Codigo, CrearCuenta, Entrar, NuevaClave, Olvide, Unirme } from './screens/Cuenta';
import { CambiarDeHogar, ElegirPerfil, HogarOcupado, PreparandoHogar, YaEnEsteHogar } from './screens/PrimerInicio';
import { primerPaso, vistaSinSesion } from '@core/nube.ts';

// Laboratorio 3D (#/lab-3d, sin enlace en el menú): se carga aparte, con Three.js, solo si se abre.
import { SiFalla } from './components/SiFalla';
import { Celebraciones } from './components/Celebraciones';
const Lab3D = lazy(() => import('./screens/Lab3D'));
// Comida y Mercado (ciclos, CP-04b) se cargan al abrirlos: Inicio no los necesita.
const Comida = lazy(() => import('./screens/Comida').then(m => ({ default: m.Comida })));
const Mercado = lazy(() => import('./screens/Mercado').then(m => ({ default: m.Mercado })));
const Movimiento = lazy(() => import('./screens/Movimiento').then(m => ({ default: m.Movimiento })));

const TITULOS: Record<Ruta, string> = {
  '/': 'Inicio', '/comida': 'Comida', '/mercado': 'Mercado', '/movimiento': 'Movimiento',
  '/progreso': 'Progreso', '/perfil': 'Perfil', '/nuevo': 'Crear perfil',
  '/entrar': 'Iniciar sesión', '/crear-cuenta': 'Crear cuenta', '/codigo': 'Código', '/olvide': 'Recuperar acceso', '/nueva-clave': 'Contraseña nueva', '/unirme': 'Te invitaron a un hogar',
  '/lab-3d': 'Laboratorio 3D',
};

const PANTALLAS_DE_CUENTA: Partial<Record<Ruta, () => React.JSX.Element>> = {
  '/entrar': Entrar, '/crear-cuenta': CrearCuenta, '/codigo': Codigo, '/olvide': Olvide, '/unirme': Unirme,
};

function Pantalla({ children, asistente = false }: { children: React.ReactNode; asistente?: boolean }) {
  // Pantallas sin menú (bienvenida, cuenta, registro, laboratorio): sin el margen del menú lateral ni el espacio de la barra flotante.
  return <main id="principal" tabIndex={-1} className={`pantalla pantalla--sola${asistente ? ' pantalla--asistente' : ''}`}>{children}</main>;
}

function Aviso() {
  const { aviso } = useSesion();
  if (!aviso) return null;
  return (
    <div className="aviso" role="status">
      <span>{aviso}</span>
      <button type="button" className="boton boton--fantasma" onClick={() => avisar(null)}>Entendido</button>
    </div>
  );
}

export function App() {
  const ruta = useRuta();
  const sesion = useSesion();
  const { perfiles, activo, menu } = useEstado();
  const conCuentas = sesion.fase !== 'sin-nube';
  const conSesion = sesion.fase === 'con-sesion';
  const esCuenta = RUTAS_DE_CUENTA.includes(ruta);

  useEffect(() => { document.title = `${TITULOS[ruta]} · Better Together`; }, [ruta]);

  // Con sesión no hay bienvenida ni pantallas de entrar/crear cuenta; sin cuentas configuradas, tampoco hay pantallas de cuenta.
  useEffect(() => {
    if (conSesion && esCuenta && ruta !== '/nueva-clave') ir('/');
    if (!conCuentas && esCuenta) ir('/');
  }, [conSesion, conCuentas, esCuenta, ruta]);

  if (sesion.fase === 'cargando') {
    return <Pantalla><section className="cuenta" aria-busy="true"><p className="cuenta__cargando">Cargando…</p></section></Pantalla>;
  }

  if (ruta === '/lab-3d') return <Pantalla><SiFalla que="el laboratorio 3D"><Suspense fallback={<p className="cuenta__cargando">Cargando el laboratorio…</p>}><Lab3D /></Suspense></SiFalla></Pantalla>;

  // ───── Pantallas de cuenta (sin menú) ─────
  if (ruta === '/nueva-clave' || (conSesion && sesion.recuperando)) {
    return <Pantalla>{conSesion ? <NuevaClave /> : <Olvide />}</Pantalla>;
  }
  if (esCuenta && conCuentas && !conSesion) {
    const Cuenta = PANTALLAS_DE_CUENTA[ruta];
    if (Cuenta) return <Pantalla><Cuenta /></Pantalla>;
  }

  // ───── Con sesión: primer inicio (perfil y hogar) y luego la app ─────
  if (conSesion && sesion.usuario && sesion.errorCarga) {
    return (
      <Pantalla>
        <section className="cuenta" aria-labelledby="error-titulo">
          <div className="cuenta__caja">
            <h1 id="error-titulo" className="titulo cuenta__titulo">No pudimos <em>cargar</em> tu cuenta</h1>
            <p className="lead lead--claro">{sesion.errorCarga}</p>
            <button type="button" className="boton boton--principal boton--grande" onClick={() => void recargar()}>Intentar de nuevo</button>
            <div className="cuenta__pie"><button type="button" className="enlace enlace--claro" onClick={() => void salir()}>Cerrar sesión</button></div>
          </div>
        </section>
      </Pantalla>
    );
  }
  if (conSesion && sesion.usuario) {
    const yo = sesion.usuario.id;
    const mio = perfiles.find(p => p.id === yo);
    const paso = primerPaso({
      tienePerfil: !!mio, perfilesLocales: estadoLocal().perfiles.length, ningunoSoyYo: sesion.sinElegir,
      tieneHogar: !!sesion.hogar, invitacion: sesion.invitacion, invitacionDeMiHogar: sesion.invitacionMia,
      hogarConOtros: sesion.tarjetas.some(t => t.user_id !== yo), hogarConMenu: !!menu,
    });
    if (paso === 'elegir-perfil') return <Pantalla><ElegirPerfil /><Aviso /></Pantalla>;
    if (!mio) {
      const cuenta = datosDeLaCuenta();
      return (
        <Pantalla asistente>
          <Asistente titulo="Tu perfil" inicial={{ ...borradorVacio(), nombre: cuenta.nombre, apellido: cuenta.apellido }} alGuardar={b => { crearPerfil({ ...b, celular: cuenta.celular }); ir('/'); }} />
          <Aviso />
        </Pantalla>
      );
    }
    if (paso === 'unirse' || paso === 'crear-hogar') return <Pantalla><PreparandoHogar paso={paso} nombre={mio.nombre} /></Pantalla>;
    if (paso === 'confirmar-cambio') return <Pantalla><CambiarDeHogar hogar={sesion.hogar?.nombre ?? 'tu hogar'} nombre={mio.nombre} /><Aviso /></Pantalla>;
    if (paso === 'revisando') return <Pantalla><section className="cuenta" aria-busy="true"><p className="cuenta__cargando" role="status">Revisando la invitación…</p></section></Pantalla>;
    if (paso === 'ya-en-hogar') return <Pantalla><YaEnEsteHogar hogar={sesion.hogar?.nombre ?? 'tu hogar'} /></Pantalla>;
    if (paso === 'hogar-ocupado') return <Pantalla><HogarOcupado hogar={sesion.hogar?.nombre ?? 'tu hogar'} /></Pantalla>;
    if (ruta === '/nuevo') { ir('/perfil'); return null; }
    const visto = perfiles.find(p => p.id === activo && !p.soloTarjeta) ?? mio;
    return <Marco ruta={ruta} perfil={visto} mio={mio} />;
  }

  // ───── Modo local (sin cuentas o sin sesión) ─────
  // Recién cerrada la sesión se ve la bienvenida: nunca lo que quedó de la cuenta ni, sin pedirlo, el modo de prueba.
  const salio = conCuentas && sesion.salio;
  const perfil = perfiles.find(p => p.id === activo) ?? perfiles[0];
  if (ruta === '/nuevo' && !salio) {
    return (
      <Pantalla asistente>
        <Asistente
          titulo={perfiles.length ? 'Agregar a alguien' : 'Crear perfil'}
          alCancelar={perfiles.length ? () => history.back() : () => ir('/')}
          alGuardar={b => { crearPerfil(b); ir('/'); }}
        />
      </Pantalla>
    );
  }
  if (!perfil || vistaSinSesion({ salio, perfilesDePrueba: perfiles.length }) === 'bienvenida') {
    return <Pantalla><Bienvenida conCuentas={conCuentas} hayPerfiles={perfiles.length > 0} /></Pantalla>;
  }
  return <Marco ruta={ruta} perfil={perfil} mio={perfil} />;
}

/** Sección para el degradado del panel (libs/ui/styles/tema.css). */
const seccionDe = (ruta: Ruta) => (ruta === '/' ? 'inicio' : ruta.slice(1));

function Marco({ ruta, perfil, mio }: { ruta: Ruta; perfil: Parameters<typeof Inicio>[0]['perfil']; mio: Parameters<typeof Perfil>[0]['perfil'] }) {
  return (
    <div className="marco" data-seccion={seccionDe(ruta)}>
      <a className="saltar" href="#principal" onClick={e => { e.preventDefault(); document.getElementById('principal')?.focus(); }}>Saltar al contenido</a>
      <Navegacion ruta={ruta} />
      <main id="principal" tabIndex={-1} className="pantalla" key={ruta}>
        {ruta === '/' && <Inicio perfil={perfil} />}
        {(ruta === '/comida' || ruta === '/mercado') && (
          <SiFalla que={ruta === '/comida' ? 'la comida' : 'el mercado'}>
            <Suspense fallback={<p className="cuenta__cargando">Cargando…</p>}>{ruta === '/comida' ? <Comida /> : <Mercado />}</Suspense>
          </SiFalla>
        )}
        {ruta === '/movimiento' && <SiFalla que="Movimiento"><Suspense fallback={<p className="cuenta__cargando">Cargando…</p>}><Movimiento key={mio.id} perfil={mio} /></Suspense></SiFalla>}
        {ruta === '/progreso' && <Progreso perfil={perfil} />}
        {ruta === '/perfil' && <Perfil key={mio.id} perfil={mio} />}
        <footer className="pie">
          <p>Better Together orienta; no reemplaza a profesionales de salud, nutrición ni fisioterapia.</p>
        </footer>
      </main>
      <Aviso />
      <Celebraciones key={mio.id} mio={mio} />
    </div>
  );
}
