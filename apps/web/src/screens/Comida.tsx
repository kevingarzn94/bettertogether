import { useMemo, useState, type CSSProperties } from 'react';
import { evitarDelHogar, guardarMenu, metaParaPorcion, useEstado, type Perfil } from '../data/store';
import { COCINAS, COMIDAS, ingrediente, type Cocina, type Comida as TComida, type Receta } from '@core/recetas.ts';
import { RECETAS } from '@core/recetario.ts';
import { DIAS, cambiarPlato, generarMenu, nuevaSemilla } from '@core/menu.ts';
import { gramosVisibles, porcion } from '@core/porciones.ts';

const recetaPorId = new Map(RECETAS.map(r => [r.id, r]));
const nombreCocina = (c: Cocina) => COCINAS.find(x => x.id === c)?.nombre ?? c;
const hoyIndice = () => (new Date().getDay() + 6) % 7;
const mismos = (a: string[], b: string[]) => a.length === b.length && a.every(x => b.includes(x));

export function Comida() {
  const { perfiles, menu } = useEstado();
  const evitar = useMemo(() => evitarDelHogar(perfiles), [perfiles]);
  const [cocinas, setCocinas] = useState<Cocina[]>(menu?.cocinas.length ? menu.cocinas : COCINAS.map(c => c.id));
  const [dia, setDia] = useState(hoyIndice);
  const [abierta, setAbierta] = useState<TComida | null>(null);

  const generar = () => {
    guardarMenu(generarMenu({ semilla: nuevaSemilla(), cocinas, evitar }), true);
    setAbierta(null);
  };
  const alternarCocina = (c: Cocina) =>
    setCocinas(lista => (lista.includes(c) ? (lista.length > 1 ? lista.filter(x => x !== c) : lista) : [...lista, c]));

  const desactualizado = menu && (!mismos(menu.evitar, evitar) || !mismos(menu.cocinas, cocinas));

  return (
    <div className="contenido contenido--pagina contenido--comida">
      <header className="pagina-cabeza revela">
        <p className="eyebrow">Comida · menú del hogar</p>
        <h1 className="titulo">Comer rico, sin repetir <em>siempre</em> lo mismo</h1>
        <p className="lead">Un menú para toda la casa, con la porción de cada persona en cada plato. Cocinas del mundo, máximo 20 minutos.</p>
      </header>

      <section className="tarjeta tarjeta--ancha revela" style={{ '--i': 1 } as CSSProperties} aria-labelledby="filtro">
        <div className="tarjeta__cabeza">
          <div>
            <h2 id="filtro" className="subtitulo">¿Qué les <em>provoca</em>?</h2>
            <p className="texto-suave">Elijan las cocinas de la semana. Ninguna comida del día repite cocina.</p>
          </div>
        </div>
        <div className="chips" role="group" aria-label="Cocinas del menú">
          {COCINAS.map(c => (
            <button key={c.id} type="button" className="chip chip--boton" aria-pressed={cocinas.includes(c.id)} onClick={() => alternarCocina(c.id)}>{c.nombre}</button>
          ))}
        </div>
        {evitar.length > 0 && (
          <p className="nota">Se evitan recetas con: {evitar.map(id => ingrediente(id).nombre.toLowerCase()).join(', ')} (de «Lo que no como»).</p>
        )}
        <div className="acciones">
          <button type="button" className="boton boton--principal" onClick={generar}>{menu ? 'Generar otro menú' : 'Generar el menú de la semana'}</button>
          {desactualizado && <span className="texto-suave" role="status">Cambiaron los filtros: genera de nuevo para aplicarlos.</span>}
        </div>
      </section>

      {!menu ? (
        <section className="tarjeta tarjeta--ancha vacio revela" style={{ '--i': 2 } as CSSProperties}>
          <p className="eyebrow">Aún sin menú</p>
          <p className="texto-suave">Generen el primero: 7 días, 3 comidas, y la lista de mercado se arma sola.</p>
        </section>
      ) : (
        <section className="menu tarjeta--ancha revela" style={{ '--i': 2 } as CSSProperties} aria-labelledby="semana-menu">
          <h2 id="semana-menu" className="sr">Menú de la semana</h2>
          <div className="dias" role="tablist" aria-label="Día de la semana">
            {DIAS.map((d, i) => (
              <button key={d} type="button" role="tab" id={`dia-${i}`} aria-selected={i === dia} aria-controls="panel-dia" className="dia"
                onClick={() => { setDia(i); setAbierta(null); }}>
                <span>{d.slice(0, 3)}</span>{i === hoyIndice() && <small>hoy</small>}
              </button>
            ))}
          </div>
          <div id="panel-dia" role="tabpanel" aria-labelledby={`dia-${dia}`} className="platos" key={dia}>
            {COMIDAS.map(({ id, nombre }, i) => {
              const rid = menu.dias[dia]?.[id];
              const receta = rid ? recetaPorId.get(rid) : undefined;
              return (
                <article key={`${id}-${rid}`} className={`plato-tarjeta revela${abierta === id ? ' is-abierta' : ''}`} style={{ '--i': i } as CSSProperties}>
                  <p className="eyebrow">{nombre}</p>
                  {!receta ? <p className="texto-suave">Sin opción con estos filtros.</p> : (
                    <>
                      <h3 className="plato-tarjeta__nombre">{receta.nombre}</h3>
                      <p className="plato-tarjeta__meta"><span className="etiqueta">{nombreCocina(receta.cocina)}</span> {receta.minutos} min</p>
                      <div className="acciones">
                        <button type="button" className="boton boton--borde" aria-expanded={abierta === id} aria-controls={`receta-${id}`}
                          onClick={() => setAbierta(abierta === id ? null : id)}>{abierta === id ? 'Cerrar receta' : 'Ver receta'}</button>
                        <button type="button" className="boton boton--fantasma"
                          onClick={() => guardarMenu(cambiarPlato(menu, dia, id, RECETAS, evitar))}>Cambiar plato</button>
                      </div>
                      {abierta === id && <DetalleReceta id={`receta-${id}`} receta={receta} perfiles={perfiles} evitar={evitar} />}
                    </>
                  )}
                </article>
              );
            })}
          </div>
          <p className="nota">Valores nutricionales: USDA FoodData Central. Los productos locales sin dato fiel se marcan «valor por verificar».</p>
        </section>
      )}
    </div>
  );
}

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
    </div>
  );
}
