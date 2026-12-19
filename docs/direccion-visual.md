# Dirección visual v2 · Better Together (14/12/2026)

Base: comentarios de Kevin sobre CP-01 y 16 referentes en `private/referentes/` (`ref-01…16.jpg`; capturas del estado actual en `actual-01…08.png`). Los referentes se estudian; no se copian interfaces, fotos ni marcas.

## Principios
1. **Mobile-first, pero el escritorio no es un celular estirado.** Nada de columnas angostas con aire vacío ni botones perdidos al fondo de la pantalla.
2. **Modular (bento).** Todo es una tarjeta con una sola idea: número grande, etiqueta corta y una acción.
3. **Flota o se pega.** Barras de acción pegadas abajo (móvil) o junto al contenido (escritorio); encabezado con progreso pegado arriba. Navegación móvil como píldora flotante.
4. **Interactivo antes que formulario.** Reglas deslizables, ruedas, siluetas y gráficos en lugar de campos de texto siempre que se pueda.
5. **Datos reales y con fuente.** Nada de cifras decorativas inventadas.
6. **Identidad de kevingarzon.com.** Blanco, tinta `#151515`, rosa coral `#ff9aa8`, frambuesa `#c2335a`, Georgia en cursiva para la palabra que emociona. Se suman neutros y colores funcionales (abajo).

## Sistema
- **Lienzo:** gris cálido `#f4f3f1` en la app (las tarjetas blancas resaltan, ref-01, ref-04, ref-15). La bienvenida y Movimiento usan el modo oscuro «estudio» (ref-06, ref-10).
- **Tarjetas:** radio 24–28 px, sin borde o con borde `#ececec`, sombra muy suave. Una tarjeta destacada en tinta por pantalla.
- **Números:** muy grandes y pesados (ref-01 «2520», ref-10 «24»), unidad pequeña al lado.
- **Colores funcionales (siempre con texto o ícono, nunca solo color):** proteína = coral `#ff9aa8`; carbohidratos = arena `#e8c98f`; grasas = lavanda `#b9a7f0`; fibra/verduras = salvia `#9cc5a1`; logro = frambuesa.
- **Gráficos:** medidor semicircular para energía (ref-01, ref-04), barras de progreso por macro (ref-01), anillos concéntricos para la semana (ref-15), curva suave con punto activo para tendencias (ref-09).
- **Tira de fechas:** semana horizontal deslizable con el día activo en tinta (ref-01, ref-05).
- **Fotografía:** platos reales, luz natural, fondo neutro, cenital o 45° (ref-02, ref-04). Una foto por receta.
- **Navegación móvil:** píldora flotante con 4 destinos y botón central «+» para registrar (ref-01, ref-05, ref-12). Escritorio: riel lateral delgado de íconos + barra superior con saludo, perfiles y búsqueda (ref-11, ref-16).
- **Movimiento (motion):** entradas escalonadas, números que cuentan, gráficos que se dibujan, reglas con inercia y «snap», confeti discreto al lograr algo. Siempre respetar movimiento reducido.

## Pantallas

