# Hoja de ruta · BetterTogether

> Documento vivo y único de continuidad. Mantenerlo corto: estado, decisiones, fases y las últimas 5 entradas de bitácora.

## 📍 Checkpoint actual
**19/12/2026 · CP-04a ✅ (base visual, Inicio, Perfil, «Lo comí» y registro de CP-03b), aprobado por Kevin con capturas y publicado.** Último commit: ver `git log`.
- **CP-01 ✅** Base de la app.
- **CP-02 ✅** Recetario, porciones, menú del hogar y mercado con datos USDA: 41 de 44 ingredientes con fuente (arepa y queso campesino quedan por verificar a propósito: producto local sin equivalente fiel).
- **CP-03a ✅** (código) `npm run check` en verde (75 pruebas). Migraciones 0001 a 0004 aplicadas por Kevin (0004 probada en un Postgres local). La prueba de punta a punta en el navegador la hace Kevin al usarla.
- **Supabase creado** (cuenta personal de Kevin, organización «Kevin Garzón · Personal», plan gratis): proyecto `better-together`, región São Paulo (sa-east-1), URL `https://rtwtsihfknjlgxmbzrkd.supabase.co`. Configurado con Data API activa, **sin** acceso automático a tablas nuevas y **con** RLS automática. Sin GitHub conectado. La secreta y la contraseña de la base nunca van al chat ni al repo.
- **Publicación ✅ (18/12)**: repo público `kevingarzn94/bettertogether` (solo `main`; la historia anterior vive en la rama local `historial-privado`, que nunca se sube). GitHub Pages con Actions (`.github/workflows/publicar.yml`: `npm ci`, `npm run check`, build y despliegue en cada push a `main`), sin CNAME ni dominio propio: la dirección sale del dominio de la web personal, que no se tocó. HTTPS obligatorio. Variables del repo: `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (la secreta nunca). Latido de Supabase cada 3 días (`latido.yml`). App instalable (manifiesto, íconos PNG, `apple-touch-icon`; `npm run iconos`). Comprobado en el sitio: celular (WebKit 390 px), iPad (834/1024 px en vertical y horizontal) y escritorio (1440 px): crear cuenta, asistente, hogar automático, invitación por enlace, salir e iniciar sesión.
- **CP-04a ✅ (19/12)** Migración 0005 (`meal_checks`, «Lo comí») aplicada por Kevin. `npm run check` en verde (90 pruebas). Revisado en 390, 834 y 1440 px.
- **Dirección visual v2** definida en `docs/direccion-visual.md` con 16 referentes en `private/referentes/`.

**Siguiente paso:** laboratorio 3D en `#/lab-3d` (plan aprobado: maniquí y animaciones CC0 de Quaternius, prueba de registro, movimiento y anillos 3D; commit aparte). Después CP-04b (Comida y Mercado). Kevin: borrar las cuentas de prueba `bt.prueba.*@example.com` en Supabase → Authentication → Users.

**Nota:** no mezclar con cuentas, proyectos ni memorias de trabajo; antes de trabajar, leer `private/CONTEXTO.md` si existe. No usar conectores de Supabase de los chats: las migraciones se aplican a mano en el SQL Editor del proyecto personal.

