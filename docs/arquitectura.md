# Arquitectura propuesta · BetterTogether

Estado: **aprobada por Kevin el 14/12/2026**.

## 1. Dónde vive el código

**Recomendado: repositorio propio en esta carpeta, publicado como sitio de proyecto de GitHub Pages.**

- La web personal es el sitio de usuario `kevingarzn94.github.io` con dominio `kevingarzon.com`. GitHub sirve automáticamente cualquier repositorio de la misma cuenta con Pages activo en `kevingarzon.com/<nombre-del-repo>/`. Un repo llamado `bettertogether` queda en `kevingarzon.com/bettertogether/` sin tocar la web, su build ni su workflow.
- Ventajas: la web personal sigue siendo estática y sin dependencias; BetterTogether puede usar las herramientas que necesita una app (framework, PWA, pruebas); separar después la marca propia o un dominio independiente es cambiar un ajuste, no desmontar código.
- Condiciones: en el plan gratis de GitHub, Pages funciona con repos públicos. El código puede ser público porque **no contiene datos**: perfiles, medidas y registros viven en la base con acceso restringido. La web personal no debe tener nunca una carpeta `/bettertogether/` (taparía este sitio).
- Alternativa descartada por ahora: meterlo en `Pagina Web Kevin/apps/`. Es más rápido de arrancar, pero mezcla datos de salud con el portafolio, ata la app a un compilador pensado para páginas de contenido y complica la futura app independiente.

## 2. Stack

| Capa | Propuesta | Por qué |
| --- | --- | --- |
| Interfaz | Vite + React + TypeScript + Three.js (carga diferida) | App con muchas pantallas y estado; es el stack que mejor entienden Claude, ChatGPT y Codex para retomar; reutilizable en app móvil (Capacitor) |
| Estructura | `apps/web` (app), `libs/core` (lógica pura con pruebas), `libs/ui/styles` (tokens), `scripts`, `supabase/migrations`, `docs`, `private` | Igual que la web personal; ver README |
| Estilos | CSS propio con los tokens de la web personal (copiados, no enlazados) | Misma identidad gráfica sin acoplar los repos |
| Instalable | PWA (manifiesto, iconos, service worker; modo sin conexión para menú y mercado) | Acceso desde el celular como app, sin tiendas |
| Datos y cuentas | Supabase: Postgres + Auth (enlace o código por correo) + RLS | Ya lo conoces del espacio privado; aquí sí hacen falta cuentas individuales porque cada persona tiene datos privados |
| Rutas | Enrutado por hash (`/bettertogether/#/menu`) o `404.html` de respaldo | GitHub Pages no reescribe rutas de una SPA |
| Publicación | GitHub Actions → Pages, solo con autorización | Igual que la web personal |
| IA (fase 3) | Supabase Edge Function que llama a la API de un modelo, con consentimiento explícito | La llave nunca en el navegador; datos de salud solo con permiso |

Supabase: **proyecto separado** del espacio privado de la web personal. El plan gratis pausa proyectos tras 7 días sin actividad: reutilizar la idea del workflow de «latido».

> Por qué no la palabra clave del espacio privado: ese modelo da una sola llave por proyecto y todos ven todo. Aquí cada integrante debe tener sus datos privados y poder invitar familiares, así que se necesita identidad por persona.

## 3. Modelo de datos (primer corte)

Hogar y personas
- `households` (id, nombre, creado_por)
- `household_members` (household_id, user_id, rol: admin | integrante | invitado)
- `profiles` (user_id, nombre, apellido, fecha_nacimiento, estatura_cm, sexo_para_ecuacion, nivel_actividad, objetivo, preferencias, alergias, tiempo_cocina) — **privado**
- `health_notes` (user_id, condiciones, recomendaciones_profesionales, ejercicios_restringidos) — **privado, nunca compartido por defecto**
- `nutrition_goals` (user_id, kcal, proteina_g, metodo, supuestos, vigente_desde, aprobado_por_usuario) — guarda la fórmula y la fecha
- `share_grants` (de_user, para_user, qué_comparte) y `consents` (user_id, tipo, fecha)

Comida y mercado (del hogar)
- `ingredients` (nombre, categoría, unidad base, valores por 100 g, fuente)
- `recipes` (título, tiempo, pasos, etiquetas, porciones base) + `recipe_ingredients`
- `meal_plans` (household_id, inicio, fin, ciclo: semanal | quincenal | mensual)
- `meal_plan_items` (plan, fecha, comida, receta) + `meal_portions` (item, user_id, factor/gramos)
- `grocery_lists` + `grocery_items` (ingrediente, cantidad, precio_estimado, precio_real, comprado_por)
- `pantry_items` (ingrediente, cantidad, vence)

Movimiento y progreso (individual)
- `training_plans` y `training_sessions` (CP-04c, migración 0007): plan y sesiones por persona, en jsonb; se comparten solo con permiso de salud. La biblioteca de ejercicios vive en el código (`libs/core/ejercicios.ts`)
- `exercises` (biblioteca) + `exercise_flags` (user_id, ejercicio, aprobado | restringido | no tolerado) — idea inicial, no implementada así
- `workout_sessions` + `workout_sets` (series, reps, carga, esfuerzo, dolor antes/durante/después)
- `activity_logs`, `symptom_logs`, `weight_entries`, `measurement_entries`, `checkins` (energía, sueño, hambre)

Agenda y motivación
- `calendar_events` (household_id o user_id, tipo, estado, repetición)
- `challenges`, `challenge_participants`, `achievements`

Regla de RLS: lo individual solo lo lee su dueño, salvo `share_grants`; lo del hogar lo leen sus miembros; el admin gestiona menú y mercado pero **no** lee `health_notes`, peso ni medidas.

**Implementado en CP-03a (18/12):** `share_grants(de_user, para_user, incluye_salud)` solo entre personas del mismo hogar y decidido por quien comparte. Kevin y la pareja se comparten todo. Todo miembro ve de los demás una tarjeta mínima (`tarjetas_del_hogar`: nombre, color, lo que no come, factor de porción) para el menú común. Invitados: leen el menú, no lo editan.

## 4. Cálculos

- Gasto en reposo: Mifflin-St Jeor. Gasto total: reposo × factor de actividad. Siempre mostrados como estimación con su fórmula.
- La precisión real llega con datos: tras 3–4 semanas, comparar la tendencia de peso (promedio móvil) con lo consumido y **proponer** un ajuste que la persona aprueba. Nunca ajustes automáticos ni déficits agresivos.
- IMC y cintura como indicadores de contexto, no como meta única.
- Calorías de ejercicio no se suman a la comida permitida.
- Valores nutricionales: priorizar la Tabla de Composición de Alimentos Colombianos (ICBF) — fuente por verificar al construir la base de ingredientes.

## 5. Seguridad y privacidad
- Datos de salud = datos sensibles: consentimiento explícito antes de compartir, exportar y borrar perfil, política de privacidad antes de invitar familiares.
- Llaves secretas solo en `.env`; el navegador usa la llave publicable y la RLS protege.
- Menores de edad: fuera de la primera versión.
