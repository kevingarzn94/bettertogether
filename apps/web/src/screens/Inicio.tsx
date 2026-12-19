import type { CSSProperties } from 'react';
import { lazy, Suspense, useMemo, useState } from 'react';
import {
  HABITOS, alternarHabito, elegirPerfil, enNube, evitarDelHogar, hoyISO, marcarComida, metaParaPorcion, metasDe, useEstado, yo,
  type ComidaId, type Perfil,
} from '../data/store';
import { useSesion } from '../data/sesion';
import { FranjaModoPrueba } from '../components/FranjaModoPrueba';
import { Orbita } from '../components/Orbita';
import { Icono } from '../components/Icono';
import { AnillosEnergia, type AnilloPersona } from '../components/AnillosEnergia';
import { Anillo, BarraMacro, Tarjeta } from '../components/ui';
import { saludo } from '../lib/motion';
import { colorEnOscuro } from '../lib/color';
import { COCINAS, COMIDAS } from '@core/recetas.ts';
import { RECETAS } from '@core/recetario.ts';
import { porcion } from '@core/porciones.ts';
import { metasMacro, registroDePorcion, restante, type Restante } from '@core/restante.ts';
import { semana, textoDia, TOTAL_HABITOS } from '@core/semana.ts';
import { camino, type Camino } from '@core/camino.ts';
import { claveCocinado, indiceDeHoy, type CicloHogar } from '@core/ciclo.ts';
import type { Menu } from '@core/menu.ts';

const animos = [
  'Hoy cuenta cualquier paso, por pequeño que sea.',
  '¡Buen comienzo! Lo sencillo, sostenido, gana.',
  'Vas muy bien. Sigue a tu ritmo.',
  'Qué buen día llevas.',
  'Casi todo en verde. Respira y disfruta.',
  'Día completo. Celebra, también descansando.',
];

const recetaPorId = new Map(RECETAS.map(r => [r.id, r]));
const nombreCocina = (id: string) => COCINAS.find(c => c.id === id)?.nombre ?? id;
const n0 = (n: number) => Math.round(n).toLocaleString('es-CO');
const n1 = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 1 });
const hoyIndice = () => (new Date().getDay() + 6) % 7;

/** Platos de hoy: del ciclo abierto si hoy cae en él; si no hay ciclo, del menú semanal de antes. */
function platosDeHoy(ciclo: CicloHogar | null, menu: Menu | null, hoy: string) {
  if (ciclo && ciclo.estado !== 'terminado') {
    const d = indiceDeHoy(ciclo, hoy);
    if (d === null) return { dia: null, cocinados: [] as ComidaId[], fuera: true };
    const m = ciclo.menu[d] ?? {};
    const dia = { desayuno: m.desayuno ?? null, almuerzo: m.almuerzo ?? null, cena: m.cena ?? null };
    return { dia, cocinados: COMIDAS.map(c => c.id).filter(c => ciclo.cocinados[claveCocinado(d + 1, c)]), fuera: false };
  }
  return { dia: menu?.dias[hoyIndice()] ?? null, cocinados: [] as ComidaId[], fuera: false };
}