## Decisiones
**Tomadas**
- Ruta pública: `kevingarzon.com/bettertogether/` (14/12).
- Proyecto personal efímero: sin memoria persistente en asistentes; la continuidad vive aquí (14/12).
- Mobile-first y totalmente responsive; estilo gráfico basado en la web personal (14/12).
- Primeros usuarios: Kevin y su pareja; luego familia y amigos invitados (14/12).
- Repo propio `bettertogether` en esta carpeta, publicado como sitio de proyecto de GitHub Pages → `kevingarzon.com/bettertogether/`. La web personal no se toca (14/12).
- Stack: Vite + React + TypeScript + PWA + Supabase (proyecto propio, separado del de la web) (14/12).
- Acceso con usuario (correo) y contraseña por persona, para personalizar y hacer seguimiento individual (14/12).
- Nombre: **Better Together** (14/12).
- Identidad: la de kevingarzon.com (blanco, tinta, rosa coral, Georgia cursiva); marca propia solo si el proyecto crece (14/12).
- Se arranca la Fase 1; el entrenamiento queda para la Fase 2 (14/12).
- Las reglas de cálculo de ChatGPT se revisaron y corrigieron en `docs/calculos.md` (14/12).
- Flujo de trabajo: la base se hizo en Claude (chat); el desarrollo sigue en Claude Code desde VS Code con prompts preparados aquí, y en el chat se revisa y se planea el siguiente paso (14/12).
- Movimiento: modelos 3D animados de cada ejercicio para aprender sin miedo, y metas de habilidad por etapas (ejemplo de Kevin: primera dominada sin ayuda) (14/12).
- Comida: menús con cocinas del mundo (colombiana, mexicana, italiana, griega, oriental, peruana, mediterránea, india…), siempre ajustados a la meta de cada persona (14/12).

- Supabase en la cuenta **personal** de Kevin, nunca en una cuenta de trabajo (14/12).
- Contraseñas solo en Supabase Auth, jamás en el navegador; celular como dato del perfil (sin SMS por ahora); recuperación por correo (14/12).
- Bienvenida con datos reales y con fuente; se descarta el mito de los 21 días (66 días en promedio, Lally 2010) (14/12).
- **Hogar compartido** (18/12): Kevin y la pareja ven todo el uno del otro, porque mercado, menú, cocina y entrenamiento son juntos. Un solo menú y un solo mercado; cada uno con su porción según su meta. Técnicamente, cada persona activa «compartir todo» con su pareja (incluida la salud): es consentimiento de cada uno, nunca del administrador, así un familiar invitado después no ve nada privado. Cada quien entra con su propia cuenta.
- CP-03 se parte en **03a** (base, cuentas y capa de datos) y **03b** (registro visual) (18/12).
- Al iniciar sesión por primera vez, cada persona elige «este perfil soy yo» y sube solo el suyo (18/12).
- **Modo oscuro predominante** en toda la app y **acento lima solo en Movimiento**; la identidad coral/tinta/frambuesa se mantiene (18/12). Afecta CP-03b y CP-04.
- **Estructura visual (18/12, Kevin):** menú lateral/navegación en **blanco** y el área de contenido en **negro con un degradado vivo** de fondo (coral/frambuesa, lima en Movimiento) para darle vida; tarjetas en grafito encima. Cada sección (Inicio, Comida, Mercado, Movimiento, Progreso, Perfil) se rediseña como tablero más gráfico e interactivo según `docs/direccion-visual.md` (referentes v3). Antes de programar CP-04 se hace una maqueta visual para revisar.
- **Hogares independientes (18/12):** un hogar es la gente que cocina, come y entrena junta: Kevin y la pareja; o la hermana y el cuñado; o los suegros; o una persona sola. **Cada persona está en un solo hogar.** Al crear la cuenta sin invitación se crea su propio hogar automáticamente; con el enlace de su pareja entra al hogar de ella (si su hogar propio estaba vacío, se borra). Hay dos invitaciones distintas: **«Invitar a mi hogar»** (pareja/convivientes, enlace con código) y **«Recomendar Better Together»** (enlace simple a la bienvenida: esa persona arma su propio hogar). Entre hogares no se comparte nada.
- **Alta de personas nuevas:** enlace → crear cuenta → su propio perfil (asistente) → Inicio. «¿Cuál de estos perfiles eres tú?» es solo la migración del modo de prueba y aparece únicamente si ese navegador tiene perfiles locales. Con cuenta, el «+» de Inicio es «Invitar a mi hogar».
- **Dispositivos (18/12, Kevin):** se usa sobre todo desde el **celular**; también desde el **iPad Pro de la pareja** y los computadores. Orden de diseño y pruebas: celular (navegación inferior flotante, pulgar, áreas seguras) → iPad (vertical y horizontal, táctil, menú como riel de íconos) → escritorio. Instalable en la pantalla de inicio (PWA) desde la publicación.
- **La web personal es intocable (18/12, Kevin):** kevingarzon.com sigue siendo el portafolio de servicios y trabajo. Better Together solo se aloja ahí como sitio de proyecto (`/bettertogether/`) mientras tanto, y la meta es migrarlo a algo totalmente independiente. Nunca se edita, construye ni publica la web personal desde aquí. En el repo `bettertogether`: **sin archivo `CNAME` y sin dominio personalizado en Settings → Pages** (si se pone, le quitaría el dominio a la web). La web no debe tener nunca una carpeta `/bettertogether/`.
- **Publicar antes del rediseño (18/12, Kevin):** en cuanto se cierre CP-03a se publica en `kevingarzon.com/bettertogether/` (repo público `bettertogether`, GitHub Pages con Actions), para que Kevin y la pareja la usen desde el celular. El rediseño (CP-04) se publica por partes encima.
- **Cerrar sesión no deja ver datos (18/12):** al salir se vuelve a la bienvenida; la copia local de un perfil ya subido a una cuenta no se muestra sola en modo de prueba.
- En el chat siempre se entrega el prompt listo para Claude Code de cada paso (18/12).
- La bienvenida muestra **Crear cuenta** (principal) e **Iniciar sesión**; con sesión activa se salta a Inicio. El modo local queda como enlace discreto «Probar sin cuenta» y como respaldo si Supabase no está configurado (18/12).
- **Perfil con trazabilidad** (18/12): con sesión iniciada se editan peso, estatura, actividad, meta y preferencias. Cada peso nuevo es un registro con fecha (`weight_entries`), nunca se sobrescribe; la app muestra la historia, la tendencia (promedio móvil) y recalcula la meta mostrando antes → después para que la persona la acepte. Estatura: valor actual (cambia poco). **Foto de perfil** en Supabase Storage (bucket privado `avatars`, visible solo para el hogar, reducida y sin metadatos de ubicación). **Cerrar sesión** visible en Perfil y en el menú.

