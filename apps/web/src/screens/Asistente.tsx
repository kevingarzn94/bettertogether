import { useMemo, useState, type ReactNode } from 'react';
import { ACTIVIDAD, OBJETIVO, edadDesde, type Actividad, type Objetivo, type SexoEcuacion } from '@core/energia.ts';
import { hoyISO, metasDe, type Perfil } from '../data/store';
import { Icono } from '../components/Icono';
import { Numero } from '../components/Numero';

export type Borrador = Omit<Perfil, 'id' | 'creado' | 'actualizado' | 'color'>;

export const borradorVacio = (): Borrador => ({
  nombre: '', apellido: '', nacimiento: '', sexo: 'unspecified', estaturaCm: 165, pesoKg: 70,
  pesoFecha: hoyISO(), pesoObjetivoKg: null, actividad: 'light', objetivo: 'bienestar',
  condicionEspecial: false, ocultarNumeros: false,
});

// La lógica vive en data/store.ts (también la usa el adaptador de la nube); se reexporta por compatibilidad.
export { metasDe };

const PASOS = ['Tú', 'Tu cuerpo', 'Tu día', 'Tu meta', 'Tu punto de partida'];
const SEXOS: { valor: SexoEcuacion; nombre: string }[] = [
  { valor: 'female', nombre: 'Mujer' }, { valor: 'male', nombre: 'Hombre' }, { valor: 'unspecified', nombre: 'Prefiero no decir' },
];

interface Props { inicial?: Borrador; titulo?: string; alGuardar: (b: Borrador) => void; alCancelar?: () => void }

