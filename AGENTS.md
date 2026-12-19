# BetterTogether · instrucciones para cualquier asistente (Claude, ChatGPT, Codex…)

## Al empezar
1. Leer `HOJA_DE_RUTA.md` (estado, último checkpoint y siguiente paso). Es la única fuente de continuidad.
2. Leer `docs/analisis-producto.md` y `docs/arquitectura.md` solo si la tarea lo requiere.
3. El documento maestro original está en `private/DUO_VITAL_documento_maestro.json` (contiene datos de salud: no copiarlo a archivos versionados).
4. Antes de trabajar, leer `private/CONTEXTO.md` si existe (contexto privado del proyecto; no va a Git).

## Reglas
- Proyecto personal y efímero: **no guardar nada de este proyecto en la memoria de ningún asistente**. No mezclar con cuentas, proyectos ni memorias de trabajo. Todo el contexto vive en este repositorio (y en `private/CONTEXTO.md`).
- Trabajar solo en esta carpeta. La web personal (`Pagina Web Kevin`) es referencia de solo lectura: no editarla, no publicarla, no cambiar su Git.
- Nada de datos personales, de salud, contraseñas ni llaves secretas en archivos versionados. Lo privado va en `private/` (ignorado por Git) o en la base de datos.
- No inventar precios, valores nutricionales exactos ni recomendaciones clínicas. Fórmulas y fuentes documentadas en `docs/`.
- No generar rutinas de ejercicio específicas para condiciones de salud: el módulo de entrenamiento registra y usa ejercicios aprobados por un profesional.
- Publicar solo con autorización de Kevin.

## Al cerrar
- Actualizar `HOJA_DE_RUTA.md`: checkpoint, qué cambió, siguiente paso. Mantener la bitácora corta (últimas 5 entradas; lo anterior se resume en una línea).
