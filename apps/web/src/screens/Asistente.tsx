import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ACTIVIDAD, OBJETIVO, imc, type Actividad, type Objetivo, type SexoEcuacion } from '@core/energia.ts';
import { edadDesde, fechaDePartes, limpiarParte, parteCompleta, partesDeFecha, type Parte } from '@core/fecha.ts';
import { camino, rangoFechas } from '@core/camino.ts';
import { metasMacro } from '@core/restante.ts';
import { REPARTO_BASE } from '@core/porciones.ts';
import { hoyISO, metasDe, type Perfil } from '../data/store';
import { Icono } from '../components/Icono';
import { Numero } from '../components/Numero';
import { Regla } from '../components/Regla';
import { Interruptor } from '../components/ui';

export type Borrador = Omit<Perfil, 'id' | 'creado' | 'actualizado' | 'color'>;

export const borradorVacio = (): Borrador => ({
  nombre: '', apellido: '', nacimiento: '', sexo: 'unspecified', estaturaCm: 165, pesoKg: 70,
  pesoFecha: hoyISO(), pesoObjetivoKg: null, actividad: 'light', objetivo: 'bienestar',
  condicionEspecial: false, ocultarNumeros: false, premio: null,
});

// La lógica vive en data/store.ts (también la usa el adaptador de la nube); se reexporta por compatibilidad.
export { metasDe };

const PASOS = ['Tú', 'Tu fecha', 'Tu cuerpo', 'Tu día', 'Tu meta', 'Tu plan'];
const SEXOS: { valor: SexoEcuacion; nombre: string }[] = [
  { valor: 'female', nombre: 'Mujer' }, { valor: 'male', nombre: 'Hombre' }, { valor: 'unspecified', nombre: 'Prefiero no decir' },
];
/** Un ejemplo concreto por nivel, para elegir por parecido y no por la palabra. */
const EJEMPLO: Record<Actividad, string> = {
  sedentary: 'Oficina o estudio, casi todo sentado; caminas poco fuera de casa.',
  light: 'Caminas a diario un rato o entrenas 1 a 3 veces por semana.',
  moderate: 'Entrenas 3 a 5 veces por semana, o tu trabajo te tiene de pie.',
  high: 'Entrenas casi todos los días con intensidad.',
  very_high: 'Trabajo físico (obra, reparto a pie) y además entrenas.',
};
const kc = (n: number) => Math.round(n).toLocaleString('es-CO');
const kg = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 1 });
const mesAnio = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });

interface Props { inicial?: Borrador; titulo?: string; alGuardar: (b: Borrador) => void; alCancelar?: () => void }

