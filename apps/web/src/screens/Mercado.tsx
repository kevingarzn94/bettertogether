import { useMemo, useState, type CSSProperties } from 'react';
import { fijarMercadoCiclo, marcarCompra, useEstado } from '../data/store';
import { useSesion } from '../data/sesion';
import { faltaMigracion, mercadoDelCiclo, soloLectura } from '../data/ciclo';
import { Anillo, Tarjeta } from '../components/ui';
import { Icono } from '../components/Icono';
import { iconoDeIngrediente } from '../components/Plato';
import { FormFaltante } from './Comida';
import { formatoPeso } from '@core/mercado.ts';
import { cicloCompleto, diasListos, firmaMercado, gramosAlComprar, itemsDelMercado, textoFecha, type ItemCiclo } from '@core/ciclo.ts';

export function Mercado() {
  const { perfiles, ciclo, despensa, faltantes } = useEstado();
  const sesion = useSesion();
  const lectura = soloLectura(sesion);
  const [faltaAlgo, setFaltaAlgo] = useState(false);
  const mercado = ciclo?.estado === 'en_curso' ? ciclo.mercado : null;
  const items = useMemo(() => itemsDelMercado(mercado), [mercado]);
  const hechos = ciclo ? items.filter(i => ciclo.comprados[i.id] !== undefined).length : 0;
  const cambioElMenu = !!ciclo && !!mercado && mercado.firma !== firmaMercado(ciclo, perfiles.length);

  const generar = () => { if (ciclo) fijarMercadoCiclo(mercadoDelCiclo(ciclo, perfiles, despensa, faltantes)); };

  return (
    <div className="contenido contenido--pagina">
      <header className="pagina-cabeza revela">
        <p className="eyebrow">Mercado</p>
        <h1 className="titulo">Saber exactamente qué <em>comprar</em></h1>
        <p className="lead">La lista sale de los platos del ciclo: suma lo que piden para cada persona, descuenta lo que ya hay en la despensa y lo redondea a como se compra.</p>
      </header>

      {faltaMigracion(sesion) ? (
        <Tarjeta ancha className="revela" style={{ '--i': 1 } as CSSProperties}>
          <p className="eyebrow"><Icono nombre="alerta" tam={16} /> Falta un paso en la base de datos</p>
          <p className="texto-suave">El mercado por ciclos necesita la migración <code>20261219000006_ciclos_comida.sql</code> en Supabase.</p>
        </Tarjeta>
      ) : !ciclo || ciclo.estado === 'terminado' ? (
        <Tarjeta ancha className="vacio revela" style={{ '--i': 1 } as CSSProperties}>
          <p className="eyebrow">Aún sin lista</p>
          <h2 className="subtitulo">Primero, el <em>menú</em></h2>
          <p className="texto-suave">Armen el ciclo de comida (7, 15 o 30 días) y aquí aparece la lista completa.</p>
          <div className="acciones"><a className="boton boton--principal" href="#/comida">Armar el ciclo</a></div>
        </Tarjeta>
      ) : !mercado ? (
        <Tarjeta ancha className="vacio revela" style={{ '--i': 1 } as CSSProperties}>
          <p className="eyebrow">Ciclo de {ciclo.dias} días · {diasListos(ciclo)} de {ciclo.dias} días listos</p>
          <h2 className="subtitulo">{cicloCompleto(ciclo) ? <>Todo listo para la <em>lista</em></> : <>Faltan platos por <em>elegir</em></>}</h2>
          <p className="texto-suave">{cicloCompleto(ciclo)
            ? 'Ya eligieron las 3 comidas de cada día. Generen la lista de mercado de este ciclo.'
            : 'Cuando todos los días tengan sus 3 comidas, se genera la lista de mercado de esos días.'}</p>
          <div className="acciones">
            {cicloCompleto(ciclo)
              ? <button type="button" className="boton boton--principal" onClick={generar} disabled={lectura}><Icono nombre="canasta" tam={20} /> Generar la lista de mercado</button>
              : <a className="boton boton--principal" href="#/comida">Seguir eligiendo</a>}
          </div>
        </Tarjeta>
      ) : (
        <>
          <Tarjeta className="revela" style={{ '--i': 1 } as CSSProperties} aria-labelledby="avance">
            <div className="tarjeta__cabeza">
              <div>
                <p className="eyebrow">{mercado.personas} {mercado.personas === 1 ? 'persona' : 'personas'} · {ciclo.dias} días desde el {textoFecha(ciclo.inicio)}</p>
                <h2 id="avance" className="subtitulo">{hechos === items.length ? <>¡Mercado <em>listo</em>!</> : <>En el <em>carrito</em></>}</h2>
                <p className="texto-suave" aria-live="polite">{hechos} de {items.length} productos.</p>
              </div>
              <Anillo valor={hechos} total={items.length} etiqueta="Productos comprados" />
            </div>
            <p className="nota">Cantidades para todo el ciclo, redondeadas hacia arriba a como se compran. Al marcar un producto, entra a la despensa; al cocinar, se descuenta.</p>
          </Tarjeta>

          <Tarjeta className="revela" style={{ '--i': 2 } as CSSProperties} aria-labelledby="faltas">
            <h2 id="faltas" className="subtitulo subtitulo--seccion">¿Se acabó o faltó <em>algo</em>?</h2>
            <p className="texto-suave">{lectura ? 'Avísale a alguien del hogar para que lo anote: el próximo mercado lo suma.' : 'Anótenlo: el próximo mercado lo suma y queda la nota para los siguientes ciclos.'}</p>
            {cambioElMenu && (
              <div className="aviso-linea" role="status">
                <Icono nombre="info" tam={18} />
                <span>Cambiaron platos o personas desde que se generó la lista.</span>
                {!lectura && <button type="button" className="boton boton--borde" onClick={generar}>Actualizar la lista</button>}
              </div>
            )}
            {!lectura && (faltaAlgo ? <FormFaltante /> : <button type="button" className="boton boton--borde" onClick={() => setFaltaAlgo(true)}><Icono nombre="mas" tam={18} /> Anotar algo</button>)}
          </Tarjeta>

          {mercado.secciones.map((s, i) => (
            <section key={s.id} className="tarjeta revela" style={{ '--i': 3 + i } as CSSProperties} aria-labelledby={`sec-${s.id}`}>
              <h2 id={`sec-${s.id}`} className="subtitulo subtitulo--seccion">{s.nombre}</h2>
              <ul className="compras">
                {s.items.map(item => (
                  <Producto key={item.id} item={item} comprado={ciclo.comprados[item.id] !== undefined} lectura={lectura} />
                ))}
              </ul>
            </section>
          ))}

          {mercado.yaHay.length > 0 && (
            <Tarjeta className="revela" aria-labelledby="ya-hay">
              <h2 id="ya-hay" className="subtitulo subtitulo--seccion"><Icono nombre="despensa" tam={20} /> Ya está en la despensa</h2>
              <ul className="ya-hay">
                {mercado.yaHay.map(y => <li key={y.id}><span>{y.nombre}</span><small>piden ≈ {formatoPeso(y.necesita)} · hay {formatoPeso(y.enDespensa)}</small></li>)}
              </ul>
            </Tarjeta>
          )}
        </>
      )}
    </div>
  );
}

