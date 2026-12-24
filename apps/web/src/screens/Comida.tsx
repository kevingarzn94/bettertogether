import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  agregarFaltante, ajustarCiclo, cocinarPlato, completarCiclo, deshacerPlato, elegirPlatoCiclo, empezarCiclo, evitarDelHogar,
  fijarMercadoCiclo, hoyISO, metaParaPorcion, quitarFaltante, terminarCiclo, useEstado, type Perfil,
} from '../data/store';
import { useSesion } from '../data/sesion';
import { faltaMigracion, mercadoDelCiclo, soloLectura } from '../data/ciclo';
import { ir } from '../lib/router';
import { Icono } from '../components/Icono';
import { FotoPlato, iconoDeIngrediente } from '../components/Plato';
import { Tarjeta } from '../components/ui';
import { COCINAS, COMIDAS, INGREDIENTES, ingrediente, type Cocina, type Comida as TComida, type Receta } from '@core/recetas.ts';
import { gramosVisibles, porcion } from '@core/porciones.ts';
import { formatoPeso } from '@core/mercado.ts';
import {
  DIAS_CICLO, claveCocinado, cicloCompleto, despensaVisible, diaListo, diasListos, fechaDelDia, indiceDeHoy, opciones,
  pedidoDePlato, primerDiaPendiente, receta as recetaDe, textoFecha, unidadesAprox,
  MINUTOS_RAPIDO, esVegetariana, type CicloHogar, type DiasCiclo, type Filtros, type MotivoFaltante,
} from '@core/ciclo.ts';

const nombreCocina = (c: Cocina) => COCINAS.find(x => x.id === c)?.nombre ?? c;
const NOMBRE_DIAS: Record<DiasCiclo, { nombre: string; texto: string }> = {
  7: { nombre: '7 días', texto: 'Una semana. Ideal para empezar.' },
  15: { nombre: '15 días', texto: 'Una quincena: un mercado grande y frescos por semana.' },
  30: { nombre: '30 días', texto: 'Un mes completo. Se arma con calma.' },
};

export function Comida() {
  const { perfiles, ciclo } = useEstado();
  const sesion = useSesion();
  const lectura = soloLectura(sesion);

  return (
    <div className="contenido contenido--pagina contenido--comida">
      <header className="pagina-cabeza revela">
        <p className="eyebrow">Comida · ciclo del hogar</p>
        <h1 className="titulo">Comer rico, sin repetir <em>siempre</em> lo mismo</h1>
        <p className="lead">Elijan para cuántos días es el ciclo y escojan, día por día, desayuno, almuerzo y cena. El mercado sale solo, con la porción de cada persona.</p>
      </header>

      {faltaMigracion(sesion) ? (
        <Tarjeta ancha className="revela aviso-tarjeta" style={{ '--i': 1 } as CSSProperties}>
          <p className="eyebrow"><Icono nombre="alerta" tam={16} /> Falta un paso en la base de datos</p>
          <p className="texto-suave">Los ciclos de comida necesitan la migración <code>20261219000006_ciclos_comida.sql</code> en Supabase. Mientras tanto, sin cuenta («Probar sin cuenta») funciona todo en este navegador.</p>
        </Tarjeta>
      ) : !ciclo || ciclo.estado === 'terminado' ? (
        <EmpezarCiclo anterior={ciclo} lectura={lectura} />
      ) : ciclo.estado === 'armando' ? (
        <ArmarCiclo ciclo={ciclo} perfiles={perfiles} lectura={lectura} />
      ) : (
        <CicloEnCurso ciclo={ciclo} perfiles={perfiles} lectura={lectura} />
      )}
      {lectura && <p className="nota tarjeta--ancha">Eres invitado en este hogar: puedes ver el menú y el mercado, pero no cambiarlos.</p>}
    </div>
  );
}

