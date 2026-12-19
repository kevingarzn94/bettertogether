# Cálculos de energía y nutrientes · especificación v1 (14/12/2026)

Revisión de las reglas del documento maestro (hecho con ChatGPT). Todo es **estimación orientativa**, se muestra con su fórmula y se recalcula en vivo desde el perfil. No se guardan cifras fijas.

## 1. Gasto en reposo (Mifflin-St Jeor)
- Hombre: 10 × peso_kg + 6,25 × estatura_cm − 5 × edad + 5
- Mujer: 10 × peso_kg + 6,25 × estatura_cm − 5 × edad − 161
- Si el perfil no indica dato para la ecuación: usar el promedio de ambas y avisarlo.

## 2. Gasto total = reposo × factor
| Nivel | Factor | Cómo explicarlo |
| --- | --- | --- |
| Sedentario | 1,2 | Trabajo sentado, poco movimiento |
| Ligero | **1,375** (antes 1,35) | Caminatas o 1–3 sesiones por semana |
| Moderado | 1,55 | 3–5 sesiones por semana |
| Alto | 1,725 | 6–7 sesiones por semana |
| Muy alto | 1,9 | Trabajo físico + entrenamiento diario |
Corrección: 1,375 es el factor estándar del nivel ligero.

## 3. Meta de energía
- Bajar de peso: déficit = el menor entre 20 % del gasto total y 500 kcal.
- Subir de peso o masa muscular: superávit = el menor entre 10 % y 300 kcal.
- Mantener, fuerza, movilidad, bienestar: igual al gasto total.
- Pisos de seguridad: nunca por debajo del gasto en reposo, ni de 1.500 kcal (hombre) / 1.200 kcal (mujer). Si se aplica un piso, se avisa.
- Sin déficit automático para menores de 18, embarazo, lactancia, antecedentes de trastornos de la conducta alimentaria o condición clínica relevante: se muestra solo mantenimiento y se sugiere valoración profesional.
- Redondeo a 50 kcal.
- La meta se deriva de la regla, no se fija a mano. Se revalida al crear los perfiles.

## 4. Proteína
- Peso de referencia: el peso objetivo si existe; si no, y el IMC ≥ 30, el peso que corresponde a IMC 27; si no, el peso actual.
- Bajar de peso, fuerza o masa muscular: 1,8 g/kg de referencia (rango aceptable 1,6–2,2). Mantener o bienestar: 1,4 g/kg.
- Redondeo a 5 g. Las metas del documento (≈1,8 g/kg del peso objetivo) eran correctas.

## 5. Otros
- Grasa mínima: 0,7 g/kg de referencia. Carbohidratos: el resto, sin prohibir arroz, papa, arepa, pan, pasta ni avena.
- Fibra: 14 g por cada 1.000 kcal.
- IMC y cintura: indicadores de contexto, nunca meta única ni ranking.
- Calorías del ejercicio: se muestran como rango y **no** se suman a la comida del día.

## 6. Calibración por tendencia (fase 3)
Tras 3–4 semanas: promedio móvil de 7 días del peso vs. ingesta registrada → la app **propone** un ajuste de ±100–150 kcal y la persona lo aprueba o lo rechaza. Nunca ajustes automáticos.

## 7. Porciones por persona
Cada receta tiene una porción base (1 persona) con su energía y proteína. Implementado en `libs/core/porciones.ts`.
- **Convención de pesos:** todos los ingredientes van en **gramos crudos de la parte que se come** (pulpa del aguacate, banano pelado, fríjol escurrido), porque así se compra. `rendimientoCocido` (opcional, aproximado: arroz ≈ 2,8, pasta ≈ 2,3, lenteja ≈ 2,5, quinua ≈ 2,7, pollo y res ≈ 0,75) solo sirve para mostrar el peso cocido en el plato; nunca entra en cálculos ni en el mercado.
- **Reparto del día:** desayuno 25 %, almuerzo 40 %, cena 35 % (ajustable por parámetro).
- **Factor general** = (meta diaria × peso de la comida) ÷ energía de la porción base, limitado entre **0,6 y 1,8**.
- **Orden:** primero la proteína (proteína objetivo de la comida ÷ proteína de los ingredientes proteicos), después el carbohidrato (completa la energía que falta). Todos los factores quedan entre 0,6 y 1,8.
- **Verduras:** nunca bajan de la porción base. Grasas y condimentos siguen el factor general.
- **Topes por comida:** huevo máximo 3 unidades (150 g) por persona. Si el tope o el factor máximo no alcanzan la proteína objetivo, la sube otra fuente proteica de la receta (hasta 1,8 × su base) y, si aún falta más de 3 g, se sugiere un acompañamiento (yogur griego hasta 200 g, o queso mozzarella hasta 40 g), respetando «Lo que no como». El acompañamiento entra en la lista de mercado.
- **Enlatados:** siempre cifras de producto escurrido («drained solids»); si USDA no lo tiene, queda por verificar. Si cambia la búsqueda del catálogo, los datos viejos que ya no coinciden se descartan al leerlos.
- Si un grupo tiene un ingrediente «por verificar», ese grupo usa el factor general y los totales se marcan como incompletos.
- **Pantalla:** primero la medida casera (tazas, cucharadas y palmas en cuartos; unidades en medios) y los gramos como dato secundario.