function Producto({ item, comprado, lectura }: { item: ItemCiclo; comprado: boolean; lectura: boolean }) {
  const detalle = [
    `Piden ≈ ${formatoPeso(item.necesita)}`,
    item.enDespensa > 0 ? `ya tienen ${formatoPeso(item.enDespensa)}` : null,
    item.extra > 0 ? `+ ${formatoPeso(item.extra)} por lo que faltó` : null,
  ].filter(Boolean).join(' · ');
  return (
    <li>
      <button type="button" className="habito compra" aria-pressed={comprado} disabled={lectura} onClick={() => marcarCompra(item, gramosAlComprar(item), !comprado)}>
        <span className="habito__check"><Icono nombre="check" tam={16} /></span>
        <span className="compra__icono" aria-hidden="true"><Icono nombre={iconoDeIngrediente(item.id, item.categoria)} tam={20} /></span>
        <span className="compra__texto">
          <strong>{item.nombre}</strong>
          <small>{item.necesita > 0 ? detalle : 'Por la nota de un ciclo anterior'}</small>
          {item.porSemana && <small className="compra__semanas">Fresco: compren por semana · {item.porSemana.map((g, i) => `sem. ${i + 1}: ${formatoPeso(g)}`).join(' · ')}</small>}
          {item.notas.map(n => <small key={n} className="compra__nota">{n}</small>)}
        </span>
        <span className="compra__cantidad">{item.compra}{item.unidades && <small>{item.unidades}</small>}</span>
      </button>
    </li>
  );
}
