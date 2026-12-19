# Better Together

> Nuestro bienestar, a nuestro ritmo.

Micrositio privado para comer rico sin repetir siempre lo mismo, saber exactamente qué comprar, moverse mejor y avanzar en pareja y en familia, cada persona con su propia meta. Empieza con Kevin y su pareja; luego familia y amigos invitados.

- **Destino:** `kevingarzon.com/bettertogether/` (sitio de proyecto de GitHub Pages, aparte de la web personal).
- **Estado actual y siguiente paso:** [HOJA_DE_RUTA.md](HOJA_DE_RUTA.md), la única fuente de continuidad.
- **Futuro:** dominio y marca propios, y posible app Android/iOS. Todo está pensado para migrar (ver «Migrar a marca propia»).

No reemplaza a profesionales de salud, nutrición ni fisioterapia.

---

## Empezar aquí en cada sesión (Claude, Claude Code, ChatGPT, Codex…)

1. Leer [AGENTS.md](AGENTS.md): reglas obligatorias (privacidad, seguridad, sin memoria persistente).
2. Leer [HOJA_DE_RUTA.md](HOJA_DE_RUTA.md): checkpoint actual y siguiente paso.
3. `git status --short` y `git log -8 --oneline`; contrastar los documentos con el código.
4. Antes de entregar: `npm run check`. Revisar en el navegador móvil y escritorio.
5. Al cerrar: actualizar la hoja de ruta (checkpoint, bitácora corta) y hacer commit.

## Desarrollo local

Requiere Node.js 22.18 o superior.

```sh
npm install          # solo la primera vez o si cambian dependencias
npm start            # http://127.0.0.1:8777/bettertogether/
npm start -- --red   # también en el celular (misma wifi); cerrarlo al terminar
npm run check        # tipos + pruebas de cálculo + compilación + revisión de secretos
npm run build        # genera dist/ (no editar a mano)
npm run preview      # sirve dist/ en http://127.0.0.1:8778/bettertogether/
npm test             # solo las pruebas de cálculo
```

El puerto 8777 no choca con la web personal (8766). Si está ocupado, Vite usa el siguiente y lo muestra en la terminal.

## Estructura

| Ruta | Qué vive ahí |
| --- | --- |
| `apps/web/` | La app (Vite + React + TypeScript). `index.html`, `public/` (ícono, manifiesto) y `src/` |
| `apps/web/src/screens/` | Pantallas: Bienvenida, Asistente de perfil, Inicio, Comida, Mercado, Movimiento, Progreso, Perfil |
| `apps/web/src/components/` | Piezas reutilizables: Navegación, Órbita 3D, Anillo, Número animado, Íconos |
| `apps/web/src/data/store.ts` | Almacén de datos. Hoy: modo de prueba en el navegador. En CP-03: Supabase con la misma interfaz |
| `apps/web/src/lib/` | Router por hash, utilidades de movimiento (contador, movimiento reducido) |
| `apps/web/src/styles/app.css` | Estilos de la app, mobile-first |
| `libs/core/` | Lógica pura y probada (sin React): `energia.ts` y sus pruebas |
| `libs/ui/styles/tokens.css` | Fundamentos visuales **copiados** de kevingarzon.com (no enlazados) |
| `scripts/` | `dev.mjs` (npm start) y `check.mjs` (validación) |
| `supabase/migrations/` | Esquema de base de datos (desde CP-03) |
| `docs/` | Análisis, arquitectura y especificación de cálculos |
| `private/` | Fuera de Git: documento maestro y notas con datos personales y de salud |
| `dist/` | Salida generada, fuera de Git |

## Diseño

- **Identidad:** la de kevingarzon.com: blanco, tinta `#151515`, rosa coral `#ff9aa8` (acento sobre oscuro y botón principal), frambuesa `#c2335a` (acento sobre claro y foco), Arial y **Georgia en cursiva** para la palabra que emociona en cada título.
- **Firma visual:** dos anillos de partículas en Three.js que se cruzan y giran en sentidos opuestos: dos personas, un mismo camino. Se carga aparte, se pausa fuera de pantalla y respeta el movimiento reducido.
- **Movimiento:** entradas escalonadas, contadores, anillos de avance, transiciones entre secciones (View Transitions) y micro-interacciones al marcar hábitos. Solo `transform` y `opacity`.
- **Tono:** cercano, claro, sin culpa. Se celebra la constancia, el descanso y la fuerza, no solo el peso. Calorías y peso se pueden ocultar.
- **Accesibilidad:** foco visible, controles táctiles de 44 px o más, estados que no dependen solo del color, `prefers-reduced-motion`, enlace para saltar al contenido, etiquetas en todos los campos.
- **Mobile-first:** navegación inferior en el celular y lateral desde 900 px.

## Datos y privacidad

- Hoy (modo de prueba) los datos viven **solo en el navegador** (`localStorage`). Se pueden descargar como `.json` o borrar desde Perfil.
- Desde CP-03: cuentas con usuario (correo) y contraseña en Supabase, datos individuales privados por defecto (RLS), datos del hogar compartidos (menú, mercado, calendario).
- Nunca en Git: datos personales o de salud, contraseñas, llaves secretas. `npm run check` falla si encuentra una llave secreta.
- Los cálculos son estimaciones orientativas documentadas en [docs/calculos.md](docs/calculos.md).

## Publicación (desde CP-03, solo con autorización de Kevin)

Repo público `bettertogether` en la cuenta de GitHub de la web personal → GitHub Pages lo sirve en `kevingarzon.com/bettertogether/` sin tocar la web. La web personal nunca debe tener una carpeta `/bettertogether/`. El código es público; los datos no.

## Migrar a marca propia (futuro)

1. Cambiar `base` en `vite.config.ts` a `'/'` y configurar el nuevo dominio.
2. Reemplazar `libs/ui/styles/tokens.css` por los tokens de la nueva marca (los componentes usan roles como `--ink`, `--coral`, `--accent`).
3. Cambiar nombre, ícono y manifiesto en `apps/web/public/`.
4. Para app móvil: empaquetar con Capacitor reutilizando `apps/web`, o reutilizar `libs/core` en una app nativa.

## Documentos

- [Hoja de ruta](HOJA_DE_RUTA.md) · [Reglas para asistentes](AGENTS.md)
- [Análisis de producto](docs/analisis-producto.md) · [Arquitectura](docs/arquitectura.md) · [Cálculos](docs/calculos.md)