**Abiertas**
- Sede del gimnasio donde entrenan (para el equipo disponible en Fase 2).
- Fotos de recetas: banco con licencia (Unsplash/Pexels con crédito) al inicio; propias o generadas después.

## Fases
**Fase 0 · Descubrimiento** — ✅ análisis · ✅ arquitectura · ✅ decisiones · ✅ cálculos corregidos

**Fase 1 · MVP «comer bien esta semana»**
- ✅ **CP-01** Base: estructura, Vite + React + TS, rutas por hash, identidad de la web, navegación móvil/escritorio, órbita 3D, asistente de perfil con cálculos explicados, hábitos diarios, progreso semanal, perfil (editar, ocultar números, exportar, borrar)
- ✅ **CP-02** Recetario semilla (cocinas del mundo, ≤20 min, ingredientes con fuente nutricional), menú semanal rotativo con porciones por persona y cambio de un plato, lista de mercado consolidada (semanal / quincenal / mensual) — modo local, con cifras de USDA FoodData Central
- ✅ **CP-03a** Migración 0001 aplicada el 18/12 (9 tablas con RLS). Hecho en código: cliente `@supabase/supabase-js` con PKCE (`apps/web/src/data/supabase.ts`; `envDir` en la raíz), cuentas con enlace y código de 6 dígitos (crear, entrar, olvidé, nueva contraseña, salir), bienvenida con cuenta y «Probar sin cuenta», capa de datos local ↔ nube con la misma interfaz (`store.ts` + `data/nube.ts` + `data/sesion.ts`), primer inicio («¿Cuál de estos perfiles eres tú?» → hogar), compartir por persona, invitaciones, factor de porción (`libs/core/factor.ts`), peso con historial y tendencia (`libs/core/peso.ts`, Estado v3), foto WebP 512 px sin metadatos. Falta: prueba de punta a punta
- ✅ **CP-03b** (registro visual, hecho dentro de CP-04a el 19/12; la pantalla de hogar ya vive en Perfil) Nuevo registro de `docs/direccion-visual.md` (cuenta, fecha con rueda, silueta y reglas, meta como camino con premio, plan revelado) y pantalla de hogar (invitar, compartir)
- 🟡 **CP-04** (04a ✅ 19/12) Rediseño según la maqueta aprobada (`private/maqueta/`) y `docs/direccion-visual.md`. Se hace en tres partes: **04a** base visual (menú blanco, contenido oscuro con degradado, tokens y componentes) + Inicio + Perfil + registro visual de CP-03b; **04b** Comida y Mercado con fotos con licencia; **04c** Movimiento. Antes: (lienzo cálido, tarjetas bento, medidor de energía, macros, tira de la semana, navegación flotante, escritorio con riel y columna de comidas), fotos de recetas y bienvenida con datos reales
- 🟡 **CP-05** ~~Repo en GitHub y publicación en `kevingarzon.com/bettertogether/`~~ hecho el 18/12 (con PWA básica y latido de Supabase) · correo propio con Resend (dominio comprado en Porkbun: registros DNS) para usar las plantillas con marca ya listas en `supabase/templates/` (confirmar cuenta y recuperar clave, con código de 6 dígitos) y reactivar «Confirm email» · cintura y medidas con tendencia (el peso con historia llega en CP-03a) · check-in semanal · PWA con modo sin conexión