export function Inicio({ perfil }: { perfil: Perfil }) {
  const { perfiles, habitos, comidas, menu, pesos, ciclo } = useEstado();
  const { fotos } = useSesion();
  const nube = enNube();
  const hoy = hoyISO();
  // Con cuenta: avatares de quienes me comparten todo, y cada quien marca solo lo suyo.
  const visibles = nube ? perfiles.filter(p => !p.soloTarjeta) : perfiles;
  const soloLectura = nube && perfil.id !== yo();
  // «Lo comí» lo marca la persona: con cuenta, yo; en modo de prueba, el perfil que se está viendo.
  const quienMarca = (nube ? perfiles.find(p => p.id === yo()) : perfil) ?? null;
  const hechos = habitos[perfil.id]?.[hoy] ?? [];
  const dias = useMemo(() => semana(hoy, habitos[perfil.id]), [hoy, habitos, perfil.id]);
  const fecha = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  // Yo primero (o el perfil que se ve en modo de prueba) y después el resto del hogar.
  const hogar = useMemo(() => {
    const primero = quienMarca ?? perfil;
    return [primero, ...perfiles.filter(p => p.id !== primero.id)];
  }, [perfiles, perfil, quienMarca]);
  const caminoMio = useMemo(() => camino(pesos[perfil.id] ?? [], perfil.pesoObjetivoKg), [pesos, perfil]);

  return (
    <>
      <FranjaModoPrueba />
      <header className="hero inicio-cabeza" aria-labelledby="hola">
        <Orbita intensidad={0.6} juntar={hechos.length === HABITOS.length} />
        <div className="hero__contenido">
          <p className="eyebrow">{fecha}</p>
          <div className="inicio-cabeza__saludo">
            <h1 id="hola" className="titulo titulo--hero">{saludo()}, <em>{perfil.nombre}</em></h1>
            {/* En el celular el acceso a Perfil vive aquí (la barra de abajo solo lleva las secciones). */}
            <a className="inicio-cabeza__yo avatar" href="#/perfil" style={{ '--c': (quienMarca ?? perfil).color } as CSSProperties}>
              {fotos[(quienMarca ?? perfil).id] ? <img className="avatar__foto" src={fotos[(quienMarca ?? perfil).id]} alt="" /> : <span aria-hidden="true">{(quienMarca ?? perfil).nombre.slice(0, 1).toUpperCase()}</span>}
              <span className="sr">Mi perfil</span>
            </a>
          </div>
          <div className="inicio-cabeza__fila">
            <div className={`quienes${visibles.length === 1 ? ' quienes--uno' : ''}`} role="group" aria-label="Cambiar de perfil">
              {visibles.map(p => (
                <button key={p.id} type="button" className="avatar" style={{ '--c': p.color } as CSSProperties}
                  aria-pressed={p.id === perfil.id} onClick={() => elegirPerfil(p.id)} title={p.nombre}>
                  {fotos[p.id] ? <img className="avatar__foto" src={fotos[p.id]} alt="" /> : <span aria-hidden="true">{p.nombre.slice(0, 1).toUpperCase()}</span>}
                  <span className="sr">Ver perfil de {p.nombre}</span>
                </button>
              ))}
            </div>
            <a className="boton boton--borde boton--chico" href={nube ? '#/perfil' : '#/nuevo'}>
              <Icono nombre={nube ? 'invitar' : 'mas'} tam={18} /> {nube ? 'Invitar a mi hogar' : 'Agregar a alguien'}
            </a>
          </div>
        </div>
      </header>

      <div className="contenido inicio">
        <ol className="semana-dias revela" aria-label={`Esta semana: ${dias.filter(d => d.estado === 'algo').length} días con algo bueno`}>
          {dias.map(d => (
            <li key={d.fecha} className={`semana-dia semana-dia--${d.estado}${d.hoy ? ' is-hoy' : ''}`} aria-current={d.hoy ? 'date' : undefined}>
              <span className="semana-dia__corto">{d.corto}</span>
              <span className="semana-dia__num">{d.numero}</span>
              <span className="semana-dia__marca">{d.estado === 'futuro' ? '' : `${d.hechos}/${TOTAL_HABITOS}`}</span>
              <span className="sr">{textoDia(d)}</span>
            </li>
          ))}
        </ol>

        <Energia personas={hogar} hoy={hoy} />

        <ComidasDeHoy {...platosDeHoy(ciclo, menu, hoy)} hayMenu={!!menu || !!ciclo} quienMarca={quienMarca} personas={hogar} hoy={hoy}
          marcadas={quienMarca ? comidas[quienMarca.id]?.[hoy] ?? {} : {}} evitar={menu?.evitar ?? evitarDelHogar(perfiles)} />

        <Tarjeta className="inicio__habitos revela" aria-labelledby="hoy" style={{ '--i': 2 } as CSSProperties}>
          <div className="tarjeta__cabeza">
            <div>
              <p className="eyebrow">Hoy · {hechos.length} de {HABITOS.length}</p>
              <h2 id="hoy" className="subtitulo">Pequeñas cosas que <em>suman</em></h2>
              <p className="texto-suave" aria-live="polite">{animos[hechos.length]}</p>
            </div>
            <Anillo valor={hechos.length} total={HABITOS.length} etiqueta="Hábitos de hoy" tam={88} />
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
        </Tarjeta>

        <div className="inicio__lateral">
          <a className="tarjeta-movimiento revela" href="#/movimiento" style={{ '--i': 3 } as CSSProperties}>
            <span className="tarjeta-movimiento__eyebrow">Movimiento · llega pronto</span>
            <strong className="tarjeta-movimiento__titulo">Moverse juntos, a su ritmo</strong>
            <span>Rutinas revisadas por un profesional y ejercicios en 3D. Mientras tanto, «Me moví 30 min» también cuenta.</span>
            <span className="tarjeta-movimiento__boton">Ver lo que viene <Icono nombre="flecha" tam={18} /></span>
          </a>
          <MiCamino c={caminoMio} perfil={perfil} />
        </div>
      </div>
    </>
  );
}