export function Asistente({ inicial, titulo, alGuardar, alCancelar }: Props) {
  const [b, setB] = useState<Borrador>(inicial ?? borradorVacio());
  const [paso, setPaso] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [intento, setIntento] = useState(false);
  const [conObjetivo, setConObjetivo] = useState(inicial?.pesoObjetivoKg != null);
  const fijar = <K extends keyof Borrador>(k: K, v: Borrador[K]) => setB(prev => ({ ...prev, [k]: v }));
  const metas = useMemo(() => metasDe({ ...b, pesoObjetivoKg: conObjetivo ? b.pesoObjetivoKg : null }), [b, conObjetivo]);
  const edad = edadDesde(b.nacimiento);

  const errores: string[] = [];
  if (paso === 0 && !b.nombre.trim()) errores.push('Escribe tu nombre para continuar.');
  if (paso === 1) {
    if (!b.nacimiento || !Number.isFinite(edad)) errores.push('Escribe tu fecha de nacimiento completa (día, mes y año).');
    else if (edad < 10 || edad > 110) errores.push('Revisa la fecha de nacimiento.');
  }
  if (paso === 2) {
    if (!(b.estaturaCm >= 100 && b.estaturaCm <= 230)) errores.push('La estatura debe estar entre 100 y 230 cm.');
    if (!(b.pesoKg >= 25 && b.pesoKg <= 350)) errores.push('El peso debe estar entre 25 y 350 kg.');
  }
  const puedeSeguir = errores.length === 0;

  // Al cambiar de paso: volver arriba y llevar el foco al título (lectores de pantalla y teclado empiezan ahí).
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    window.scrollTo({ top: 0 });
    document.getElementById('asistente-titulo')?.focus({ preventScroll: true });
  }, [paso]);

  const mover = (d: 1 | -1) => { setDir(d); setIntento(false); setPaso(p => Math.max(0, Math.min(PASOS.length - 1, p + d))); };
  const guardar = () => alGuardar({ ...b, nombre: b.nombre.trim(), apellido: b.apellido.trim(), premio: b.premio?.trim() || null, pesoObjetivoKg: conObjetivo ? b.pesoObjetivoKg : null });

  return (
    <section className="asistente asistente--dividido" aria-labelledby="asistente-titulo">
      <header className="asistente__cabeza">
        {alCancelar && <button type="button" className="boton boton--fantasma" onClick={alCancelar}>Cancelar</button>}
        <p className="eyebrow">{titulo ?? 'Crear perfil'} <span className="nowrap">· paso {paso + 1} de {PASOS.length}</span></p>
        <ol className="asistente__progreso" aria-hidden="true">
          {PASOS.map((p, i) => <li key={p} className={i <= paso ? 'is-hecho' : ''} />)}
        </ol>
      </header>

      <Ficha b={b} edad={edad} conObjetivo={conObjetivo} paso={paso} kcal={metas && !b.ocultarNumeros && paso === PASOS.length - 1 ? metas.kcal : null} />

      <form
        className="asistente__cuerpo"
        onSubmit={e => { e.preventDefault(); if (!puedeSeguir) { setIntento(true); return; } if (paso < PASOS.length - 1) mover(1); else guardar(); }}
      >
        <div key={paso} className={`asistente__paso entra-${dir === 1 ? 'derecha' : 'izquierda'}`}>
          {paso === 0 && (
            <Paso titulo={<>Hola, empecemos por <em>ti</em></>} texto="Cada persona tiene su propio perfil. Lo que pongas aquí es privado.">
              <Campo etiqueta="Nombre">
                <input autoFocus value={b.nombre} onChange={e => fijar('nombre', e.target.value)} autoComplete="given-name" maxLength={40} />
              </Campo>
              <Campo etiqueta="Apellido" opcional>
                <input value={b.apellido} onChange={e => fijar('apellido', e.target.value)} autoComplete="family-name" maxLength={40} />
              </Campo>
            </Paso>
          )}

          {paso === 1 && (
            <Paso titulo={<>¿Cuándo <em>naciste</em>?</>} texto="La edad cambia la energía que usa tu cuerpo en reposo.">
              <FechaNacimiento valor={b.nacimiento} alCambiar={v => fijar('nacimiento', v)} />
              <p className="asistente__edad" aria-live="polite">{b.nacimiento && Number.isFinite(edad) && edad >= 10 && edad <= 110 ? <>Tienes <strong>{edad} años</strong>.</> : '\u00a0'}</p>
            </Paso>
          )}

          {paso === 2 && (
            <Paso titulo={<>Tu cuerpo, tus <em>números</em></>} texto="Solo para estimar tu energía diaria. Puedes ocultarlos después.">
              <fieldset className="campo">
                <legend>Dato para la ecuación</legend>
                <div className="chips" role="radiogroup">
                  {SEXOS.map(s => (
                    <label key={s.valor} className="chip">
                      <input type="radio" name="sexo" checked={b.sexo === s.valor} onChange={() => fijar('sexo', s.valor)} />
                      <span>{s.nombre}</span>
                    </label>
                  ))}
                </div>
                <small className="ayuda">La fórmula usa un valor fisiológico distinto para hombre y mujer. Si prefieres no decirlo, usamos un promedio.</small>
              </fieldset>
              <div className="cuerpo">
                <Silueta sexo={b.sexo} estaturaCm={b.estaturaCm} />
                <div className="cuerpo__estatura">
                  <span className="campo__etiqueta">Estatura</span>
                  <Regla vertical valor={b.estaturaCm} min={100} max={230} paso={1} cadaEtiqueta={10} unidad="cm" etiqueta="Estatura"
                    alCambiar={v => fijar('estaturaCm', v)} />
                </div>
              </div>
              <div className="regla-campo">
                <span className="campo__etiqueta">Peso actual</span>
                <Regla valor={b.pesoKg} min={25} max={350} paso={0.1} decimales={1} cadaEtiqueta={1} unidad="kg" etiqueta="Peso actual"
                  alCambiar={v => { fijar('pesoKg', v); fijar('pesoFecha', hoyISO()); }} />
              </div>
              {b.estaturaCm >= 100 && b.pesoKg >= 25 && (
                <p className="nota">IMC {imc(b.pesoKg, b.estaturaCm).toLocaleString('es-CO', { maximumFractionDigits: 1 })}: solo un dato de contexto, no un diagnóstico. No distingue músculo de grasa ni dice cómo te sientes.</p>
              )}
            </Paso>
          )}

          {paso === 3 && (
            <Paso titulo={<>¿Cómo es tu <em>día a día</em>?</>} texto="Elige lo que se parezca más a una semana normal, no a la ideal.">
              <div className="tarjetas-opcion" role="radiogroup">
                {(Object.keys(ACTIVIDAD) as Actividad[]).map(a => (
                  <label key={a} className="opcion">
                    <input type="radio" name="actividad" checked={b.actividad === a} onChange={() => fijar('actividad', a)} />
                    <span className="opcion__nombre">{ACTIVIDAD[a].nombre}</span>
                    <span className="opcion__detalle">{EJEMPLO[a]}</span>
                  </label>
                ))}
              </div>
            </Paso>
          )}

          {paso === 4 && (
            <Paso titulo={<>¿Qué quieres <em>lograr</em>?</>} texto="Puedes cambiarlo cuando quieras. No hay respuestas incorrectas.">
              <div className="tarjetas-opcion tarjetas-opcion--rejilla" role="radiogroup">
                {(Object.keys(OBJETIVO) as Objetivo[]).map(o => (
                  <label key={o} className="opcion">
                    <input type="radio" name="objetivo" checked={b.objetivo === o} onChange={() => fijar('objetivo', o)} />
                    <span className="opcion__nombre">{OBJETIVO[o].nombre}</span>
                    <span className="opcion__detalle">{OBJETIVO[o].detalle}</span>
                  </label>
                ))}
              </div>
              <Interruptor activo={conObjetivo} alCambiar={v => { setConObjetivo(v); if (v && b.pesoObjetivoKg == null) fijar('pesoObjetivoKg', b.pesoKg); }}>
                Quiero ponerle un destino: un peso objetivo <small>(opcional)</small>
              </Interruptor>
              {conObjetivo && (
                <>
                  <div className="regla-campo">
                    <span className="campo__etiqueta">Peso objetivo</span>
                    <Regla valor={b.pesoObjetivoKg ?? b.pesoKg} min={25} max={350} paso={0.1} decimales={1} cadaEtiqueta={1} unidad="kg" etiqueta="Peso objetivo"
                      alCambiar={v => fijar('pesoObjetivoKg', v)} />
                  </div>
                  <CaminoPrevio actual={b.pesoKg} objetivo={b.pesoObjetivoKg ?? b.pesoKg} sinRitmo={b.condicionEspecial || (Number.isFinite(edad) && edad < 18)} />
                </>
              )}
              <Campo etiqueta="Mi premio cuando lo logre" opcional>
                <input value={b.premio ?? ''} onChange={e => fijar('premio', e.target.value)} maxLength={120} placeholder="Un viaje a la playa, unos tenis nuevos…" />
              </Campo>
              <Interruptor activo={b.condicionEspecial} alCambiar={v => fijar('condicionEspecial', v)}>
                Estoy en embarazo o lactancia, tengo antecedentes de trastornos alimentarios o una condición médica que cambie mi alimentación <small>(así no calculamos déficit automático)</small>
              </Interruptor>
            </Paso>
          )}

          {paso === 5 && (
            <Paso titulo={<>Tu plan, <em>revelado</em></>} texto="Una estimación para empezar, no una prescripción. Con tus registros de las próximas semanas la iremos afinando.">
              {metas ? (
                <>
                  <PlanRevelado metas={metas} />
                  {metas.avisos.length > 0 && <ul className="avisos">{metas.avisos.map(a => <li key={a}>{a}</li>)}</ul>}
                  <details className="formula">
                    <summary><Icono nombre="info" tam={18} /> ¿De dónde salen estos números?</summary>
                    <ul>{metas.formula.map(f => <li key={f}>{f}</li>)}</ul>
                    <p>Reposo ≈ {kc(metas.reposo)} kcal · gasto total ≈ {kc(metas.total)} kcal. Los carbohidratos son la energía que queda tras la proteína y la grasa mínima, por eso van «aprox.». Las calorías del ejercicio no se suman a la comida del día.</p>
                  </details>
                  <Interruptor activo={b.ocultarNumeros} alCambiar={v => fijar('ocultarNumeros', v)}>
                    Prefiero no ver calorías ni peso en mi inicio <small>(veré porciones y hábitos)</small>
                  </Interruptor>
                </>
              ) : <p className="avisos">Revisa tus datos en los pasos anteriores.</p>}
            </Paso>
          )}
        </div>

        <div role="alert" className="asistente__error">{intento ? errores[0] ?? '' : ''}</div>

        <footer className="asistente__pie">
          {paso > 0
            ? <button type="button" className="boton boton--borde" onClick={() => mover(-1)}><Icono nombre="atras" tam={18} /> Atrás</button>
            : <span />}
          <button type="submit" className="boton boton--principal" aria-disabled={!puedeSeguir}>
            {paso < PASOS.length - 1 ? <>Seguir <Icono nombre="flecha" tam={18} /></> : <>Guardar y empezar <Icono nombre="check" tam={18} /></>}
          </button>
        </footer>
      </form>
    </section>
  );
}