// ───────────── 1. Empezar ─────────────
function EmpezarCiclo({ anterior, lectura }: { anterior: CicloHogar | null; lectura: boolean }) {
  const { menu } = useEstado();
  const [dias, setDias] = useState<DiasCiclo>(anterior?.dias ?? 7);
  const [inicio, setInicio] = useState(hoyISO());
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cocinados = anterior ? Object.keys(anterior.cocinados).length : 0;

  const empezar = async (desdeMenu: boolean) => {
    setOcupado(true); setError(null);
    try { await empezarCiclo(desdeMenu ? 7 : dias, inicio, desdeMenu ? menu : null); }
    catch (e) { setError(`No se pudo empezar el ciclo: ${e instanceof Error ? e.message : String(e)}`); }
    finally { setOcupado(false); }
  };

  return (
    <>
      {anterior && (
        <Tarjeta ancha className="revela" style={{ '--i': 1 } as CSSProperties} aria-labelledby="anterior">
          <p className="eyebrow"><Icono nombre="listo" tam={16} /> Ciclo terminado</p>
          <h2 id="anterior" className="subtitulo">¡Cerraron un ciclo de <em>{anterior.dias} días</em>!</h2>
          <p className="texto-suave">Empezó el {textoFecha(anterior.inicio)} y cocinaron {cocinados} de {anterior.dias * 3} platos. La despensa y lo que anotaron que faltó pasan al ciclo nuevo.</p>
        </Tarjeta>
      )}
      <Tarjeta ancha className="revela" style={{ '--i': 2 } as CSSProperties} aria-labelledby="nuevo">
        <h2 id="nuevo" className="subtitulo">¿Para cuántos <em>días</em> es el ciclo?</h2>
        <div className="tarjetas-opcion tarjetas-opcion--fila" role="radiogroup" aria-labelledby="nuevo">
          {DIAS_CICLO.map(d => (
            <label key={d} className="opcion">
              <input type="radio" name="dias-ciclo" checked={dias === d} onChange={() => setDias(d)} disabled={lectura} />
              <span className="opcion__nombre">{NOMBRE_DIAS[d].nombre}</span>
              <span className="opcion__detalle">{NOMBRE_DIAS[d].texto}</span>
            </label>
          ))}
        </div>
        <label className="campo campo--fecha">
          <span className="campo__etiqueta">Primer día del ciclo</span>
          <input type="date" value={inicio} onChange={e => e.target.value && setInicio(e.target.value)} disabled={lectura} />
        </label>
        <div className="acciones">
          <button type="button" className="boton boton--principal" disabled={lectura || ocupado} onClick={() => empezar(false)}>
            <Icono nombre="calendario" tam={18} /> Empezar a elegir los platos
          </button>
          {menu && !anterior && (
            <button type="button" className="boton boton--borde" disabled={lectura || ocupado} onClick={() => empezar(true)}>
              Usar el menú de la semana que ya tenían
            </button>
          )}
        </div>
        {error && <p className="nota nota--error" role="alert">{error}</p>}
      </Tarjeta>
    </>
  );
}