### Fuente de los valores nutricionales
Solo USDA FoodData Central (Foundation y SR Legacy), consultado con `npm run nutrientes` (`scripts/nutrientes.mjs` → `libs/core/datos/nutrientes.json`, con fdcId, descripción exacta, tipo de dato y fecha). Nada se escribe a mano. Productos locales sin equivalente fiel (arepa, queso campesino…) quedan `porVerificar` y la app dice «valor por verificar». Llave: `FDC_API_KEY` en `.env` (nunca en Git); sin llave usa `DEMO_KEY`, que se agota pronto.

### Mercado
(Menú semanal de CP-02; desde CP-04b la app usa el mercado del ciclo, abajo.) `libs/core/mercado.ts`: suma la porción de cada persona en cada plato de la semana, agrupa por categoría y redondea hacia arriba a unidades de compra (huevos por unidad, granos y carnes en paquetes de 500 g o 1 kg, verduras a granel por pasos). Quincenal = 2 semanas, mensual = 4. En esos ciclos, frutas, verduras, lácteos y pan van en «Frescos: comprar por semana» con la cantidad semanal, sin multiplicar.

### Ciclos, despensa y unidades (CP-04b)
`libs/core/ciclo.ts` (las mismas reglas están en SQL, en `supabase/migrations/20261219000006_ciclos_comida.sql`):
- **Ciclo**: 7, 15 o 30 días desde una fecha de inicio. Cada día lleva desayuno, almuerzo y cena, elegidos entre varias opciones (al menos 15 por comida). Primero salen las que no repiten el plato del día anterior ni del siguiente, las que menos se repiten en el ciclo y las que no repiten cocina en el mismo día. Nunca salen recetas con algo que alguien del hogar no come.
- **Mercado del ciclo** = lo que piden todos los platos para la porción de cada persona (§ 7), menos lo que ya hay en la despensa, más lo que se anotó que faltó en ciclos anteriores. Se redondea hacia arriba a como se compra. En ciclos de más de 7 días, los frescos (frutas, verduras, lácteos y pan) muestran cuánto se usa en cada semana, para comprarlos por semana. Lo que la despensa ya cubre va aparte, en «Ya está en la despensa».
- **Despensa**: al marcar un producto como comprado, sus gramos entran a la despensa; al desmarcarlo, salen. Al marcar un plato como cocinado, se descuenta lo que pide para todas las personas, sin bajar nunca de 0 (se guarda lo que de verdad salió, y «Deshacer» devuelve exactamente eso). Marcar dos veces no cuenta dos veces. «Se acabó» deja ese ingrediente en 0. Es un cálculo aproximado, no un inventario pesado.
- **Unidades aproximadas** («≈ 4 tomates», «6 a 7 contramuslos»): gramos ÷ peso de una unidad según **USDA FoodData Central (foodPortions)** del mismo alimento que da los nutrientes. El catálogo dice qué porción usar (`unidadUsda`, p. ej. «1 medium whole»). El script guarda todas las porciones en `libs/core/datos/porciones-usda.json` (referencia) y copia la elegida en `nutrientes.json`. Si USDA no trae una porción por unidad (ajo, pepino, tortilla, arepa…), se muestran solo gramos. Redondeo: si la cuenta queda a menos de 0,15 de un entero, «≈ n»; si no, «n a n+1».

## 8. Pruebas mínimas
Casos de prueba con valores inventados (nunca datos reales de las personas que usan la app): hombre y mujer, cada objetivo, piso de seguridad aplicado, menor de edad, condición especial, IMC ≥ 30 sin peso objetivo.