function Paso({ titulo, texto, children }: { titulo: ReactNode; texto: string; children: ReactNode }) {
  return (
    <>
      <h1 className="titulo" id="asistente-titulo" tabIndex={-1}>{titulo}</h1>
      <p className="lead">{texto}</p>
      <div className="pila">{children}</div>
    </>
  );
}

function Campo({ etiqueta, opcional, children }: { etiqueta: string; opcional?: boolean; children: ReactNode }) {
  return (
    <label className="campo">
      <span className="campo__etiqueta">{etiqueta}{opcional && <small> · opcional</small>}</span>
      {children}
    </label>
  );
}

/** Ficha que se arma en vivo a la izquierda (escritorio y iPad horizontal). En el celular no se muestra. */
function Ficha({ b, edad, conObjetivo, paso, kcal }: { b: Borrador; edad: number; conObjetivo: boolean; paso: number; kcal: number | null }) {
  const filas: [string, string | null][] = [
    ['Edad', paso > 1 && Number.isFinite(edad) ? `${edad} años` : null],
    ['Estatura', paso > 2 ? `${b.estaturaCm} cm` : null],
    ['Peso', paso > 2 && !b.ocultarNumeros ? `${kg(b.pesoKg)} kg` : null],
    ['Día a día', paso > 3 ? ACTIVIDAD[b.actividad].nombre : null],
    ['Meta', paso > 4 ? OBJETIVO[b.objetivo].nombre + (conObjetivo && b.pesoObjetivoKg != null && !b.ocultarNumeros ? ` · ${kg(b.pesoObjetivoKg)} kg` : '') : null],
    ['Premio', paso > 4 && b.premio?.trim() ? b.premio.trim() : null],
    ['Energía', kcal ? `${kc(kcal)} kcal al día` : null],
  ];
  return (
    <aside className="ficha" aria-label="Tu ficha">
      <span className="ficha__inicial" aria-hidden="true">{(b.nombre.trim()[0] ?? '?').toLocaleUpperCase('es')}</span>
      <p className="ficha__nombre">{b.nombre.trim() || 'Tu nombre'} <em>{b.apellido}</em></p>
      <dl className="ficha__datos">
        {filas.map(([t, v]) => (
          <div key={t} className={v ? 'is-lleno' : ''}><dt>{t}</dt><dd>{v ?? '—'}</dd></div>
        ))}
      </dl>
    </aside>
  );
}

