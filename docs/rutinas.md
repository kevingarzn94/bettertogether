# Rutinas de Movimiento (CP-04c)

Cómo arma la app cada sesión y de dónde sale cada regla. Código: `libs/core/rutina.ts` (reglas) y `libs/core/ejercicios.ts` (biblioteca).
Son rutinas **generales para personas adultas sanas**. No son rehabilitación ni se adaptan a condiciones de salud.

## Seguridad
- **Visto bueno**: con condición de salud en el perfil, menos de 18 años o 65 o más, la rutina no se arma hasta que la persona marque que un profesional se lo dio. También se pide si señala dolor en el pecho, mareos, falta de aire sin esfuerzo, cirugía o lesión reciente, o embarazo (idea tomada del cuestionario PAR-Q+; no lo reemplaza). Los cortes de edad son una decisión de prudencia de la app.
- **Zonas por cuidar**: solo **quitan** ejercicios que las cargan. Nunca agregan ni recetan. La marca de qué zona carga cada ejercicio es criterio propio, no clínico.
- **Señales para parar** («Algo no va bien»): dolor en el pecho o falta de aire, mareo, dolor que se corre, hormigueo, debilidad o dolor agudo. La sesión se detiene, no cuenta como hecha y no marca el hábito. Las graves piden atención médica inmediata. La lista es propia: no se encontró una lista oficial completa.
- La técnica escrita y los movimientos 3D **no los ha revisado un profesional**. Es una revisión pendiente recomendada.

## Reglas
| Regla | Base |
|---|---|
| Fuerza de todos los grupos grandes al menos 2 días por semana; 150 a 300 min de actividad moderada | OMS 2020 [1] |
| 8 a 12 repeticiones como base y descansos de 1 a 2 minutos | ACSM 2009, principiantes [2] |
| Con 2 días o más, cada grupo grande aparece al menos 2 veces por semana (con 1 día no se puede) | Schoenfeld 2016 [3]. Un análisis de 2019 no ve diferencia por frecuencia si el volumen es igual [4] |
| Cada 4 semanas cambian algunos ejercicios de apoyo o sus repeticiones; los 2 principales de cada día se quedan | Variar con método puede ayudar y cambiar demasiado puede restar [5]. **Las 4 semanas las decidió Kevin**; no salen de un estudio |
| Subir la carga al llegar al tope de repeticiones en todas las series | Progresión doble, práctica común; criterio de la app |
| Cardio siempre, después de la fuerza; antes si la meta es resistencia | Criterio de la app: primero lo que más importa a la persona |
| Meta «fuerza» y experiencia: 5 a 8 repeticiones con 2,5 min de descanso en los principales con peso | Criterio de la app, según ACSM (cargas altas y descansos largos para fuerza) [2] |

## Cómo se arma el día
1. **Enfoque**: la división depende de los días que entrena (1 a 7) y avanza con cada sesión **hecha**. Faltar un día no salta ningún músculo.
2. **Qué entra**: ejercicios del lugar elegido, dentro de su experiencia y logros, sin los que quitó ni los que cargan una zona por cuidar.
3. **Tiempo**: calentar (1 min cada uno), estirar (45 s cada uno) y cardio tienen su espacio; la fuerza llena el resto en orden de importancia. Cada serie cuenta 40 s (70 s si es por lado) más su descanso. Con 20 minutos: 2 series y descansos de 60 s. La estimación puede pasarse hasta 3 minutos.
4. **Hábito**: al terminar una sesión de 30 minutos o más se marca «Me moví 30 min».

Las calorías del ejercicio no se suman a la comida (ver `calculos.md`).

## Fuentes
1. OMS, guías de actividad física 2020: https://www.ncbi.nlm.nih.gov/books/NBK566048/
2. ACSM 2009, modelos de progresión: https://pubmed.ncbi.nlm.nih.gov/19204579/
3. Schoenfeld 2016, frecuencia: https://pubmed.ncbi.nlm.nih.gov/27102172/
4. Schoenfeld 2019, frecuencia y volumen: https://pubmed.ncbi.nlm.nih.gov/30558493/
5. Kassiano 2022, variación de ejercicios: https://pubmed.ncbi.nlm.nih.gov/35438660/
6. PAR-Q+: https://vancouver.ca/files/cov/parq-plus.pdf