// ───────────── 2. Armar día por día ─────────────
function ArmarCiclo({ ciclo, perfiles, lectura }: { ciclo: CicloHogar; perfiles: Perfil[]; lectura: boolean }) {
  const { despensa, faltantes } = useEstado();
  const evitar = useMemo(() => evitarDelHogar(perfiles), [perfiles]);
  const [cocinas, setCocinas] = useState<Cocina[]>([]);
  const [dia, setDia] = useState(() => primerDiaPendiente(ciclo) ?? 0);
  const [ajustes, setAjustes] = useState(false);
  const listos = diasListos(ciclo);
  const completo = cicloCompleto(ciclo);
  const [rapidos, setRapidos] = useState(false);
  const [vegetarianos, setVegetarianos] = useState(false);
  const filtros = { evitar, cocinas, rapidos, vegetarianos };
  const conGustos = cocinas.length > 0 || rapidos || vegetarianos;
  const d = Math.min(dia, ciclo.dias - 1);

  const generar = () => {
    fijarMercadoCiclo(mercadoDelCiclo(ciclo, perfiles, despensa, faltantes));
    ir('/mercado');
  };
  const siguiente = () => {
    const pendiente = ciclo.menu.findIndex((x, i) => i > d && !diaListo(x));
    setDia(pendiente >= 0 ? pendiente : primerDiaPendiente(ciclo) ?? Math.min(d + 1, ciclo.dias - 1));
  };

  return (
    <>
      <Tarjeta ancha destacada={completo} className="revela ciclo-avance" style={{ '--i': 1 } as CSSProperties} aria-labelledby="avance-ciclo">
        <div className="ciclo-avance__fila">
          <div>
            <p className="eyebrow">{ciclo.dias} días · desde el {textoFecha(ciclo.inicio)}</p>
            <h2 id="avance-ciclo" className="subtitulo" aria-live="polite">{completo ? <>¡Ciclo <em>listo</em>!</> : <>{listos} de {ciclo.dias} días <em>listos</em></>}</h2>
          </div>
          {!lectura && (
            <button type="button" className="boton boton--fantasma" aria-expanded={ajustes} onClick={() => setAjustes(!ajustes)}>
              <Icono nombre="editar" tam={16} /> Ajustar
            </button>
          )}
        </div>
        <div className="progreso" role="progressbar" aria-valuemin={0} aria-valuemax={ciclo.dias} aria-valuenow={listos} aria-label="Días listos">
          <span style={{ transform: `scaleX(${listos / ciclo.dias})` }} />
        </div>
        {ajustes && !lectura && (
          <div className="ciclo-ajustes">
            <div className="chips" role="group" aria-label="Días del ciclo">
              {DIAS_CICLO.map(x => (
                <button key={x} type="button" className="chip chip--boton" aria-pressed={ciclo.dias === x} onClick={() => ajustarCiclo({ dias: x })}>{x} días</button>
              ))}
            </div>
            <label className="campo campo--fecha">
              <span className="campo__etiqueta">Primer día</span>
              <input type="date" value={ciclo.inicio} onChange={e => e.target.value && ajustarCiclo({ inicio: e.target.value })} />
            </label>
            {ciclo.dias === 7 ? null : <p className="nota">Si bajan los días, se conservan los platos de los días que quedan.</p>}
          </div>
        )}
        <div className="acciones">
          {completo ? (
            <button type="button" className="boton boton--principal boton--grande" onClick={generar} disabled={lectura}>
              <Icono nombre="canasta" tam={20} /> Generar la lista de mercado
            </button>
          ) : (
            <button type="button" className="boton boton--borde" onClick={() => completarCiclo(filtros)} disabled={lectura}>
              <Icono nombre="varita" tam={18} /> Completar lo que falta
            </button>
          )}
        </div>
        {!completo && <p className="nota">«Completar» elige por ustedes en los días vacíos, sin repetir plato en días seguidos. Lo ya elegido no cambia.</p>}
      </Tarjeta>

      <Tarjeta ancha className="revela" style={{ '--i': 2 } as CSSProperties} aria-labelledby="cocinas-filtro">
        <h2 id="cocinas-filtro" className="subtitulo subtitulo--seccion">¿Qué les <em>provoca</em>?</h2>
        <div className="chips chips--gustos" role="group" aria-label="Tipo de plato">
          <button type="button" className="chip chip--boton chip--chico" aria-pressed={rapidos} onClick={() => setRapidos(!rapidos)}>Rápidos: {MINUTOS_RAPIDO} min o menos</button>
          <button type="button" className="chip chip--boton chip--chico" aria-pressed={vegetarianos} onClick={() => setVegetarianos(!vegetarianos)}>Vegetarianos</button>
        </div>
        <div className="chips" role="group" aria-label="Cocinas de las opciones">
          {COCINAS.map(c => (
            <button key={c.id} type="button" className="chip chip--boton chip--chico" aria-pressed={cocinas.includes(c.id)}
              onClick={() => setCocinas(l => (l.includes(c.id) ? l.filter(x => x !== c.id) : [...l, c.id]))}>{c.nombre}</button>
          ))}
        </div>
        <p className="nota">{conGustos ? 'Lo que les provoca sale primero; si hay pocos platos así, se completa con otros para no repetir tanto.' : 'Sin preferencias: opciones de todas las cocinas.'}
          {evitar.length > 0 && <> Se evitan recetas con {evitar.map(id => ingrediente(id).nombre.toLowerCase()).join(', ')}.</>}</p>
      </Tarjeta>

      <section className="tarjeta--ancha revela ciclo-dia" style={{ '--i': 3 } as CSSProperties} aria-labelledby="dia-elegido">
        <TiraDias ciclo={ciclo} dia={d} alElegir={setDia} />
        <h2 id="dia-elegido" className="subtitulo ciclo-dia__titulo">Día {d + 1} · <em>{textoFecha(fechaDelDia(ciclo.inicio, d))}</em></h2>
        <div className="elecciones">
          {COMIDAS.map(({ id, nombre }) => (
            <ElegirComida key={`${d}-${id}`} ciclo={ciclo} d={d} comida={id} nombre={nombre} filtros={filtros} lectura={lectura} />
          ))}
        </div>
        {diaListo(ciclo.menu[d]) && !completo && (
          <div className="acciones"><button type="button" className="boton boton--principal" onClick={siguiente}>Siguiente día <Icono nombre="flecha" tam={18} /></button></div>
        )}
      </section>
    </>
  );
}