const enTactil = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse) and (max-width: 767px)').matches;

/** Celular: el selector de fecha del sistema (rueda en iPhone). Escritorio y iPad: DD / MM / AAAA que avanzan solos. */
function FechaNacimiento({ valor, alCambiar }: { valor: string; alCambiar: (v: string) => void }) {
  const [partes, setPartes] = useState(() => partesDeFecha(valor));
  const refs = { dia: useRef<HTMLInputElement>(null), mes: useRef<HTMLInputElement>(null), anio: useRef<HTMLInputElement>(null) };
  const hoy = hoyISO();
  if (enTactil()) {
    return (
      <Campo etiqueta="Fecha de nacimiento">
        <input type="date" value={valor} max={hoy} onChange={e => alCambiar(e.target.value)} />
      </Campo>
    );
  }
  const siguiente: Record<Parte, Parte | null> = { dia: 'mes', mes: 'anio', anio: null };
  const cambiar = (parte: Parte, crudo: string) => {
    const v = limpiarParte(parte, crudo);
    const nuevas = { ...partes, [parte]: v };
    setPartes(nuevas);
    alCambiar(fechaDePartes(nuevas.dia, nuevas.mes, nuevas.anio, hoy) ?? '');
    const sig = siguiente[parte];
    if (sig && parteCompleta(parte, v)) refs[sig].current?.focus();
  };
  const atras = (parte: Parte, e: KeyboardEvent<HTMLInputElement>) => {
    const previa: Record<Parte, Parte | null> = { dia: null, mes: 'dia', anio: 'mes' };
    if (e.key === 'Backspace' && !partes[parte] && previa[parte]) refs[previa[parte]!].current?.focus();
  };
  const campo = (parte: Parte, etiqueta: string, ph: string) => (
    <label className={`fecha__parte fecha__parte--${parte}`}>
      <span className="ayuda">{etiqueta}</span>
      <input ref={refs[parte]} inputMode="numeric" autoComplete={parte === 'dia' ? 'bday-day' : parte === 'mes' ? 'bday-month' : 'bday-year'}
        placeholder={ph} value={partes[parte]} onChange={e => cambiar(parte, e.target.value)} onKeyDown={e => atras(parte, e)}
        autoFocus={parte === 'dia'} />
    </label>
  );
  return (
    <fieldset className="campo fecha">
      <legend>Fecha de nacimiento</legend>
      <div className="fecha__partes">
        {campo('dia', 'Día', 'DD')}<span aria-hidden="true">/</span>{campo('mes', 'Mes', 'MM')}<span aria-hidden="true">/</span>{campo('anio', 'Año', 'AAAA')}
      </div>
    </fieldset>
  );
}

