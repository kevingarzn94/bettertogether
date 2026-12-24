import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { hoyISO, useEstado, type Perfil } from '../data/store';
import { colorEnOscuro } from '../lib/color';
import { camino } from '@core/camino.ts';
import { logrosDe, porCelebrar, type Logro } from '@core/celebraciones.ts';
import { AnillosEnergia } from './AnillosEnergia';

type Props3D = { personas: { color: string; avance: number | null }[]; etiqueta: string; className?: string; alFallar?: (detalle: string) => void };
/** Si el 3D no llega (sin red o caché vieja), avisa para usar los anillos planos. */
function Sin3D({ alFallar }: Props3D) { useEffect(() => { alFallar?.('no se pudo cargar'); }, [alFallar]); return null; }
const Anillos3D = lazy((): Promise<{ default: React.ComponentType<Props3D> }> => import('./Anillos3D').then(m => ({ default: m.Anillos3D }), () => ({ default: Sin3D })));

// Lo ya celebrado, por persona y solo en este dispositivo.
const clave = (id: string) => `better-together:celebrado:v1:${id}`;
const enMemoria = new Map<string, string[]>();
function leerVistos(id: string): string[] | null {
  try { const x = JSON.parse(localStorage.getItem(clave(id)) ?? 'null'); if (Array.isArray(x)) return x; } catch { /* sin almacenamiento */ }
  return enMemoria.get(id) ?? null;
}
function guardarVistos(id: string, vistos: string[]) {
  const lista = vistos.slice(-200);
  enMemoria.set(id, lista);
  try { localStorage.setItem(clave(id), JSON.stringify(lista)); } catch { /* vale por esta visita */ }
}

function textos(l: Logro, cuantos: number, perfil: Perfil) {
  if (l.tipo === 'dia') return cuantos > 1
    ? { titulo: <>Día completo, <em>juntos</em></>, texto: 'Todos marcaron sus tres comidas de hoy. Los anillos se cierran.' }
    : { titulo: <>Día <em>completo</em></>, texto: 'Marcaste tus tres comidas de hoy. Tu anillo se cierra.' };
  if (l.tipo === 'ciclo') return { titulo: <>Ciclo <em>terminado</em></>, texto: 'Llegaron al final del ciclo de comida. Cuando quieran, arman el siguiente.' };
  const premio = perfil.premio ? ` Tu premio: ${perfil.premio}.` : '';
  if (l.pct === null) return { titulo: <>Llegaste a tu <em>meta</em></>, texto: `Paso a paso, a tu ritmo.${premio}` };
  return { titulo: <>Un hito en tu <em>camino</em></>, texto: perfil.ocultarNumeros ? 'Diste otro paso en tu camino, a tu ritmo.' : `Llegaste al hito del ${l.pct} %, a tu ritmo.` };
}

/** Celebraciones con anillos 3D: día completo, ciclo terminado e hitos propios. Una sola vez cada una; se cierra con un toque o con Esc. */
export function Celebraciones({ mio }: { mio: Perfil }) {
  const { perfiles, comidas, ciclo, pesos } = useEstado();
  const [cola, setCola] = useState<Logro[]>([]);
  const hoy = hoyISO();
  const seVen = useMemo(() => [mio, ...perfiles.filter(p => p.id !== mio.id && !p.soloTarjeta)], [perfiles, mio]);
  const logros = useMemo(() => logrosDe({
    hoy, yo: mio.id, ciclo, camino: camino(pesos[mio.id] ?? [], mio.pesoObjetivoKg),
    comidasDeHoy: seVen.map(p => Object.values(comidas[p.id]?.[hoy] ?? {}).filter(Boolean).length),
  }), [hoy, mio, ciclo, pesos, comidas, seVen]);

  useEffect(() => {
    const vistos = leerVistos(mio.id);
    const nuevos = porCelebrar(logros, vistos);
    const faltan = logros.filter(l => !vistos?.includes(l.id)).map(l => l.id);
    if (!vistos || faltan.length) guardarVistos(mio.id, [...(vistos ?? []), ...faltan]);
    if (nuevos.length) setCola(c => [...c, ...nuevos]);
  }, [logros, mio.id]);

  const actual = cola[0];
  if (!actual) return null;
  const personas = actual.tipo === 'hito' ? [mio] : seVen;
  return <Celebracion key={actual.id} personas={personas} {...textos(actual, personas.length, mio)} alCerrar={() => setCola(c => c.slice(1))} />;
}

function Celebracion({ personas, titulo, texto, alCerrar }: { personas: Perfil[]; titulo: React.ReactNode; texto: string; alCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [plano, setPlano] = useState(false);
  useEffect(() => { const d = dialogo.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  const anillos = personas.slice(0, 3).map(p => ({ id: p.id, nombre: p.nombre, color: colorEnOscuro(p.color), avance: 1, cifra: '', pie: '' }));
  const etiqueta = anillos.length > 1 ? 'Anillos entrelazados y completos' : 'Anillo completo';
  const planos = <AnillosEnergia personas={anillos} etiqueta={etiqueta} />;
  return (
    <dialog ref={dialogo} className="celebracion" aria-labelledby="celebracion-titulo" aria-describedby="celebracion-texto"
      onCancel={e => { e.preventDefault(); alCerrar(); }} onClick={alCerrar}>
      <div className="celebracion__caja">
        <div className="celebracion__anillos">
          {plano ? planos : (
            <Suspense fallback={null}><Anillos3D personas={anillos} etiqueta={etiqueta} className="celebracion__lienzo" alFallar={() => setPlano(true)} /></Suspense>
          )}
        </div>
        <h2 id="celebracion-titulo" className="titulo celebracion__titulo">{titulo}</h2>
        <p id="celebracion-texto" className="celebracion__texto">{texto}</p>
        <button type="button" className="boton boton--principal" autoFocus>Seguir</button>
      </div>
    </dialog>
  );
}
