# Hoja de ruta · BetterTogether

> Documento vivo y único de continuidad. Mantenerlo corto: estado, decisiones, fases y las últimas 5 entradas de bitácora.

## 📍 Checkpoint actual
**24/12/2026 · CP-04b (comida y mercado por ciclos) con fotos en 27 de 47 platos, prueba real contra Supabase ✅ y publicación autorizada por Kevin el 24/12.** CP-04a.2 publicado el 19/12. Último commit: ver `git log`. Para retomar, leer primero «Dónde quedamos» aquí abajo.
- **CP-01 ✅** Base de la app.
- **CP-02 ✅** Recetario, porciones, menú del hogar y mercado con datos USDA: 41 de 44 ingredientes con fuente (arepa y queso campesino quedan por verificar a propósito: producto local sin equivalente fiel).
- **CP-03a ✅** (código) `npm run check` en verde (75 pruebas). Migraciones 0001 a 0004 aplicadas por Kevin (0004 probada en un Postgres local). La prueba de punta a punta en el navegador la hace Kevin al usarla.
- **Supabase creado** (cuenta personal de Kevin, organización «Kevin Garzón · Personal», plan gratis): proyecto `better-together`, región São Paulo (sa-east-1), URL `https://rtwtsihfknjlgxmbzrkd.supabase.co`. Configurado con Data API activa, **sin** acceso automático a tablas nuevas y **con** RLS automática. Sin GitHub conectado. La secreta y la contraseña de la base nunca van al chat ni al repo.
- **Publicación ✅ (18/12)**: repo público `kevingarzn94/bettertogether` (solo `main`; la historia anterior vive en la rama local `historial-privado`, que nunca se sube). GitHub Pages con Actions (`.github/workflows/publicar.yml`: `npm ci`, `npm run check`, build y despliegue en cada push a `main`), sin CNAME ni dominio propio: la dirección sale del dominio de la web personal, que no se tocó. HTTPS obligatorio. Variables del repo: `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (la secreta nunca). Latido de Supabase dos veces al día (`latido.yml`). App instalable (manifiesto, íconos PNG, `apple-touch-icon`; `npm run iconos`). Comprobado en el sitio: celular (WebKit 390 px), iPad (834/1024 px en vertical y horizontal) y escritorio (1440 px): crear cuenta, asistente, hogar automático, invitación por enlace, salir e iniciar sesión.
- **CP-04a ✅ (19/12)** Migración 0005 (`meal_checks`, «Lo comí») aplicada por Kevin. `npm run check` en verde (90 pruebas). Revisado en 390, 834 y 1440 px.
- **CP-04a.2 ✅ publicado (19/12)** Laboratorio que no carga en el iPhone, maniquíes realistas para elegir (4 lado a lado), selector temporal de anillos plano/3D en Inicio, franja del fondo, contraste de la bienvenida, aire en Inicio y Perfil, foto de perfil en Safari (JPEG) e íconos de una sola familia (Tabler). Detalle en la bitácora.
- **CP-04b 🟡 (19/12)** Ciclos de 7, 15 o 30 días, mercado del ciclo, despensa, faltantes, 47 recetas y unidades aproximadas USDA. Migración 0006 aprobada en el chat y aplicada por Kevin. Detalle en «Dónde quedamos» y en la bitácora.
- **Dirección visual v2** definida en `docs/direccion-visual.md` con 16 referentes en `private/referentes/`.

**Siguiente paso:** publicar los aros sin tapar texto y las celebraciones 3D (en local, falta autorización de Kevin). Después, los maniquíes.

## 📌 Dónde quedamos (19/12, 2:30 a. m.)
**Publicado:** CP-04a.2, en https://kevingarzon.com/bettertogether/. Incluye el laboratorio con 4 maniquíes para elegir, el selector temporal de anillos plano/3D en Inicio, los arreglos visuales, la foto de perfil en JPEG para Safari y los íconos Tabler. Se comprobó que kevingarzon.com quedó igual antes y después (200 · 46.944 bytes · sha256 431b14dcf7e8719a…).

**CP-04b: lo que incluye.** `npm run check` en verde, con 108 pruebas.
- **Supabase**: migración `supabase/migrations/20261219000006_ciclos_comida.sql`, que crea 6 tablas: `meal_cycles`, `cycle_meals`, `cycle_purchases`, `cooked_dishes`, `pantry_items` y `missing_items`. Comprar, cocinar, deshacer, anotar faltantes y empezar ciclo se hacen con funciones (`empezar_ciclo`, `marcar_compra`, `cocinar_plato`, `deshacer_cocinado`, `agregar_faltante`). La RLS es la del hogar: los invitados solo leen y `anon` no tiene permisos. Es aditiva: no toca `meal_plans` ni `meal_checks`. Escenarios con 4 personas en `supabase/pruebas/20261219000006_ciclos.sql` (60 comprobaciones; terminan en ROLLBACK); pasaron en un Postgres local (PGlite, corrido desde una carpeta temporal). **Claude la revisó en el chat y la aprobó; Kevin ya la aplicó en producción (6 tablas con RLS verificadas el 19/12).**
- **Núcleo**: `libs/core/ciclo.ts`, con sus pruebas: ciclo, opciones por día, completar, mercado del ciclo con despensa y faltantes, unidades aproximadas, cocinar y deshacer. El almacén local pasa a la versión 4 (`ciclo`, `despensa`, `faltantes`) y migra desde la v3. `nube.ts` lee y escribe los ciclos.
- **Pantallas**:
  - Comida: empezar el ciclo (días, fecha, «usar el menú de la semana»), armar día por día con «X de N días listos», «Completar lo que falta», y en curso las pestañas Hoy / Todo el ciclo / Despensa, con «Marcar como cocinado» y «Deshacer».
  - Mercado: la lista del ciclo con ícono, unidades aproximadas, frescos por semana y «Ya está en la despensa», más el formulario «¿Se acabó o faltó algo?».
  - Inicio: muestra el menú de hoy del ciclo.
  - Modo local (sin cuenta): funciona igual y guarda en el navegador.
  - Comida y Mercado se cargan aparte, para no pasar el límite del paquete.
- **Contenido**:
  - Recetario de 47 recetas: 16 desayunos, 16 almuerzos y 15 cenas.
  - Proteínas nuevas: salmón, cerdo magro, muslo y contramuslo, con nutrientes de USDA vía `npm run nutrientes`.
  - Unidades aproximadas tomadas de las foodPortions de USDA: las porciones completas quedan como referencia en `libs/core/datos/porciones-usda.json` y en `nutrientes.json` solo la que se usa. Ajo, pepino, tortilla y arepa se muestran solo en gramos.
  - 73 íconos Tabler.
  - Fórmulas documentadas en `docs/calculos.md`.
- **Probado** en modo local, de punta a punta: empezar → armar → completar → mercado → comprar → cocinar → faltante → terminar → ciclo nuevo con el faltante sumado. Se probó en WebKit a 390 px (perfil iPhone 15 Pro) y en Chromium a 1440 px: sin errores de consola ni desbordes. Capturas preliminares en `private/capturas-04b/`.

**CP-04b: cierre.**
1. **Fotos de los platos ✅ (24/12)**: 27 de 47, revisadas una por una y con la licencia confirmada en su página. Créditos, descartes y los 20 platos sin foto en `docs/creditos-fotos.md`; esos muestran su ícono.
   - Se descartaron 8 de las 31 candidatas porque no eran el plato (camarón, chorizo, jamón, pescado entero…). Se sumaron 4 de Wikimedia Commons.
   - La búsqueda de Commons estaba saturada y varios platos quedaron sin buscar. Se puede reintentar sin bloquear la publicación.
   - **Envato no se usa aquí**: el conector es de la cuenta de trabajo y el repo es público (las fotos quedarían como archivos sueltos).
2. **Prueba con sesión real contra Supabase ✅ (24/12)**, con 4 cuentas inventadas:
   - Base: 18 de 18. Compras, cocinado y deshacer a la vez cuentan una sola vez; la despensa no baja de cero; el invitado solo lee; una persona ajena y alguien sin sesión no leen ni escriben.
   - Pantallas: 9 de 9, con tres sesiones (WebKit 390 px y Chromium 1440 px). Se corrigió el texto «Anótenlo» que veía el invitado sin poder anotar.
   - Guiones en `private/pruebas-nube/`. Los hogares de prueba se borraron; Kevin borró las cuentas `bt.prueba.*`.
   - **Pausa de Supabase**: el proyecto estaba pausado por poca actividad y Kevin lo restauró. Su documentación dice que suele bastar con unas pocas consultas al día durante la semana; `latido.yml` hacía una cada 3 días y ahora hace 3 consultas dos veces al día (baja el riesgo; solo Pro garantiza que no se pause). Tampoco hay copias de seguridad en el panel.
3. **Capturas con fotos ✅ (24/12)**: Comida a 390 px (WebKit) y 1440 px (Chromium), sin errores ni desbordes, en `private/capturas-04b/`. Publicación autorizada por Kevin.
- Pendiente no urgente (tanto en SQL como en local): si se cocina un plato, luego se desmarca la compra de un ingrediente y después se deshace el plato, ese ingrediente puede volver a la despensa sin estar comprado.
- No hecho, a propósito: subir a una cuenta un ciclo armado en modo local. El menú semanal anterior sí puede sembrar el primer ciclo.

**Decisiones pendientes de Kevin** (en el iPhone):
- Maniquí (Kevin lo probó el 19/12, 2:40 a. m.): le gusta **MakeHuman**, pero **la ropa pintada se ve mal**; también le sirve **Blender Studio**. **Descartados**: el Mannequin «robot» de Quaternius y el «Superhero», porque no se ven reales. Siguiente paso: mejorar la ropa de MakeHuman (o probarlo sin ropa pintada, con un material neutro de cuerpo completo) y comparar contra Blender Studio con esqueleto. Opciones y licencias en `docs/creditos-3d.md`; no se compró nada.
- Anillos (decidido por Kevin el 24/12): **planos** en Inicio todos los días, con la cifra adentro; **3D para celebrar** tres momentos: día completo (todas las personas que se ven marcaron sus 3 comidas), ciclo terminado (cerrado desde su último día) e hito propio de «Mi camino». Una sola vez por logro y dispositivo (`libs/core/celebraciones.ts`, `Celebraciones.tsx`). Se celebra completar comidas, nunca calorías. El comparador ya no está.
- Si la foto de perfil sube bien en el iPhone.

**Pendientes de Kevin, sin apuro:**
- Probar «Olvidé mi contraseña».
- Invitar a la pareja de Kevin (al final).

**Siguiente checkpoint después de CP-04b:** CP-04c · Movimiento con rutinas, ya especificado en Fases.

**Forma de trabajo:**
- Claude en el chat revisa, prueba las migraciones en un Postgres local antes de aplicarlas y escribe los prompts.
- Claude Code ejecuta.
- Kevin aplica las migraciones a mano en el SQL Editor (nunca con conectores) y autoriza cada publicación.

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
- 🟡 **CP-04b · Comida y mercado por ciclos** (decidido por Kevin el 19/12; implementado y publicado el 24/12; 27 platos con foto; ver «Dónde quedamos»):
  - Primero se elige para cuántos días es el ciclo: 7, 15 o 30.
  - Luego, día por día, se eligen las 3 comidas entre varias opciones, hasta completar el ciclo.
  - Con el ciclo completo se genera la lista de mercado de esos días.
  - Cada día se ve el menú del día para cocinar. Al marcar un plato como hecho, la app sabe qué menús se hicieron y qué ingredientes van quedando.
  - Si algo se acaba antes o faltó, se agrega en la app y se tiene en cuenta en los siguientes ciclos.
  - Al terminar, ciclo nuevo: días, menús, mercado.
  - Cada comida con foto del plato (con licencia y crédito).
  - En el mercado, cada ingrediente con ícono (Tabler, ya hay carne, pescado, huevo, verduras, frutas, lácteos y granos) o foto. Lo que se cuenta muestra también unidades aproximadas («500 g de tomate · 3 a 4 tomates»).
  - Más proteínas con datos USDA reales: pescado (tilapia, atún en lata, salmón), cerdo magro y otras partes del pollo (muslo, contramuslo).
- ⏳ **CP-04c · Movimiento con rutinas** (decidido por Kevin el 19/12, sin implementar):
  - Cada persona elige cuántos días de los 7 entrena.
  - Según eso y sus datos se arma una división semanal (p. ej. pierna y abdomen, pecho y bíceps, espalda y tríceps) que rota para no repetir lo mismo.
  - El día del entreno la persona dice dónde está (gimnasio o calle) y cuánto tiempo tiene, y la rutina del día se ajusta.
  - Siempre incluye cardio: tipo, duración y orden respecto a la fuerza.
  - Cada ejercicio muestra series y repeticiones, se marca como hecho y pasa al siguiente. Se pueden cambiar ejercicios.
  - **Rutina inicial por persona** (Kevin, 24/12): parte de su nivel, sus logros y su meta.
  - **Variación cada 4 semanas** (Kevin, 24/12): cambios pequeños, no totales. Propuesta: conservar los ejercicios principales para poder medir el progreso y alternar algunos accesorios, agarres o rangos de repeticiones. Documentar la fuente en `docs/` antes de implementarlo.
  - **Condiciones médicas** (Kevin, 24/12): se tienen en cuenta solo para excluir ejercicios o pedir el visto bueno de un profesional, nunca para prescribir.
  - Las metas de habilidad (como la primera dominada) dejan de verse para todos: son opcionales y cada persona las activa.
  - Seguridad: rutinas generales basadas en guías públicas, con las fuentes citadas en `docs/`. Se respetan los ejercicios marcados como restringidos o no tolerados. Si aparece dolor irradiado, hormigueo o debilidad, se detiene la sesión. No se adaptan rutinas a condiciones de salud.
- 🟡 **CP-05** ~~Repo en GitHub y publicación en `kevingarzon.com/bettertogether/`~~ hecho el 18/12 (con PWA básica y latido de Supabase) · correo propio con Resend (dominio comprado en Porkbun: registros DNS) para usar las plantillas con marca ya listas en `supabase/templates/` (confirmar cuenta y recuperar clave, con código de 6 dígitos) y reactivar «Confirm email» · cintura y medidas con tendencia (el peso con historia llega en CP-03a) · check-in semanal · PWA con modo sin conexión

**Fase 2 · Movimiento y hogar**: biblioteca de ejercicios con modelos 3D animados (girar, pausar, cámara lenta, músculos, errores comunes). **Pendiente de animaciones** (la Universal Animation Library gratuita no las trae; ver `docs/creditos-3d.md`): sentadilla con repeticiones, estocada, peso muerto, puente de glúteo, flexiones, plancha, dominadas, remo, abdominales y ejercicios de piso, estiramientos, movilidad y calentamiento, bicicleta, escaleras y saltar lazo; antes de animarlas, revisar la versión Pro y la Universal Animation Library 2 (CC0) por si alguna viene ahí · metas de habilidad por etapas (primera dominada) · registro de entrenamiento y actividad con dolor antes/durante/después y alertas · biblioteca de ejercicios marcados por profesional · calendario compartido · precios reales y presupuesto · inventario y vencimientos · preparación semanal (batch prep)

**Fase 3 · Coach y motivación**: retos y XP sin culpa · notificaciones · recalibración por tendencias con aprobación · coach con IA (con consentimiento) · exportar/importar · evaluar app Android/iOS o marca propia

## Bitácora (últimas 5)
- **24/12/2026 · aros y celebraciones** (local, sin publicar): los aros de partículas tienen espacio propio y nunca pasan por detrás del texto (13 tamaños, de 320 a 1920 px, también acostado); en Inicio van sin aros en el celular. Celebraciones 3D en los tres momentos.
- **24/12/2026 · fotos de CP-04b**: 27 platos con foto y crédito (`fotos-platos.ts`, `docs/creditos-fotos.md`), revisadas en 390 y 1440 px. Supabase restaurado tras una pausa y prueba real superada (18/18 en la base, 9/9 en pantallas). Ideas de Kevin para las rutinas anotadas en CP-04c.
- **19/12/2026 · CP-04b** (publicado el 24/12):
  - Migración 0006 de ciclos, aprobada en el chat y aplicada por Kevin. Escenarios en `supabase/pruebas/`.
  - Núcleo `ciclo.ts` y almacén v4.
  - Pantallas Comida, Mercado e Inicio por ciclos, con modo local igual.
  - 47 recetas, proteínas nuevas y unidades aproximadas USDA (porciones aparte en `porciones-usda.json` para no inflar el paquete).
  - 73 íconos Tabler.
  - Comida y Mercado se cargan aparte (paquete principal: 668 KB).
  - Al probar se corrigió: en el celular la cantidad del mercado apretaba el nombre (ahora va debajo), y el foco se perdía al elegir un plato y al marcar «cocinado».
  - Fotos a medias: ver «Dónde quedamos».
- **19/12/2026 · CP-04a.2** (publicado el 19/12): (1) **laboratorio en el iPhone**: no se reprodujo en WebKit, así que se blindó: cada escena crea su WebGL solo cerca de la pantalla y lo suelta al alejarse (máx. 2 a la vez), 1,5× en pantallas 3×, aviso si el sistema quita el contexto, tiempo límite de carga, imagen fija con «qué pasó» y «Intentar de nuevo» si algo falla, y aviso con «Recargar» si la pantalla no llega (caché vieja). (2) **maniquíes realistas**: MakeHuman (MPFB, CC0, con las animaciones de Quaternius redirigidas y formas de peso), Blender Studio (CC0, sin esqueleto) y el Mannequin de Quaternius, junto al actual; Blender y MPFB corrieron desde una carpeta temporal. (3) Selector temporal «Anillos: plano / 3D» en Inicio, recordado en el navegador. (4) La franja era el tercer brillo del fondo pegado al borde inferior y el margen del menú en pantallas sin menú; contraste de la bienvenida en el celular; aire bajo «Invitar a mi hogar»; Mis datos con ícono por dato. (5) Foto en Safari: WebP→JPEG, HEIC por `<img>`, vista previa, carga y mensajes claros. (6) Íconos: Tabler (MIT) en toda la app; Phosphor no tiene carne, leche, manzana ni pollo.
- **19/12/2026 · laboratorio 3D, publicado** (`#/lab-3d`, sin enlace en el menú): maniquí de Universal Base Characters y 3 animaciones de Universal Animation Library (Quaternius, CC0; fuente, licencia e inventario de ejercicios en `docs/creditos-3d.md`). Los modelos gratuitos son «Superhero» (más marcados que un maniquí neutro; los «Regular» son de pago). Mismo esqueleto (65 huesos): se juntaron sin redirigir (decisión aprobada por Kevin), con rotaciones de todos los huesos y traslación solo de root y pelvis porque las proporciones difieren. Pruebas: registro (estatura escala el cuerpo, peso ensancha el contorno con tope), movimiento (Reposo, Caminar, Celebrar; girar con el dedo, pausa, 0,5×) y anillos 3D con luz, sombra y niebla. Modelos con meshopt: 151 y 153 KB. Three.js partido en `three` (núcleo, también de la órbita) y `three-extras` (solo el laboratorio). 60 fps a 390, 834 y 1440 px (Chromium con GPU; sin GPU usa SwiftShader y no sirve para medir).
- **19/12/2026 · CP-04a**: base visual (`libs/ui/styles/tema.css` con tokens y degradado por sección; menú blanco: píldora flotante en el celular, riel de íconos en iPad, menú completo desde 1280 px; componentes `Tarjeta`, `Chip`, `Interruptor`, `Anillo`, `BarraMacro`). Inicio: semana con hábitos reales, anillos de energía entrelazados (sin cifras si la persona no comparte; con una sola persona, anillo pequeño al lado de las barras), macros con «faltan X g» (carbohidratos «aprox.»), comidas de hoy con porción por persona y «Lo comí» (migración 0005 `meal_checks`, cada quien marca lo suyo), hábitos, tarjeta de movimiento y «Mi camino» (hitos del 5 % y premio). Perfil: cabecera con «Ocultar mis números», gráfica de peso con tendencia y «En 4 semanas», «Tu meta se ajusta» en la misma pantalla, «Mis datos» con premio. Registro en 6 pasos: fecha con rueda en el celular o DD/MM/AAAA, silueta y reglas de estatura y peso (0,1 kg), actividad con ejemplos, meta como camino con rango de meses y premio, plan revelado (energía, macros, 25/40/35) y ficha en vivo en escritorio. Ajustes de Kevin en el celular: sin botones flotantes de Perfil y Salir (la inicial en la cabecera de Inicio lleva a Perfil; «Cerrar sesión» solo en Perfil), barra de pasos en una línea, foco al título al cambiar de paso, bienvenida con velo sobre las partículas y «Iniciar sesión». Núcleo nuevo con pruebas: `semana`, `camino`, `restante`, `fecha`. 90 pruebas. `.gitignore` protege `.claude/skills/` (skills solo globales).
- Antes: publicación en Pages y prueba de punta a punta (18/12); limpieza antes de publicar (18/12: documentos generalizados, historia vieja en la rama local `historial-privado`, `main` como commit inicial); cierre de CP-03a con «Salir del hogar» (18/12); maqueta del rediseño (18/12); hogares independientes en código (18/12, migración 0003); CP-03a escrito (18/12); referentes v3 y lugares de entreno (18/12); CP-02 ✅ cierre del 18/12 (catálogo USDA 41/44, búsquedas revisadas con Kevin, script con reintento); retomada del 18/12 (`.env` creado, USDA solo desde el Mac); cierre de sesión del 14/12 (CP-02 revisado en el chat, Supabase personal creado, dirección visual v2); CP-02 revisión (14/12: tope de 3 huevos, fríjol escurrido, tomate en porciones caseras); migración v1 → v2 como función pura con pruebas (14/12); CP-00 (análisis, arquitectura, decisiones y cálculos corregidos), CP-01 (base y ajuste de escritorio: bienvenida en dos columnas, tablero de inicio, figura de dominada) y CP-02 en curso (14/12: script de nutrientes, catálogo, recetario de 24 recetas, porciones, menú y mercado, almacén v2).

## Prompts listos para Claude Code
**CP-03b · Registro visual**: se prepara al cerrar CP-03a.

## Flujo de trabajo con Claude Code
1. Kevin tiene `npm start` corriendo en VS Code (los cambios se ven al guardar).
2. Pega en Claude Code el prompt del checkpoint. Claude Code trabaja, ejecuta `npm run check`, actualiza esta hoja y hace commit.
3. En el chat de Claude (fuera de cualquier proyecto de trabajo) se revisa: `git log`, diff y capturas; se corrige y se prepara el siguiente prompt.
4. Las dependencias de `node_modules` son las del Mac de Kevin: si un asistente trabaja desde otro entorno, debe compilar en una copia aparte y no reinstalar en esta carpeta.

## Cómo retomar (pegar en cualquier asistente)
> Retomemos BetterTogether. Lee AGENTS.md y HOJA_DE_RUTA.md de esta carpeta, contrasta con el código y Git, y continúa desde el checkpoint actual. No uses memoria persistente. Mi solicitud es: […]. Al terminar, actualiza la hoja de ruta.