/** Silueta neutra según el dato de la ecuación; su alto acompaña a la regla de estatura. */
function Silueta({ sexo, estaturaCm }: { sexo: SexoEcuacion; estaturaCm: number }) {
  const escala = Math.min(1, Math.max(0.45, estaturaCm / 210));
  const hombros = sexo === 'male' ? 30 : sexo === 'female' ? 25 : 27.5;
  const cadera = sexo === 'female' ? 27 : sexo === 'male' ? 22 : 24.5;
  const d = `M50 52 C${50 - hombros} 56 ${50 - hombros} 62 ${50 - hombros + 2} 110 L${50 - hombros + 8} 150 C${50 - cadera} 170 ${50 - cadera} 180 ${50 - cadera + 4} 200
    L42 290 L48 290 L50 210 L52 290 L58 290 L${50 + cadera - 4} 200 C${50 + cadera} 180 ${50 + cadera} 170 ${50 + hombros - 8} 150
    L${50 + hombros - 2} 110 C${50 + hombros} 62 ${50 + hombros} 56 50 52 Z`;
  return (
    <svg className="silueta" viewBox="0 0 100 300" aria-hidden="true" style={{ transform: `scaleY(${escala}) scaleX(${0.85 + escala * 0.15})` }}>
      <circle cx="50" cy="28" r="20" />
      <path d={d} />
    </svg>
  );
}

