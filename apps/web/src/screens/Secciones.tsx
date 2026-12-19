import type { CSSProperties, ReactNode } from 'react';

function Pronto({ eyebrow, titulo, lead, pasos, children, fase }: {
  eyebrow: string; titulo: ReactNode; lead: string; pasos: string[]; children?: ReactNode; fase: string;
}) {
  return (
    <div className="contenido contenido--pagina">
      <header className="pagina-cabeza revela">
        <p className="eyebrow">{eyebrow} <span className="etiqueta">{fase}</span></p>
        <h1 className="titulo">{titulo}</h1>
        <p className="lead">{lead}</p>
      </header>
      {children}
      <section className="tarjeta tarjeta--ancha revela" style={{ '--i': 3 } as CSSProperties} aria-label="Cómo va a funcionar">
        <h2 className="subtitulo">Así va a <em>funcionar</em></h2>
        <ol className="pasos">{pasos.map(p => <li key={p}>{p}</li>)}</ol>
      </section>
    </div>
  );
}

export function Movimiento() {
  return (
    <Pronto fase="Fase 2" eyebrow="Movimiento"
      titulo={<>Ver cómo se hace, <em>antes</em> de hacerlo</>}
      lead="Cada ejercicio con un modelo 3D animado que puedes girar, pausar y ver en cámara lenta: qué se mueve, cómo se hace y qué evitar. Sin miedo a no saber en el gimnasio."
      pasos={[
        'Biblioteca de ejercicios con modelo 3D, músculos que trabajan y errores comunes.',
        'Metas de habilidad por etapas, como tu primera dominada sin ayuda: cada etapa se desbloquea al dominar la anterior.',
        'Cada persona marca ejercicios como aprobados por su profesional, restringidos o no tolerados.',
        'Registro rápido de series, repeticiones y carga, más dolor antes, durante y después.',
        'Si aparece dolor irradiado, hormigueo o debilidad: se detiene la sesión y se registra. Nunca se premia entrenar con dolor.',
      ]}>
      <section className="tarjeta tarjeta--oscura revela" style={{ '--i': 1 } as CSSProperties}>
        <Figura />
        <h2 className="subtitulo">Seguro <em>primero</em></h2>
        <p>Better Together no crea rutinas clínicas ni de rehabilitación. Las rutinas se arman con ejercicios que su fisioterapeuta o profesional haya aprobado.</p>
      </section>
      <section className="tarjeta revela" style={{ '--i': 2 } as CSSProperties} aria-labelledby="dominada">
        <p className="eyebrow">Meta de habilidad · ejemplo</p>
        <h2 id="dominada" className="subtitulo">Mi primera dominada <em>sin ayuda</em></h2>
        <ol className="escalera">
          {['Colgarse con agarre firme', 'Activar escápulas colgado', 'Remo invertido', 'Dominada con banda', 'Bajada lenta (negativa)', '¡Primera dominada!'].map((e, i) => (
            <li key={e} className={i === 0 ? 'is-actual' : ''}><span>{i + 1}</span>{e}</li>
          ))}
        </ol>
        <p className="nota">Cada etapa se valida con tu profesional antes de empezar, sobre todo si tienes molestias de espalda.</p>
      </section>
    </Pronto>
  );
}

/** Adelanto de la biblioteca 3D: figura de líneas haciendo una dominada en bucle (SVG, sin dependencias). */
function Figura() {
  return (
    <svg className="muneco" viewBox="0 0 160 150" role="img" aria-label="Animación de ejemplo: una dominada">
      <line x1="30" y1="14" x2="130" y2="14" className="muneco__barra" />
      <g className="muneco__brazos"><path d="M62 14 L68 40 M98 14 L92 40" /></g>
      <g className="muneco__cuerpo">
        <circle cx="80" cy="29" r="8" />
        <path d="M68 40 L92 40 M80 40 L80 80 M80 80 L74 108 L78 132 M80 80 L86 108 L82 132" />
      </g>
    </svg>
  );
}