/** Tira de días: desplazable en el celular, con el estado de cada día. */
function TiraDias({ ciclo, dia, alElegir, marca }: { ciclo: CicloHogar; dia: number; alElegir: (d: number) => void; marca?: (d: number) => string | null }) {
  const lista = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = lista.current?.querySelector<HTMLElement>(`[data-dia="${dia}"]`);
    b?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [dia]);
  const hoy = indiceDeHoy(ciclo, hoyISO());
  return (
    <div className="tira-dias" ref={lista} role="tablist" aria-label="Días del ciclo">
      {ciclo.menu.map((m, i) => {
        const fecha = fechaDelDia(ciclo.inicio, i);
        const n = COMIDAS.filter(c => m[c.id]).length;
        const extra = marca?.(i);
        return (
          <button key={i} type="button" role="tab" data-dia={i} aria-selected={i === dia} className={`tira-dias__dia${diaListo(m) ? ' is-listo' : ''}`}
            onClick={() => alElegir(i)} aria-label={`Día ${i + 1}, ${textoFecha(fecha)}: ${extra ?? (diaListo(m) ? 'listo' : `${n} de 3`)}`}>
            <span className="tira-dias__n">Día {i + 1}</span>
            <span className="tira-dias__fecha">{textoFecha(fecha).replace(/^(\S+) /, (_, d: string) => `${d.slice(0, 3)} `)}</span>
            <span className="tira-dias__estado" aria-hidden="true">
              {extra ?? (diaListo(m) ? <Icono nombre="check" tam={14} /> : `${n}/3`)}
            </span>
            {hoy === i && <small className="tira-dias__hoy">hoy</small>}
          </button>
        );
      })}
    </div>
  );
}