**Fase 2 · Movimiento y hogar**: biblioteca de ejercicios con modelos 3D animados (girar, pausar, cámara lenta, músculos, errores comunes) · metas de habilidad por etapas (primera dominada) · registro de entrenamiento y actividad con dolor antes/durante/después y alertas · biblioteca de ejercicios marcados por profesional · calendario compartido · precios reales y presupuesto · inventario y vencimientos · preparación semanal (batch prep)

**Fase 3 · Coach y motivación**: retos y XP sin culpa · notificaciones · recalibración por tendencias con aprobación · coach con IA (con consentimiento) · exportar/importar · evaluar app Android/iOS o marca propia

## Bitácora (últimas 5)
- **19/12/2026 · CP-04a**: base visual (`libs/ui/styles/tema.css` con tokens y degradado por sección; menú blanco: píldora flotante en el celular, riel de íconos en iPad, menú completo desde 1280 px; componentes `Tarjeta`, `Chip`, `Interruptor`, `Anillo`, `BarraMacro`). Inicio: semana con hábitos reales, anillos de energía entrelazados (sin cifras si la persona no comparte; con una sola persona, anillo pequeño al lado de las barras), macros con «faltan X g» (carbohidratos «aprox.»), comidas de hoy con porción por persona y «Lo comí» (migración 0005 `meal_checks`, cada quien marca lo suyo), hábitos, tarjeta de movimiento y «Mi camino» (hitos del 5 % y premio). Perfil: cabecera con «Ocultar mis números», gráfica de peso con tendencia y «En 4 semanas», «Tu meta se ajusta» en la misma pantalla, «Mis datos» con premio. Registro en 6 pasos: fecha con rueda en el celular o DD/MM/AAAA, silueta y reglas de estatura y peso (0,1 kg), actividad con ejemplos, meta como camino con rango de meses y premio, plan revelado (energía, macros, 25/40/35) y ficha en vivo en escritorio. Ajustes de Kevin en el celular: sin botones flotantes de Perfil y Salir (la inicial en la cabecera de Inicio lleva a Perfil; «Cerrar sesión» solo en Perfil), barra de pasos en una línea, foco al título al cambiar de paso, bienvenida con velo sobre las partículas y «Iniciar sesión». Núcleo nuevo con pruebas: `semana`, `camino`, `restante`, `fecha`. 90 pruebas. `.gitignore` protege `.claude/skills/` (skills solo globales).
- **18/12/2026 · publicación**: repo `bettertogether` creado y publicado en Pages con Actions. Prueba de punta a punta en el sitio (WebKit y Chromium) con cuentas inventadas: todo pasa. Corregido al probar: Perfil y Salir/Entrar flotaban sobre la barra inferior en el celular (el `backdrop-filter` del menú atrapaba los `position: fixed`; desde CP-01), «Crear cuenta» invisible en «Te invitaron» (rosado sobre rosado) y tres objetivos táctiles de menos de 44 px. El iPad vertical (834 px) aún usa la barra inferior: el riel de íconos llega con CP-04a.
- **18/12/2026 · limpieza antes de publicar**: documentos generalizados (la pareja, gimnasio; sin nombres de trabajo ni notas del documento maestro); regla completa en `private/CONTEXTO.md`. La historia anterior queda en la rama local `historial-privado` (nunca se sube); `main` se publica como un solo commit inicial con la autoría de GitHub de Kevin.
- **18/12/2026 · cierre de CP-03a**: «Salir del hogar» en Perfil con confirmación (si es la última persona, el hogar se borra con su menú; si quedan otras, administra la más antigua y se borra lo compartido entre ella y quienes se quedan); siempre queda en un hogar propio nuevo y vacío. Abrir el enlace de invitación del propio hogar dice «Ya estás en este hogar». Migración `20261218000004` (`salir_del_hogar`, `invitacion_es_de_mi_hogar`) escrita **sin aplicar**. 75 pruebas.
- **18/12/2026 · maqueta del rediseño**: lienzo de Claude Design «Better Together · rediseño» (Inicio, Comida, Mercado, Movimiento, Perfil; menú blanco, contenido oscuro con degradado; anillos entrelazados con la energía de la pareja; espacios para fotos; figura de ejercicio con músculos resaltados). Migración `20261218000003` probada en un Postgres local y aplicada por Kevin. Maqueta aprobada como punto de partida; copia en `private/maqueta/`.
- Antes: hogares independientes en código (18/12, migración 0003); CP-03a escrito (18/12); referentes v3 y lugares de entreno (18/12); CP-02 ✅ cierre del 18/12 (catálogo USDA 41/44, búsquedas revisadas con Kevin, script con reintento); retomada del 18/12 (`.env` creado, USDA solo desde el Mac); cierre de sesión del 14/12 (CP-02 revisado en el chat, Supabase personal creado, dirección visual v2); CP-02 revisión (14/12: tope de 3 huevos, fríjol escurrido, tomate en porciones caseras); migración v1 → v2 como función pura con pruebas (14/12); CP-00 (análisis, arquitectura, decisiones y cálculos corregidos), CP-01 (base y ajuste de escritorio: bienvenida en dos columnas, tablero de inicio, figura de dominada) y CP-02 en curso (14/12: script de nutrientes, catálogo, recetario de 24 recetas, porciones, menú y mercado, almacén v2).

## Prompts listos para Claude Code
**CP-03b · Registro visual**: se prepara al cerrar CP-03a.

## Flujo de trabajo con Claude Code
1. Kevin tiene `npm start` corriendo en VS Code (los cambios se ven al guardar).
2. Pega en Claude Code el prompt del checkpoint. Claude Code trabaja, ejecuta `npm run check`, actualiza esta hoja y hace commit.
3. En el chat de Claude (fuera de cualquier proyecto de trabajo) se revisa: `git log`, diff y capturas; se corrige y se prepara el siguiente prompt.
4. Las dependencias de `node_modules` son las del Mac de Kevin: si un asistente trabaja desde otro entorno, debe compilar en una copia aparte y no reinstalar en esta carpeta.

## Cómo retomar (pegar en cualquier asistente)
> Retomemos BetterTogether. Lee AGENTS.md y HOJA_DE_RUTA.md de esta carpeta, contrasta con el código y Git, y continúa desde el checkpoint actual. No uses memoria persistente. Mi solicitud es: […]. Al terminar, actualiza la hoja de ruta.
