import type { CSSProperties } from 'react';
import { HABITOS, hoyISO, useEstado, type Perfil } from '../data/store';
import { metasDe } from './Asistente';

const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function semana(): string[] {
  const hoy = new Date();
  const lunes = new Date(hoy);
  lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(lunes); d.setDate(lunes.getDate() + i); return hoyISO(d); });
}

export function Progreso({ perfil }: { perfil: Perfil }) {
  const { habitos } = useEstado();
  const dias = semana();
  const hoy = hoyISO();
  const registro = habitos[perfil.id] ?? {};
  const conAlgo = dias.filter(d => (registro[d]?.length ?? 0) > 0).length;
  const metas = metasDe(perfil);

  return (
    <div className="contenido contenido--pagina">
      <header className="pagina-cabeza revela">
        <p className="eyebrow">Progreso</p>
        <h1 className="titulo">Constancia, no <em>perfección</em></h1>
        <p className="lead">Aquí no se rompen rachas: contamos los días de la semana en los que hiciste algo bueno por ti.</p>
      </header>

      <section className="tarjeta revela" style={{ '--i': 1 } as CSSProperties} aria-labelledby="semana">
        <div className="tarjeta__cabeza">
          <h2 id="semana" className="subtitulo">Esta <em>semana</em></h2>
          <p className="grande"><strong>{conAlgo}</strong> <span>de 7 días con algo bueno</span></p>
        </div>
        <div className="semana" role="table" aria-label="Hábitos por día de esta semana">
          <div role="row" className="semana__fila semana__fila--cabeza">
            <span role="columnheader" className="sr">Hábito</span>
            {dias.map((d, i) => <span role="columnheader" key={d} className={d === hoy ? 'is-hoy' : ''}>{DIAS[i]}</span>)}
          </div>
          {HABITOS.map(h => (
            <div role="row" className="semana__fila" key={h.id}>
              <span role="rowheader">{h.nombre}</span>
              {dias.map(d => {
                const si = registro[d]?.includes(h.id);
                return <span role="cell" key={d} className={`punto${si ? ' is-si' : ''}${d > hoy ? ' is-futuro' : ''}`}><span className="sr">{si ? 'hecho' : 'sin registro'}</span></span>;
              })}
            </div>
          ))}
        </div>
      </section>

      {!perfil.ocultarNumeros && metas && (
        <section className="tarjeta revela" style={{ '--i': 2 } as CSSProperties} aria-labelledby="contexto">
          <h2 id="contexto" className="subtitulo">Contexto, no <em>calificación</em></h2>
          <p className="texto-suave">
            Peso registrado: <strong>{perfil.pesoKg.toLocaleString('es-CO')} kg</strong> ({new Date(perfil.pesoFecha + 'T00:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}) · IMC ≈ {metas.imc.toLocaleString('es-CO')}.
            El IMC es solo un indicador de contexto; junto con la cintura, la energía y la fuerza cuenta una historia más completa.
          </p>
          <p className="nota">Próximamente: registro semanal de peso y cintura con tendencia (promedio de 7 días), nunca juicio diario.</p>
        </section>
      )}
    </div>
  );
}