/** Meta como camino: hitos del 5 % y un rango de fechas a 0,5–1 % por semana, nunca una fecha exacta. */
function CaminoPrevio({ actual, objetivo, sinRitmo }: { actual: number; objetivo: number; sinRitmo: boolean }) {
  const hoy = hoyISO();
  const c = camino([{ fecha: hoy, pesoKg: actual }], objetivo);
  if (!c) return <p className="nota">Tu peso objetivo es igual al actual: el camino es sostenerlo.</p>;
  const rango = rangoFechas(actual, objetivo, hoy);
  const hitos = c.hitos.length > 4 ? c.hitos.filter(h => h.pct % 10 === 0) : c.hitos;
  return (
    <div className="camino-previo">
      <ol className="camino-previo__lista">
        <li><span className="camino__punto" aria-hidden="true" /><strong>Hoy</strong> {kg(actual)} kg</li>
        {hitos.map(h => <li key={h.pct}><span className="camino__punto" aria-hidden="true" /><strong>{h.pct} %</strong> {kg(h.kg)} kg</li>)}
        <li className="camino__meta"><span className="camino__punto" aria-hidden="true"><Icono nombre="trofeo" tam={15} /></span><strong>Meta</strong> {kg(objetivo)} kg</li>
      </ol>
      {sinRitmo
        ? <p className="nota">Con la condición indicada no estimamos fechas: el ritmo lo define tu profesional de salud.</p>
        : rango && <p className="nota">A un ritmo sostenible ({c.direccion === 'bajar' ? 'bajar' : 'subir'} 0,5–1 % del peso por semana), llegarías <strong>entre {mesAnio(rango.desde)} y {mesAnio(rango.hasta)}</strong> ({rango.semanasMin}–{rango.semanasMax} semanas). Es un rango, no una fecha.</p>}
    </div>
  );
}

/** Energía, macros y reparto 25/40/35 por comida. */
function PlanRevelado({ metas }: { metas: NonNullable<ReturnType<typeof metasDe>> }) {
  const m = metasMacro(metas);
  return (
    <div className="plan">
      <div className="cifras">
        <div className="cifra"><Numero valor={metas.kcal} unidad="kcal/día" /><span>Energía diaria</span></div>
        <div className="cifra"><Numero valor={m.proteina} unidad="g" /><span>Proteína</span></div>
        <div className="cifra"><Numero valor={m.fibra} unidad="g" /><span>Fibra</span></div>
      </div>
      <dl className="plan__macros">
        <div><dt>Grasa mínima</dt><dd>{m.grasa} g</dd></div>
        <div><dt>Carbohidratos <small>aprox.</small></dt><dd>{m.carbohidratos} g</dd></div>
      </dl>
      <p className="perfil__subtitulo">Así se reparte en el día</p>
      <ul className="plan__reparto">
        {(Object.entries(REPARTO_BASE) as [string, number][]).map(([comida, p]) => (
          <li key={comida} style={{ flexGrow: p * 100 }}>
            <span>{comida[0].toUpperCase() + comida.slice(1)}</span>
            <strong>{Math.round(p * 100)} %</strong>
            <small>≈ {kc(Math.round((metas.kcal * p) / 10) * 10)} kcal</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