/** Una comida del día: el plato elegido o las opciones para elegir. */
function ElegirComida({ ciclo, d, comida, nombre, filtros, lectura }: {
  ciclo: CicloHogar; d: number; comida: TComida; nombre: string; filtros: Filtros; lectura: boolean;
}) {
  const elegida = recetaDe(ciclo.menu[d]?.[comida]);
  const [abierta, setAbierta] = useState(!elegida);
  const caja = useRef<HTMLElement>(null);
  const enfocar = useRef(false);
  // Al elegir, la lista desaparece: el foco pasa al plato elegido para no perderse (lector de pantalla y teclado).
  useEffect(() => { if (!abierta && enfocar.current) { enfocar.current = false; caja.current?.querySelector<HTMLElement>('.eleccion__elegida button')?.focus({ preventScroll: true }); } }, [abierta]);
  const [todas, setTodas] = useState(false);
  const lista = useMemo(() => opciones(ciclo, d, comida, filtros), [ciclo, d, comida, filtros]);
  const visibles = todas ? lista : lista.slice(0, 4);
  // Si se eligió desde afuera («Completar lo que falta»), se cierra la lista.
  useEffect(() => { if (elegida) setAbierta(false); }, [elegida?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="eleccion" aria-label={nombre} ref={caja}>
      <p className="eyebrow">{nombre}</p>
      {elegida && !abierta ? (
        <div className="eleccion__elegida">
          <FotoPlato receta={elegida} tam="mini" />
          <div className="eleccion__texto">
            <strong>{elegida.nombre}</strong>
            <small>{nombreCocina(elegida.cocina)} · {elegida.minutos} min</small>
          </div>
          {!lectura && <button type="button" className="boton boton--fantasma" onClick={() => setAbierta(true)}>Cambiar</button>}
        </div>
      ) : (
        <>
          <ul className="opciones-plato">
            {visibles.map(r => (
              <li key={r.id}>
                <button type="button" className="opcion-plato" aria-pressed={elegida?.id === r.id} disabled={lectura}
                  onClick={() => { enfocar.current = true; elegirPlatoCiclo(d, comida, r.id); setAbierta(false); setTodas(false); }}>
                  <FotoPlato receta={r} tam="mini" />
                  <span className="opcion-plato__texto"><strong>{r.nombre}</strong><small>{nombreCocina(r.cocina)} · {r.minutos} min{esVegetariana(r) && ' · vegetariano'}</small></span>
                </button>
              </li>
            ))}
          </ul>
          <div className="eleccion__mas">
            {lista.length > 4 && <button type="button" className="enlace" onClick={() => setTodas(!todas)}>{todas ? 'Ver menos' : `Ver más opciones (${lista.length - 4})`}</button>}
            {elegida && <button type="button" className="enlace" onClick={() => setAbierta(false)}>Dejar {elegida.nombre.toLowerCase()}</button>}
          </div>
        </>
      )}
    </section>
  );
}

// ───────────── 3. En curso: hoy, todo el ciclo y despensa ─────────────
type Vista = 'hoy' | 'ciclo' | 'despensa';

function CicloEnCurso({ ciclo, perfiles, lectura }: { ciclo: CicloHogar; perfiles: Perfil[]; lectura: boolean }) {
  const hoy = hoyISO();
  const dHoy = indiceDeHoy(ciclo, hoy);
  const [vista, setVista] = useState<Vista>('hoy');
  const [dia, setDia] = useState(dHoy ?? 0);
  const [cerrar, setCerrar] = useState(false);
  const cocinados = Object.keys(ciclo.cocinados).length;
  const comprados = Object.keys(ciclo.comprados).length;
  const total = ciclo.mercado ? ciclo.mercado.secciones.reduce((n, s) => n + s.items.length, 0) : 0;
  const fin = fechaDelDia(ciclo.inicio, ciclo.dias - 1);

  return (
    <>
      <Tarjeta ancha className="revela ciclo-avance" style={{ '--i': 1 } as CSSProperties} aria-labelledby="ciclo-curso">
        <p className="eyebrow">Ciclo de {ciclo.dias} días · {dHoy !== null ? `hoy es el día ${dHoy + 1}` : hoy < ciclo.inicio ? `empieza el ${textoFecha(ciclo.inicio)}` : `terminó el ${textoFecha(fin)}`}</p>
        <h2 id="ciclo-curso" className="subtitulo">{cocinados} de {ciclo.dias * 3} platos <em>cocinados</em></h2>
        <div className="progreso" role="progressbar" aria-valuemin={0} aria-valuemax={ciclo.dias * 3} aria-valuenow={cocinados} aria-label="Platos cocinados">
          <span style={{ transform: `scaleX(${cocinados / (ciclo.dias * 3)})` }} />
        </div>
        <p className="nota">Mercado: {comprados} de {total} productos comprados. <a className="enlace-acento" href="#/mercado">Ir al mercado</a></p>
      </Tarjeta>

      <div className="segmentos tarjeta--ancha" role="tablist" aria-label="Vista del ciclo">
        {([['hoy', 'Hoy', 'cocinar'], ['ciclo', 'Todo el ciclo', 'calendario'], ['despensa', 'Despensa', 'despensa']] as const).map(([id, texto, icono]) => (
          <button key={id} type="button" role="tab" aria-selected={vista === id} className="segmentos__boton" onClick={() => setVista(id)}>
            <Icono nombre={icono} tam={18} /> {texto}
          </button>
        ))}
      </div>

      {vista === 'hoy' && (
        dHoy === null ? (
          <Tarjeta ancha className="vacio">
            <p className="texto-suave">{hoy < ciclo.inicio ? `El ciclo empieza el ${textoFecha(ciclo.inicio)}.` : `El ciclo terminó el ${textoFecha(fin)}.`} Pueden ver cualquier día en «Todo el ciclo».</p>
            {hoy > fin && !lectura && <button type="button" className="boton boton--principal" onClick={() => setCerrar(true)}>Cerrar el ciclo y armar el siguiente</button>}
          </Tarjeta>
        ) : <DiaParaCocinar ciclo={ciclo} d={dHoy} perfiles={perfiles} lectura={lectura} />
      )}

      {vista === 'ciclo' && (
        <section className="tarjeta--ancha ciclo-dia" aria-labelledby="dia-ciclo">
          <TiraDias ciclo={ciclo} dia={dia} alElegir={setDia}
            marca={i => { const n = COMIDAS.filter(c => ciclo.cocinados[claveCocinado(i + 1, c.id)]).length; return n ? `${n} cocinado${n === 1 ? '' : 's'}` : null; }} />
          <h2 id="dia-ciclo" className="subtitulo ciclo-dia__titulo">Día {dia + 1} · <em>{textoFecha(fechaDelDia(ciclo.inicio, dia))}</em></h2>
          <DiaParaCocinar ciclo={ciclo} d={dia} perfiles={perfiles} lectura={lectura} cambiar />
        </section>
      )}

      {vista === 'despensa' && <Despensa lectura={lectura} />}

      {!lectura && (
        <Tarjeta ancha className="revela" aria-labelledby="terminar">
          <h2 id="terminar" className="subtitulo subtitulo--seccion">¿Terminaron este <em>ciclo</em>?</h2>
          {!cerrar ? (
            <>
              <p className="texto-suave">Al cerrarlo arman el siguiente: días, platos y mercado. La despensa y lo que anotaron que faltó pasan al nuevo.</p>
              <button type="button" className="boton boton--borde" onClick={() => setCerrar(true)}><Icono nombre="bandera" tam={18} /> Terminar el ciclo</button>
            </>
          ) : (
            <>
              <p className="texto-suave" role="alert">¿Seguro? Después no se pueden marcar más platos de este ciclo.</p>
              <div className="acciones">
                <button type="button" className="boton boton--principal" onClick={() => { terminarCiclo(); setCerrar(false); }}>Sí, terminar el ciclo</button>
                <button type="button" className="boton boton--fantasma" onClick={() => setCerrar(false)}>Seguir con este</button>
              </div>
            </>
          )}
        </Tarjeta>
      )}
    </>
  );
}

function DiaParaCocinar({ ciclo, d, perfiles, lectura, cambiar }: { ciclo: CicloHogar; d: number; perfiles: Perfil[]; lectura: boolean; cambiar?: boolean }) {
  const evitar = useMemo(() => evitarDelHogar(perfiles), [perfiles]);
  const [abierta, setAbierta] = useState<TComida | null>(null);
  const [cambiando, setCambiando] = useState<TComida | null>(null);
  const fecha = fechaDelDia(ciclo.inicio, d);
  return (
    <div className="platos tarjeta--ancha" key={d}>
      {COMIDAS.map(({ id, nombre }, i) => {
        const r = recetaDe(ciclo.menu[d]?.[id]);
        const hecho = ciclo.cocinados[claveCocinado(d + 1, id)];
        if (cambiando === id) {
          return (
            <article key={id} className="plato-tarjeta is-abierta">
              <ElegirComida ciclo={ciclo} d={d} comida={id} nombre={nombre} filtros={{ evitar, cocinas: [] }} lectura={lectura} />
              <button type="button" className="enlace" onClick={() => setCambiando(null)}>Listo</button>
            </article>
          );
        }
        return (
          <article key={`${id}-${r?.id}`} className={`plato-tarjeta plato-tarjeta--foto revela${abierta === id ? ' is-abierta' : ''}${hecho ? ' is-cocinado' : ''}`} style={{ '--i': i } as CSSProperties}>
            {r && <FotoPlato receta={r} tam="grande" />}
            <div className="plato-tarjeta__cuerpo">
              <p className="eyebrow">{nombre}{hecho && <span className="etiqueta etiqueta--exito"><Icono nombre="check" tam={12} /> Cocinado</span>}</p>
              {!r ? <p className="texto-suave">Sin plato para este día.</p> : (
                <>
                  <h3 className="plato-tarjeta__nombre">{r.nombre}</h3>
                  <p className="plato-tarjeta__meta"><span className="etiqueta">{nombreCocina(r.cocina)}</span> {r.minutos} min</p>
                  {hecho && <Descontado descontado={hecho.descontado} />}
                  <div className="acciones">
                    {!lectura && (hecho
                      ? <button type="button" id={`plato-${d}-${id}`} className="boton boton--fantasma" onClick={() => { deshacerPlato(d, id); reenfocar(`plato-${d}-${id}`); }}><Icono nombre="deshacer" tam={16} /> Deshacer</button>
                      : <button type="button" id={`plato-${d}-${id}`} className="boton boton--principal" onClick={() => {
                          cocinarPlato(d, id, { receta: r.id, personas: perfiles.length, fecha, pedido: pedidoDePlato(r, perfiles.map(metaParaPorcion), evitar) });
                          reenfocar(`plato-${d}-${id}`);
                        }}><Icono nombre="cocinar" tam={18} /> Marcar como cocinado</button>)}
                    <button type="button" className="boton boton--borde" aria-expanded={abierta === id} onClick={() => setAbierta(abierta === id ? null : id)}>
                      {abierta === id ? 'Cerrar receta' : 'Ver receta'}
                    </button>
                    {cambiar && !hecho && !lectura && <button type="button" className="boton boton--fantasma" onClick={() => setCambiando(id)}>Cambiar plato</button>}
                  </div>
                  {abierta === id && <DetalleReceta id={`receta-${id}`} receta={r} perfiles={perfiles} evitar={evitar} />}
                </>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

/** El botón pulsado se reemplaza por otro con el mismo id: el foco pasa al nuevo. */
const reenfocar = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }));

function Descontado({ descontado }: { descontado: Record<string, number> }) {
  const lista = Object.entries(descontado);
  if (!lista.length) return <p className="nota">No había nada de este plato en la despensa. Al marcar las compras en el Mercado, entran a la despensa.</p>;
  return (
    <p className="nota">Salió de la despensa: {lista.map(([id, g]) => `${formatoPeso(g)} de ${INGREDIENTES[id]?.nombre.toLowerCase() ?? id}`).join(', ')}.</p>
  );
}

// ───────────── Despensa y faltantes ─────────────
function Despensa({ lectura }: { lectura: boolean }) {
  const { despensa, faltantes } = useEstado();
  const items = despensaVisible(despensa);
  const pendientes = faltantes.filter(f => !f.tenidoEnCuenta);
  return (
    <>
      <Tarjeta className="revela" aria-labelledby="despensa">
        <h2 id="despensa" className="subtitulo">Lo que <em>queda</em></h2>
        {!items.length ? <p className="texto-suave">La despensa está vacía. Al marcar productos como comprados en el Mercado, aparecen aquí; al cocinar, se descuentan.</p> : (
          <ul className="despensa">
            {items.map(i => (
              <li key={i.id}>
                <span className="despensa__icono" aria-hidden="true"><Icono nombre={iconoDeIngrediente(i.id, i.categoria)} tam={20} /></span>
                <span className="despensa__nombre">{i.nombre}</span>
                <span className="despensa__cantidad"><strong>{formatoPeso(i.gramos)}</strong>{unidadesAprox(i.gramos, INGREDIENTES[i.id]?.unidad ?? null) && <small>{unidadesAprox(i.gramos, INGREDIENTES[i.id].unidad)}</small>}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="nota">Es un cálculo: sale de lo comprado menos lo cocinado. Si algo se acabó antes, {lectura ? 'avísale a alguien del hogar para que lo anote' : 'anótenlo'} y el siguiente mercado lo tiene en cuenta.</p>
      </Tarjeta>
      <Tarjeta className="revela" aria-labelledby="faltantes">
        <h2 id="faltantes" className="subtitulo">¿Se acabó o <em>faltó</em> algo?</h2>
        {!lectura && <FormFaltante />}
        {pendientes.length > 0 && (
          <>
            <h3 className="receta__titulo">Para el próximo mercado</h3>
            <ul className="faltantes">
              {pendientes.map(f => (
                <li key={f.id}>
                  <span><strong>{INGREDIENTES[f.ingrediente]?.nombre ?? f.ingrediente}</strong> · {f.motivo === 'se_acabo' ? 'se acabó' : 'faltó'}{f.gramos ? ` (≈ ${formatoPeso(f.gramos)} más)` : ''}
                    {f.nota && <small>{f.nota}</small>}</span>
                  {!lectura && <button type="button" className="boton boton--fantasma" onClick={() => quitarFaltante(f.id)} aria-label={`Quitar la nota de ${INGREDIENTES[f.ingrediente]?.nombre ?? f.ingrediente}`}><Icono nombre="cerrar" tam={16} /></button>}
                </li>
              ))}
            </ul>
          </>
        )}
      </Tarjeta>
    </>
  );
}

/** Ingredientes del catálogo agrupados por categoría, en orden alfabético. */
const GRUPOS = (() => {
  const g = new Map<string, { id: string; nombre: string }[]>();
  for (const i of Object.values(INGREDIENTES)) g.set(i.categoria, [...(g.get(i.categoria) ?? []), { id: i.id, nombre: i.nombre }]);
  return [...g].map(([c, l]) => ({ categoria: c, items: l.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) }));
})();
const NOMBRE_GRUPO: Record<string, string> = {
  proteinas: 'Carnes y pescado', huevos: 'Huevos', lacteos: 'Lácteos', verduras: 'Verduras y hierbas', frutas: 'Frutas',
  granos: 'Granos', panaderia: 'Pan y arepas', enlatados: 'Enlatados', despensa: 'Despensa',
};

export function FormFaltante() {
  const [ing, setIng] = useState('');
  const [motivo, setMotivo] = useState<MotivoFaltante>('se_acabo');
  const [gramos, setGramos] = useState('');
  const [nota, setNota] = useState('');
  const [estado, setEstado] = useState<'quieto' | 'guardando' | 'listo' | 'error'>('quieto');
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!ing) return;
    const g = Number(gramos.replace(',', '.'));
    setEstado('guardando');
    try {
      await agregarFaltante(ing, motivo, gramos && g >= 1 && g <= 100000 ? Math.round(g) : null, nota);
      setIng(''); setGramos(''); setNota(''); setEstado('listo');
    } catch { setEstado('error'); }
  };
  return (
    <form className="faltante-form" onSubmit={enviar}>
      <label className="campo">
        <span className="campo__etiqueta">Ingrediente</span>
        <select value={ing} onChange={e => { setIng(e.target.value); setEstado('quieto'); }} required>
          <option value="">Elige uno…</option>
          {GRUPOS.map(g => (
            <optgroup key={g.categoria} label={NOMBRE_GRUPO[g.categoria] ?? g.categoria}>
              {g.items.map(i => <option key={i.id} value={i.id}>{i.nombre}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <fieldset className="campo">
        <legend>¿Qué pasó?</legend>
        <div className="chips">
          <label className="chip"><input type="radio" name="motivo" checked={motivo === 'se_acabo'} onChange={() => setMotivo('se_acabo')} /><span>Se acabó antes</span></label>
          <label className="chip"><input type="radio" name="motivo" checked={motivo === 'falto'} onChange={() => setMotivo('falto')} /><span>Faltó comprar</span></label>
        </div>
      </fieldset>
      <div className="faltante-form__fila">
        <label className="campo">
          <span className="campo__etiqueta">¿Cuánto más? <small>(gramos, opcional)</small></span>
          <input type="number" inputMode="numeric" min={1} max={100000} value={gramos} onChange={e => setGramos(e.target.value)} placeholder="Ej.: 500" />
        </label>
        <label className="campo">
          <span className="campo__etiqueta">Nota <small>(opcional)</small></span>
          <input type="text" maxLength={200} value={nota} onChange={e => setNota(e.target.value)} placeholder="Ej.: con visita se acaba más rápido" />
        </label>
      </div>
      <div className="acciones">
        <button type="submit" className="boton boton--principal" disabled={!ing || estado === 'guardando'}><Icono nombre="mas" tam={18} /> Anotar</button>
        <span className="texto-suave" role="status">{estado === 'listo' ? 'Anotado: el próximo mercado lo suma.' : estado === 'error' ? 'No se pudo guardar. Intenta de nuevo.' : ''}</span>
      </div>
      {motivo === 'se_acabo' && <p className="nota">«Se acabó» deja ese ingrediente en 0 en la despensa.</p>}
    </form>
  );
}

// ───────────── Receta con la porción de cada persona ─────────────
function DetalleReceta({ id, receta, perfiles, evitar }: { id: string; receta: Receta; perfiles: Perfil[]; evitar: string[] }) {
  return (
    <div id={id} className="receta">
      <div className="porciones">
        {perfiles.map(p => {
          const metas = metaParaPorcion(p);
          const por = porcion(receta, metas, undefined, evitar);
          return (
            <section key={p.id} className="porcion" style={{ '--c': p.color } as CSSProperties} aria-label={`Porción de ${p.nombre}`}>
              <h4 className="porcion__quien"><span className="porcion__punto" aria-hidden="true" />{p.nombre}</h4>
              <ul className="porcion__lista">
                {por.ingredientes.map(i => {
                  const ing = ingrediente(i.id);
                  return (
                    <li key={i.id} className={i.sugerido ? 'is-sugerido' : undefined}>
                      <span className="porcion__nombre">{i.sugerido && <small className="porcion__extra">Acompañamiento sugerido · </small>}{ing.nombre}{ing.porVerificar && <em className="por-verificar">valor por verificar</em>}</span>
                      <span className="porcion__cantidad"><strong>{i.medida}</strong>
                        <small>{gramosVisibles(i.gramos)} g{i.gramosCocidos ? ` · ≈ ${gramosVisibles(i.gramosCocidos)} g cocido` : ''}</small></span>
                    </li>
                  );
                })}
              </ul>
              {!p.ocultarNumeros && metas && (
                <p className="porcion__totales">
                  ≈ {Math.round(por.totales.kcal)} kcal · {Math.round(por.totales.proteina)} g de proteína
                  {por.totales.incompleto && <> · <em className="por-verificar">incluye valores por verificar</em></>}
                </p>
              )}
              {!metas && <p className="nota">{p.soloTarjeta ? 'Porción base: aún no ha guardado su factor de porción.' : 'Porción base: completa el perfil para ajustarla.'}</p>}
            </section>
          );
        })}
      </div>
      <h4 className="receta__titulo">Preparación</h4>
      <ol className="receta__pasos">{receta.pasos.map(p => <li key={p}>{p}</li>)}</ol>
      {receta.etiquetas.length > 0 && <p className="chips chips--mini">{receta.etiquetas.map(e => <span key={e} className="etiqueta">{e}</span>)}</p>}
      <p className="nota">Valores nutricionales: USDA FoodData Central. Lo que no tiene dato fiel se marca «valor por verificar».</p>
    </div>
  );
}
