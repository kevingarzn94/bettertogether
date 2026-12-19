import { useMemo, type CSSProperties } from 'react';
import { alternarComprado, elegirCiclo, limpiarComprados, metaParaPorcion, useEstado } from '../data/store';
import { Anillo } from '../components/Anillo';
import { Icono } from '../components/Icono';
import { cantidadesSemana, formatoPeso, listaMercado, type Ciclo } from '@core/mercado.ts';

const CICLOS: { id: Ciclo; nombre: string; texto: string }[] = [
  { id: 'semanal', nombre: 'Semanal', texto: 'Todo para una semana.' },
  { id: 'quincenal', nombre: 'Quincenal', texto: 'Despensa para 2 semanas; frescos cada semana.' },
  { id: 'mensual', nombre: 'Mensual', texto: 'Despensa para 4 semanas; frescos cada semana.' },
];

export function Mercado() {
  const { perfiles, menu, mercado } = useEstado();
  const lista = useMemo(() => {
    if (!menu) return null;
    const metas = perfiles.map(metaParaPorcion);
    return listaMercado(cantidadesSemana(menu, metas), mercado.ciclo);
  }, [menu, perfiles, mercado.ciclo]);

  const ids = lista ? lista.secciones.flatMap(s => s.items.map(i => i.id)) : [];
  const hechos = ids.filter(id => mercado.comprados.includes(id)).length;

  return (
    <div className="contenido contenido--pagina">
      <header className="pagina-cabeza revela">
        <p className="eyebrow">Mercado</p>
        <h1 className="titulo">Saber exactamente qué <em>comprar</em></h1>
        <p className="lead">La lista sale del menú del hogar: suma lo que piden todas las recetas para cada persona y lo redondea a como se compra.</p>
      </header>

      {!menu || !lista ? (
        <section className="tarjeta tarjeta--ancha vacio revela" style={{ '--i': 1 } as CSSProperties}>
          <p className="eyebrow">Aún sin lista</p>
          <h2 className="subtitulo">Primero, el <em>menú</em></h2>
          <p className="texto-suave">Cuando generen el menú de la semana, aquí aparece la lista completa.</p>
          <div className="acciones"><a className="boton boton--principal" href="#/comida">Ir al menú</a></div>
        </section>
      ) : (
        <>
          <section className="tarjeta revela" style={{ '--i': 1 } as CSSProperties} aria-labelledby="ciclo">
            <h2 id="ciclo" className="subtitulo">¿Cada cuánto <em>mercan</em>?</h2>
            <div className="tarjetas-opcion" role="radiogroup" aria-labelledby="ciclo">
              {CICLOS.map(c => (
                <label key={c.id} className="opcion">
                  <input type="radio" name="ciclo" checked={mercado.ciclo === c.id} onChange={() => elegirCiclo(c.id)} />
                  <span className="opcion__nombre">{c.nombre}</span>
                  <span className="opcion__detalle">{c.texto}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="tarjeta revela" style={{ '--i': 2 } as CSSProperties} aria-labelledby="avance">
            <div className="tarjeta__cabeza">
              <div>
                <p className="eyebrow">{perfiles.length} {perfiles.length === 1 ? 'persona' : 'personas'} · {lista.semanas} {lista.semanas === 1 ? 'semana' : 'semanas'}</p>
                <h2 id="avance" className="subtitulo">{hechos === ids.length ? <>¡Mercado <em>listo</em>!</> : <>En el <em>carrito</em></>}</h2>
                <p className="texto-suave" aria-live="polite">{hechos} de {ids.length} productos.</p>
              </div>
              <Anillo valor={hechos} total={ids.length} etiqueta="Productos comprados" />
            </div>
            <p className="nota">Cantidades redondeadas hacia arriba a unidades de compra. Lo de despensa se revisa en casa antes de comprar.</p>
            {hechos > 0 && <button type="button" className="enlace" onClick={limpiarComprados}>Desmarcar todo</button>}
          </section>

          {lista.secciones.map((s, i) => (
            <section key={s.id} className={`tarjeta revela${s.id === 'frescos' ? ' tarjeta--ancha tarjeta--frescos' : ''}`} style={{ '--i': 3 + i } as CSSProperties} aria-labelledby={`sec-${s.id}`}>
              <h2 id={`sec-${s.id}`} className="subtitulo subtitulo--seccion">{s.nombre}</h2>
              {s.id === 'frescos' && <p className="texto-suave">Cantidad para <strong>una semana</strong>: repítanla cada semana del ciclo para que todo llegue fresco.</p>}
              <ul className="compras">
                {s.items.map(item => {
                  const listo = mercado.comprados.includes(item.id);
                  return (
                    <li key={item.id}>
                      <button type="button" className="habito compra" aria-pressed={listo} onClick={() => alternarComprado(item.id)}>
                        <span className="habito__check"><Icono nombre="check" tam={16} /></span>
                        <span className="compra__texto"><strong>{item.nombre}</strong><small>Las recetas piden ≈ {formatoPeso(item.gramos)}</small></span>
                        <span className="compra__cantidad">{item.compra}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