### Crear cuenta y perfil (onboarding)
- **Escritorio:** pantalla dividida. Izquierda (oscura): una «ficha» que se arma en vivo con cada respuesta (silueta, edad, meta, plan). Derecha: la pregunta. Botón «Seguir» justo debajo de los campos, no al fondo.
- **Móvil:** encabezado con progreso pegado arriba; barra de acción pegada abajo con «Atrás» y «Seguir».
- **Paso 1 · Cuenta:** correo, celular (prefijo +57 por defecto), contraseña con mostrar/ocultar y medidor de seguridad, nombre y apellido. La contraseña **nunca** se guarda en el navegador: la maneja el servicio de cuentas (Supabase Auth), que también envía el correo de recuperación.
- **Paso 2 · Fecha de nacimiento:** selector propio. Móvil: rueda de tres columnas (día · mes · año) con año inicial alrededor de 1995. Escritorio: campos DD / MM / AAAA que avanzan solos. Muestra en vivo «Tienes 32 años». Nada de calendario mensual para buscar un año de nacimiento.
- **Paso 3 · Cuerpo:** silueta humana (hombre, mujer o neutra según el dato de la ecuación) que crece con una **regla vertical** de estatura; **regla horizontal** deslizable para el peso (ticks cada 0,1 kg, números cada kg). Debajo, IMC como contexto en una barra neutra, sin colores de alarma ni juicio.
- **Paso 4 · Actividad:** tarjetas con ilustración o ícono grande y un ejemplo concreto («caminas 20 minutos para ir al trabajo»).
- **Paso 5 · Meta:** objetivos como tarjetas visuales. Si hay peso objetivo: **un camino**: punto de partida → hitos cada 5 % → meta con trofeo. Rango de fechas estimado a un ritmo sostenible (0,5–1 % del peso por semana), nunca una fecha exacta. Campo «Mi premio cuando lo logre» (texto libre: «un viaje a la playa», «zapatos nuevos») que aparece en el trofeo. Para metas no ligadas al peso (fuerza, cardio, primera dominada), el mismo camino por etapas.
- **Paso 6 · Tu plan:** revelación por partes: medidor de energía que se llena, anillo de macros (proteína/carbos/grasas), reparto del día en desayuno, almuerzo y cena, y «¿De dónde salen?» como explicación paso a paso con la fórmula. Celebración final.

### Inicio (tablero)
- Móvil: saludo + avatar(es) del hogar → tira de la semana → tarjeta grande de energía (medidor) → 3 tarjetas de macros → «Comidas de hoy» con foto, hora y porción → hábitos → mini camino de la meta.
- Escritorio: riel lateral + barra superior; rejilla bento de 3 columnas (energía, macros, meta, hábitos, semana); columna derecha fija «Plan de comidas de hoy» (ref-11).

### Bienvenida (sin perfil)
Reemplazar los adelantos inventados por **datos reales con fuente**, rotando:
- «Un hábito tarda en promedio **66 días** en volverse automático, y fallar un día no lo arruina.» — Lally et al., 2010, *European Journal of Social Psychology*.
- «**7.000 pasos** al día se asocian con un riesgo de muerte 47 % menor que 2.000.» — Ding et al., *The Lancet Public Health*, 2025.
- «Pasar de 2.000 a 4.000 pasos diarios ya trae beneficios.» — mismo estudio.
- «**150 minutos** de actividad moderada a la semana: unos 22 al día.» — OMS, 2020.
- «Cualquier movimiento cuenta: algo es mejor que nada.» — OMS, 2020.
- «Fuerza **2 días por semana** para los principales grupos musculares.» — OMS, 2020.
Cada tarjeta lleva su fuente en pequeño. No usar el mito de los 21 días.

### Movimiento (fase 2)
Modo oscuro estudio (ref-10): figura 3D maniquí neutra en escena, número gigante del tiempo o repeticiones, «Pausa» y «Siguiente». Opción técnica: maniquí GLTF con animaciones (por ejemplo de Mixamo, revisar licencia) en Three.js, con controles para girar, pausar y cámara lenta.

## Fotos de recetas
Opción inicial: fotos de bancos con licencia de uso (Unsplash o Pexels), guardando autor y enlace en los datos de cada receta. A futuro, fotos propias o generadas con un estilo único.

## Referentes v3 · Pinterest (18/12/2026)
Enviados por Kevin. Solo enlaces (las imágenes no se descargan: son de terceros). Se estudian patrones, no se copian.