/** «Nuestra energía de hoy»: anillos entrelazados con lo que le queda a cada quien y los macros con «faltan X g». */
function Energia({ personas, hoy }: { personas: Perfil[]; hoy: string }) {
  const { comidas } = useEstado();
  const filas = personas.map(p => {
    const metas = p.soloTarjeta ? null : metasDe(p);
    const r: Restante | null = metas ? restante(metasMacro(metas), comidas[p.id]?.[hoy]) : null;
    return { p, r, numeros: !!r && !p.ocultarNumeros, color: colorEnOscuro(p.color) };
  });
  const yoFila = filas[0];
  if (!yoFila.r && personas.length === 1) {
    return (
      <Tarjeta className="inicio__energia revela" aria-labelledby="energia">
        <h2 id="energia" className="subtitulo">Tu energía de <em>hoy</em></h2>
        <p className="texto-suave">Completa tu perfil (fecha de nacimiento, estatura y peso) para estimar tu energía y lo que te queda en el día.</p>
        <a className="boton boton--principal" href="#/perfil">Completar mi perfil</a>
      </Tarjeta>
    );
  }
  const anillos: AnilloPersona[] = filas.map(({ p, r, numeros, color }) => ({
    id: p.id, nombre: p.nombre, color,
    avance: !r ? null : numeros ? r.lleva.kcal / r.meta.kcal : r.lleva.comidas / 3,
    cifra: !r ? p.nombre : numeros ? n0(r.kcal) : `${r.lleva.comidas}/3`,
    pie: !r ? 'sin compartir' : numeros ? `kcal ${p.nombre}` : `comidas ${p.nombre}`,
  }));
  const aria = filas.map(({ p, r, numeros }) => !r ? `${p.nombre} no comparte sus cifras`
    : numeros ? `a ${p.nombre} le quedan ${n0(r.kcal)} de ${n0(r.meta.kcal)} kcal` : `${p.nombre} lleva ${r.lleva.comidas} de 3 comidas`).join('; ');
  const incompleto = filas.some(f => f.r?.lleva.incompleto);
  return (
    <Tarjeta className="inicio__energia revela" aria-labelledby="energia" style={{ '--i': 1 } as CSSProperties}>
      <h2 id="energia" className="subtitulo">{personas.length > 1 ? 'Nuestra' : 'Tu'} energía de <em>hoy</em></h2>
      <div className={`energia${personas.length === 1 ? ' energia--sola' : ''}`}>
        <figure className="energia__anillos">
          <AnillosConSelector personas={anillos} etiqueta={aria} />
          <figcaption className="nota">Lo que le queda a cada quien para hoy. Se descuenta al marcar «Lo comí».</figcaption>
        </figure>
        <div className="energia__personas">
          {filas.map(({ p, r, numeros, color }) => (
            <div key={p.id} className="energia__persona">
              <p className="energia__quien"><span className="punto-color" style={{ background: color }} aria-hidden="true" />{p.nombre}
                {r && numeros && <small> meta {n0(r.meta.kcal)} kcal{r.encima > 0 ? ` · ${n0(r.encima)} por encima hoy` : ''}</small>}</p>
              {!r
                ? <p className="nota">{p.soloTarjeta ? 'No te comparte sus cifras: solo ves su anillo.' : 'Le faltan datos en su perfil para calcular su energía.'}</p>
                : numeros
                  ? (
                    <>
                      <BarraMacro macro="proteina" lleva={r.lleva.proteina} meta={r.meta.proteina} />
                      <BarraMacro macro="carbohidrato" lleva={r.lleva.carbohidratos} meta={r.meta.carbohidratos} aprox />
                      <BarraMacro macro="grasa" lleva={r.lleva.grasa} meta={r.meta.grasa} />
                    </>
                  )
                  : <p className="nota">Prefiere no ver cifras: lleva {r.lleva.comidas} de 3 comidas del menú.</p>}
            </div>
          ))}
          {incompleto && <p className="nota">Algún plato tiene ingredientes sin cifra verificada: lo comido puede ser un poco más de lo que se ve.</p>}
        </div>
      </div>
    </Tarjeta>
  );
}