export function Asistente({ inicial, titulo, alGuardar, alCancelar }: Props) {
  const [b, setB] = useState<Borrador>(inicial ?? borradorVacio());
  const [paso, setPaso] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [intento, setIntento] = useState(false);
  const [conObjetivo, setConObjetivo] = useState(inicial?.pesoObjetivoKg != null);
  const fijar = <K extends keyof Borrador>(k: K, v: Borrador[K]) => setB(prev => ({ ...prev, [k]: v }));
  const metas = useMemo(() => metasDe(b), [b]);
  const edad = edadDesde(b.nacimiento);

  const errores: string[] = [];
  if (paso === 0 && !b.nombre.trim()) errores.push('Escribe tu nombre para continuar.');
  if (paso === 1) {
    if (!b.nacimiento || !Number.isFinite(edad)) errores.push('Falta tu fecha de nacimiento.');
    else if (edad < 10 || edad > 110) errores.push('Revisa la fecha de nacimiento.');
    if (!(b.pesoKg >= 25 && b.pesoKg <= 350)) errores.push('El peso debe estar entre 25 y 350 kg.');
  }
  const puedeSeguir = errores.length === 0;

  const mover = (d: 1 | -1) => { setDir(d); setIntento(false); setPaso(p => Math.max(0, Math.min(PASOS.length - 1, p + d))); };
  const guardar = () => alGuardar({ ...b, nombre: b.nombre.trim(), apellido: b.apellido.trim(), pesoObjetivoKg: conObjetivo ? b.pesoObjetivoKg : null });

  return (
    <section className="asistente" aria-labelledby="asistente-titulo">
      <header className="asistente__cabeza">
        {alCancelar && <button type="button" className="boton boton--fantasma" onClick={alCancelar}>Cancelar</button>}
        <p className="eyebrow">{titulo ?? 'Crear perfil'} · paso {paso + 1} de {PASOS.length}</p>
        <ol className="asistente__progreso" aria-hidden="true">
          {PASOS.map((p, i) => <li key={p} className={i <= paso ? 'is-hecho' : ''} />)}
        </ol>
      </header>

      <form
        className="asistente__cuerpo"
        onSubmit={e => { e.preventDefault(); if (!puedeSeguir) { setIntento(true); return; } if (paso < PASOS.length - 1) mover(1); else guardar(); }}
      >
        <div key={paso} className={`asistente__paso entra-${dir === 1 ? 'derecha' : 'izquierda'}`}>
          {paso === 0 && (
            <Paso titulo={<>Hola, empecemos por <em>ti</em></>} id="asistente-titulo"
              texto="Cada persona tiene su propio perfil. Lo que pongas aquí es privado.">
              <Campo etiqueta="Nombre">
                <input autoFocus value={b.nombre} onChange={e => fijar('nombre', e.target.value)} autoComplete="given-name" maxLength={40} />
              </Campo>
              <Campo etiqueta="Apellido" opcional>
                <input value={b.apellido} onChange={e => fijar('apellido', e.target.value)} autoComplete="family-name" maxLength={40} />
              </Campo>
            </Paso>
          )}

          {paso === 1 && (
            <Paso titulo={<>Tu cuerpo, tus <em>números</em></>} id="asistente-titulo"
              texto="Solo para estimar tu energía diaria. Puedes ocultarlos después.">
              <Campo etiqueta="Fecha de nacimiento">
                <input type="date" value={b.nacimiento} max={hoyISO()} onChange={e => fijar('nacimiento', e.target.value)} />
              </Campo>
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
              <Campo etiqueta={`Estatura · ${b.estaturaCm} cm`}>
                <input type="range" min={130} max={210} value={b.estaturaCm} onChange={e => fijar('estaturaCm', Number(e.target.value))}
                  aria-valuetext={`${b.estaturaCm} centímetros`} />
              </Campo>
              <Campo etiqueta="Peso actual (kg)">
                <Pasador valor={b.pesoKg} alCambiar={v => { fijar('pesoKg', v); fijar('pesoFecha', hoyISO()); }} />
              </Campo>
            </Paso>
          )}

          {paso === 2 && (
            <Paso titulo={<>¿Cómo es tu <em>día a día</em>?</>} id="asistente-titulo"
              texto="Elige lo que se parezca más a una semana normal, no a la ideal.">
              <div className="tarjetas-opcion" role="radiogroup">
                {(Object.keys(ACTIVIDAD) as Actividad[]).map(a => (
                  <label key={a} className="opcion">
                    <input type="radio" name="actividad" checked={b.actividad === a} onChange={() => fijar('actividad', a)} />
                    <span className="opcion__nombre">{ACTIVIDAD[a].nombre}</span>
                    <span className="opcion__detalle">{ACTIVIDAD[a].detalle}</span>
                  </label>
                ))}
              </div>
            </Paso>
          )}

          {paso === 3 && (
            <Paso titulo={<>¿Qué quieres <em>lograr</em>?</>} id="asistente-titulo"
              texto="Puedes cambiarlo cuando quieras. No hay respuestas incorrectas.">
              <div className="tarjetas-opcion tarjetas-opcion--rejilla" role="radiogroup">
                {(Object.keys(OBJETIVO) as Objetivo[]).map(o => (
                  <label key={o} className="opcion">
                    <input type="radio" name="objetivo" checked={b.objetivo === o} onChange={() => fijar('objetivo', o)} />
                    <span className="opcion__nombre">{OBJETIVO[o].nombre}</span>
                    <span className="opcion__detalle">{OBJETIVO[o].detalle}</span>
                  </label>
                ))}
              </div>
              <label className="interruptor">
                <input type="checkbox" checked={conObjetivo} onChange={e => { setConObjetivo(e.target.checked); if (e.target.checked && b.pesoObjetivoKg == null) fijar('pesoObjetivoKg', b.pesoKg); }} />
                <span>Quiero indicar un peso objetivo <small>(opcional)</small></span>
              </label>
              {conObjetivo && (
                <Campo etiqueta="Peso objetivo (kg)">
                  <Pasador valor={b.pesoObjetivoKg ?? b.pesoKg} alCambiar={v => fijar('pesoObjetivoKg', v)} />
                </Campo>
              )}
              <label className="interruptor">
                <input type="checkbox" checked={b.condicionEspecial} onChange={e => fijar('condicionEspecial', e.target.checked)} />
                <span>Estoy en embarazo o lactancia, tengo antecedentes de trastornos alimentarios o una condición médica que cambie mi alimentación <small>(así no calculamos déficit automático)</small></span>
              </label>
            </Paso>
          )}

          {paso === 4 && (
            <Paso titulo={<>Tu punto de <em>partida</em></>} id="asistente-titulo"
              texto="Una estimación para empezar, no una prescripción. Con tus registros de las próximas semanas la iremos afinando.">
              {metas ? (
                <>
                  <div className="cifras">
                    <div className="cifra"><Numero valor={metas.kcal} unidad="kcal/día" /><span>Energía diaria</span></div>
                    <div className="cifra"><Numero valor={metas.proteinaG} unidad="g/día" /><span>Proteína</span></div>
                    <div className="cifra"><Numero valor={metas.fibraG} unidad="g/día" /><span>Fibra</span></div>
                  </div>
                  {metas.avisos.length > 0 && <ul className="avisos">{metas.avisos.map(a => <li key={a}>{a}</li>)}</ul>}
                  <details className="formula">
                    <summary><Icono nombre="info" tam={18} /> ¿De dónde salen estos números?</summary>
                    <ul>{metas.formula.map(f => <li key={f}>{f}</li>)}</ul>
                    <p>Reposo ≈ {metas.reposo.toLocaleString('es-CO')} kcal · gasto total ≈ {metas.total.toLocaleString('es-CO')} kcal. Las calorías del ejercicio no se suman a la comida del día.</p>
                  </details>
                  <label className="interruptor">
                    <input type="checkbox" checked={b.ocultarNumeros} onChange={e => fijar('ocultarNumeros', e.target.checked)} />
                    <span>Prefiero no ver calorías ni peso en mi inicio <small>(veré porciones y hábitos)</small></span>
                  </label>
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

function Paso({ titulo, texto, id, children }: { titulo: ReactNode; texto: string; id: string; children: ReactNode }) {
  return (
    <>
      <h1 className="titulo" id={id}>{titulo}</h1>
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

function Pasador({ valor, alCambiar }: { valor: number; alCambiar: (v: number) => void }) {
  const fijar = (v: number) => alCambiar(Math.round(Math.max(25, Math.min(350, v)) * 10) / 10);
  return (
    <div className="pasador">
      <button type="button" aria-label="Restar medio kilo" onClick={() => fijar(valor - 0.5)}>−</button>
      <input type="number" inputMode="decimal" step={0.1} min={25} max={350} value={valor}
        onChange={e => alCambiar(Number(e.target.value))} />
      <button type="button" aria-label="Sumar medio kilo" onClick={() => fijar(valor + 0.5)}>+</button>
    </div>
  );
}