| # | Enlace | Qué tomar |
|---|---|---|
| p1 | pinterest.com/pin/266064290483300219 | Tablero de nutrición claro: meta diaria con anillo %, macros en 4 mini tarjetas, accesos rápidos (recetas, plan, progreso), plan de comidas con foto + kcal + «+», dona de macros con leyenda |
| p2 | pinterest.com/pin/953355814879708753 | Tira de semana + medidor semicircular «comido · restante · quemado»; chips de macros con «x / meta»; ficha de receta con foto grande, fila de macros y selector de cantidad/porción; tarjeta de racha con foto |
| p3 | pinterest.com/pin/4604789994148601152 | Bento: anillo «kcal restantes» + barras de macros en tarjeta oscura; tarjeta de agua con vasos; «Plan de hoy» con fotos; selector de hora en píldoras |
| p4 | pinterest.com/pin/924082417308456090 | Modo oscuro: tira de semana con días cumplidos marcados, anillo segmentado por macros, tarjetas de racha (entreno / nutrición) |
| p5 | pinterest.com/pin/1051449844336498095 | Foto del plato con etiquetas flotantes por ingrediente (idea de Fase 3; nunca prometer precisión) |
| p6 | pinterest.com/pin/709105903876846829 | Sistema completo de comida saludable: categorías con foto, logros con insignias, progreso semanal |
| p7 | pinterest.com/pin/606086062350319501 | Cabecera de color con medidor grande y «g restantes» por macro; comidas del día en tarjetas con foto |
| p8 | pinterest.com/pin/723812971452411997 | Entrenamiento: número gigante, figura 3D en escena oscura, barra de progreso segmentada arriba, «Pausa / Siguiente» (confirma ref-10) |
| p9 | pinterest.com/pin/712061391117555304 | Biblioteca con filtros en píldoras, «Prepárate» a pantalla completa, felicitación al terminar, anillos de actividad |
| p10 | pinterest.com/pin/1083819466614265640 | Biblioteca de ejercicios por grupo muscular; entreno en vivo con temporizador de descanso, series/reps y lista de ejercicios que se van marcando |
| p11 | pinterest.com/pin/223139356536294674 | Plan del día como tarjeta héroe con foto; reserva por día y hora (calendario de entreno juntos) |
| p12 | pinterest.com/pin/285204588900242352 | Escritorio oscuro tipo bento: riel lateral, anillos de actividad, dona de macros, racha semanal, próximos entrenos |

**Patrones que se adoptan:** medidor «comido · restante» (más útil que «consumido»), macros como «faltan X g», tira de semana con días cumplidos, comidas con foto + hora + porción + «+», agua con vasos, racha sin culpa, biblioteca con filtros en píldoras, entreno en vivo (temporizador, series, lista que se marca), barra de progreso segmentada.
**Para la pareja:** en Inicio, dos medidores lado a lado o un selector de persona; el plan de comidas es uno con la porción de cada uno; «Hoy entrenamos juntos» como tarjeta héroe.
**Color (decidido 18/12):** se mantiene la identidad de kevingarzon.com (coral, tinta, frambuesa). **Movimiento lleva un acento lima** en modo oscuro. **El modo oscuro pasa a ser el predominante en toda la app** (resalta más y es más cómodo); el claro queda como alternativa. Esto reemplaza el «lienzo gris cálido» de la sección Sistema: tarjetas en grafito sobre fondo casi negro, una tarjeta destacada en coral por pantalla, colores funcionales de macros revisados para contraste AA sobre oscuro.

## Lugares de entrenamiento (Fase 2)
Kevin y la pareja entrenan en un **gimnasio** y en **la calle**. La biblioteca de ejercicios se etiqueta por lugar y equipo:
- Gimnasio: cardio, máquinas guiadas (musculación), peso libre (mancuernas, barras, bancos), zona funcional. El equipo exacto varía por sede: registrar la sede que usan y confirmar en persona.
- Calle/parque: peso corporal, barras de parque (dominadas, paralelas), bancas, escaleras, caminata y trote.
Sin rutinas para condiciones de salud: los ejercicios marcados por un profesional mandan (AGENTS.md).

## Dispositivos (18/12/2026)
Uso principal: celular. Luego iPad Pro (la pareja) y computadores.
- **Celular (< 768 px):** navegación inferior flotante con 4 destinos y «+» central; acciones al alcance del pulgar; respetar áreas seguras (`env(safe-area-inset-*)`); objetivos táctiles ≥ 44 px; nada depende de pasar el cursor.
- **iPad (768–1366 px, vertical y horizontal):** menú como riel de íconos blanco a la izquierda; rejilla de 2 columnas; mismo tamaño táctil que el celular.
- **Escritorio (≥ 1280 px):** menú blanco completo y rejilla bento de 3 columnas, como la maqueta.
- Probar siempre en este orden: celular → iPad → escritorio.