// SELECTOR TEMPORAL «Anillos: plano / 3D» (CP-04a.2): para comparar en vivo. Se quita cuando Kevin decida (ver HOJA_DE_RUTA.md).
const Anillos3D = lazy(() => import('../components/Anillos3D').then(m => ({ default: m.Anillos3D })));
const CLAVE_ANILLOS = 'bt.anillos';
function leerEstilo(): 'plano' | '3d' {
  try { return localStorage.getItem(CLAVE_ANILLOS) === '3d' ? '3d' : 'plano'; } catch { return 'plano'; }
}

function AnillosConSelector({ personas, etiqueta }: { personas: AnilloPersona[]; etiqueta: string }) {
  const [estilo, setEstilo] = useState(leerEstilo);
  const [fallo, setFallo] = useState<string | null>(null);
  const elegir = (e: 'plano' | '3d') => {
    setEstilo(e); setFallo(null);
    try { localStorage.setItem(CLAVE_ANILLOS, e); } catch { /* sin almacenamiento: vale solo por esta visita */ }
  };
  const plano = <AnillosEnergia personas={personas} etiqueta={etiqueta} />;
  return (
    <>
      <div className="anillos-estilo chips" role="radiogroup" aria-label="Anillos (prueba temporal)">
        <span className="anillos-estilo__nombre" aria-hidden="true">Anillos:</span>
        {(['plano', '3d'] as const).map(e => (
          <label key={e} className="chip chip--chico"><input type="radio" name="anillos-estilo" checked={estilo === e} onChange={() => elegir(e)} /><span>{e === 'plano' ? 'plano' : '3D'}</span></label>
        ))}
      </div>
      {estilo === 'plano' || fallo ? (
        <>
          {plano}
          {fallo && <p className="nota" role="status">El 3D no está disponible en este navegador ({fallo}). Se ven los anillos planos.</p>}
        </>
      ) : (
        <>
          <Suspense fallback={plano}>
            <Anillos3D personas={personas.map(p => ({ color: p.color, avance: p.avance }))} etiqueta={etiqueta} className="anillos3d" alFallar={setFallo} />
          </Suspense>
          <ul className="anillos3d__cifras">
            {personas.map(p => (
              <li key={p.id}><span className="punto-color" style={{ background: p.color }} aria-hidden="true" /><strong>{p.cifra ?? p.nombre}</strong> {p.pie}</li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** Comidas de hoy del menú del hogar, con la porción de cada persona y «Lo comí» para quien marca. */
function ComidasDeHoy({ dia, cocinados, fuera, hayMenu, quienMarca, personas, hoy, marcadas, evitar }: {
  dia: Record<ComidaId, string | null> | null; cocinados: ComidaId[]; fuera: boolean; hayMenu: boolean; quienMarca: Perfil | null; personas: Perfil[]; hoy: string;
  marcadas: Partial<Record<ComidaId, { receta: string }>>; evitar: string[];
}) {
  return (
    <Tarjeta className="inicio__comidas revela" aria-labelledby="comidas" style={{ '--i': 2 } as CSSProperties}>
      <div className="tarjeta__titulo-fila">
        <h2 id="comidas" className="subtitulo">Comidas de <em>hoy</em></h2>
        {hayMenu && <a className="enlace-acento" href="#/comida">Ver el menú de hoy</a>}
      </div>
      {!dia
        ? (
          <div className="vacio">
            <p className="texto-suave">{fuera
              ? 'Hoy no cae dentro del ciclo de comida. Revisen las fechas o empiecen uno nuevo.'
              : 'Todavía no hay menú. Armen un ciclo de 7, 15 o 30 días: eligen los platos y el mercado sale solo.'}</p>
            <a className="boton boton--principal" href="#/comida">{fuera ? 'Ver el ciclo' : 'Armar el ciclo'}</a>
          </div>
        )
        : (
          <ul className="comidas-hoy">
            {COMIDAS.map(({ id, nombre }) => {
              const receta = dia[id] ? recetaPorId.get(dia[id]!) ?? null : null;
              const marcada = marcadas[id];
              const porciones = receta ? personas.map(p => `${p.nombre} ${n1(Math.round(porcion(receta, metaParaPorcion(p), undefined, evitar).factores.general * 10) / 10)}`) : [];
              const puede = !!receta && !!quienMarca && !quienMarca.soloTarjeta;
              return (
                <li key={id} className={`comida-hoy${marcada ? ' is-hecha' : ''}`}>
                  <span className="comida-hoy__icono" aria-hidden="true"><Icono nombre="comida" tam={22} /></span>
                  <div className="comida-hoy__texto">
                    <p className="comida-hoy__cuando">{nombre}</p>
                    <p className="comida-hoy__plato">{receta?.nombre ?? 'Sin plato para hoy'}</p>
                    {receta && <p className="comida-hoy__detalle">{nombreCocina(receta.cocina)}, {receta.minutos} min · porciones: {porciones.join(', ')}{cocinados.includes(id) ? ' · ya está cocinado' : ''}</p>}
                    {marcada && receta && marcada.receta !== receta.id && <p className="nota">Marcaste {recetaPorId.get(marcada.receta)?.nombre ?? 'otro plato'}.</p>}
                  </div>
                  {puede && (
                    <button type="button" className="boton boton--lo-comi" aria-pressed={!!marcada}
                      onClick={() => marcarComida(quienMarca!.id, hoy, id, marcada ? null : registroDePorcion(receta!, metaParaPorcion(quienMarca!), evitar))}
                      aria-label={marcada ? `${nombre}: ya la comiste. Desmarcar` : `Marcar que comiste el ${nombre.toLowerCase()}`}>
                      {marcada ? <><Icono nombre="check" tam={18} /> Comido</> : 'Lo comí'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
    </Tarjeta>
  );
}

/** «Mi camino»: inicio → hitos cada 5 % → meta con premio. Sin peso objetivo, un estado vacío que lleva a Perfil. */
function MiCamino({ c, perfil }: { c: Camino | null; perfil: Perfil }) {
  const oculto = perfil.ocultarNumeros;
  if (!c) {
    return (
      <Tarjeta className="revela" aria-labelledby="camino" style={{ '--i': 4 } as CSSProperties}>
        <h2 id="camino" className="subtitulo">Mi <em>camino</em></h2>
        <p className="texto-suave">{perfil.pesoObjetivoKg == null
          ? 'Si quieres, ponle un destino: un peso objetivo y un premio para cuando llegues. El camino se marca por hitos, sin fechas exactas.'
          : 'Registra tu peso un par de veces para ver tu avance según la tendencia.'}</p>
        <a className="boton boton--borde" href="#/perfil">{perfil.pesoObjetivoKg == null ? 'Elegir mi meta' : 'Registrar mi peso'}</a>
      </Tarjeta>
    );
  }
  const hitos = c.hitos.length > 4 ? c.hitos.filter(h => h.pct % 10 === 0) : c.hitos;
  const nodos = [0, ...hitos.map(h => h.pct), c.totalPct];
  // Relleno por tramos: los nodos van espaciados igual (como en la maqueta), el avance se interpola en su tramo.
  const tramo = nodos.findIndex((p, i) => i > 0 && c.llevaPct < p);
  const relleno = c.logrado ? 1 : tramo <= 0 ? 1
    : (tramo - 1 + (c.llevaPct - nodos[tramo - 1]) / (nodos[tramo] - nodos[tramo - 1])) / (nodos.length - 1);
  return (
    <Tarjeta className="revela" aria-labelledby="camino" style={{ '--i': 4 } as CSSProperties}>
      <h2 id="camino" className="subtitulo">Mi <em>camino</em></h2>
      <div className="camino" role="img" aria-label={`Llevas ${n1(c.llevaPct)} % de ${n1(c.totalPct)} % según tu tendencia`}>
        <div className="camino__pista"><span style={{ transform: `scaleX(${relleno})` }} /></div>
        <ol className="camino__nodos" aria-hidden="true">
          <li className="is-hecho"><span className="camino__punto" />Inicio</li>
          {hitos.map(h => <li key={h.pct} className={h.alcanzado ? 'is-hecho' : ''}><span className="camino__punto" />{h.pct} %</li>)}
          <li className={`camino__meta${c.logrado ? ' is-hecho' : ''}`}><span className="camino__punto"><Icono nombre="trofeo" tam={15} /></span>Meta</li>
        </ol>
      </div>
      <p className="nota">
        {c.logrado ? '¡Llegaste a tu meta según tu tendencia!' : `Llevas ${n1(c.llevaPct)} % según tu tendencia`}
        {!oculto && !c.logrado && ` (${n1(c.actualKg)} kg, meta ${n1(c.objetivoKg)} kg)`}{c.logrado ? ' ' : '. '}
        {perfil.premio ? <>Premio: <strong>{perfil.premio}</strong></> : <a href="#/perfil">Elige tu premio</a>}
      </p>
    </Tarjeta>
  );
}
