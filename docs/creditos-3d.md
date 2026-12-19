# Créditos y fuentes 3D

Todo lo 3D de Better Together debe tener fuente y licencia anotadas aquí antes de entrar al repositorio. Por ahora: nada de Mixamo.

## Universal Base Characters · Quaternius

- **Qué usamos:** el cuerpo de `Superhero_Female_FullBody` y `Superhero_Male_FullBody` (glTF), sin ojos, cejas ni pelo, con un solo material liso. Son los dos modelos que trae la versión gratuita; los de proporciones «Regular» y «Teen» vienen solo en la versión de pago.
- **Fuente:** https://quaternius.com/packs/universalbasecharacters.html → https://quaternius.itch.io/universal-base-characters (paga lo que quieras; descargado a $0).
- **Archivo:** `Universal Base Characters[Standard].zip` (122 MB), SHA-256 `fdbf1804c90dfc1ea03e992bff7da2dfd1a79318e13270a660180f9308455f40`.
- **Descargado:** 19/12/2026.
- **Licencia:** CC0 1.0 Universal (dominio público). La dicen la página de Quaternius, la de itch.io («Asset license: Creative Commons Zero v1.0 Universal») y el archivo `License_Standard.txt` del paquete: «CC0 1.0 Universal (CC0 1.0) Public Domain Dedication, https://creativecommons.org/publicdomain/zero/1.0/».

## Universal Animation Library · Quaternius

- **Qué usamos:** 3 de las 43 animaciones de la versión gratuita: `Idle_Loop` (Reposo), `Walk_Loop` (Caminar) y `Dance_Loop` (Celebrar; la librería no trae una celebración propiamente dicha y esta es la más cercana).
- **Fuente:** https://quaternius.com/packs/universalanimationlibrary.html → https://quaternius.itch.io/universal-animation-library (paga lo que quieras; descargado a $0). Visor: https://quaternius.com/animviewer.html
- **Archivo:** `Universal Animation Library[Standard].zip` (15 MB), versión de marzo de 2025, SHA-256 `cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724`. Se usó `UAL1_Standard.glb` (sin root motion).
- **Descargado:** 19/12/2026.
- **Licencia:** CC0 1.0 Universal. La dicen la página de Quaternius, la de itch.io y `License.txt` / `README.txt` del paquete.

## Cómo se armó

- Personajes y animaciones usan **el mismo esqueleto**: 65 huesos con los mismos nombres y la misma jerarquía (comprobado con gltf-transform). Las animaciones se juntaron en el modelo **sin redirigir (retarget)**.
- Las proporciones sí difieren: los huesos del personaje «Superhero» miden hasta 8,3 cm (mujer, brazo) o 5,2 cm (hombre, muslo) distinto que los del maniquí de la librería. Por eso se copiaron **las rotaciones de todos los huesos y la traslación solo de `root` y `pelvis`**: las demás traslaciones de la librería traen el largo de hueso de su maniquí y deformarían al personaje.
- Malla simplificada al 50 % (≈ 12.800 → 6.400 triángulos), cuantizada y comprimida con **meshopt** (`EXT_meshopt_compression`). Resultado: `apps/web/public/3d/maniqui-f.glb` (151 KB) y `maniqui-m.glb` (153 KB), con las tres animaciones.
- Script: `scripts/3d/armar-maniqui.mjs`. Los zips y los originales sin comprimir quedan en `private/3d-fuentes/` (fuera de Git).

## Inventario: movimientos de ejercicio en la librería gratuita

Las 43 animaciones de `UAL1_Standard` (versión gratuita). La versión «Pro» (de pago) trae más de 120 y la «Universal Animation Library 2» agrega otras; no las revisamos.

**Sirven para movimiento o ejercicio:**

- Caminar: `Walk_Loop`, `Walk_Formal_Loop`
- Trotar y correr: `Jog_Fwd_Loop`, `Sprint_Loop`
- Agacharse (posición de cuclillas, no es una sentadilla con repeticiones): `Crouch_Idle_Loop`, `Crouch_Fwd_Loop`
- Saltar: `Jump_Start`, `Jump_Loop`, `Jump_Land`
- Rodar en el piso: `Roll`
- Empujar algo pesado: `Push_Loop`
- Nadar: `Swim_Fwd_Loop`, `Swim_Idle_Loop`
- Bailar: `Dance_Loop`
- Golpes de boxeo: `Punch_Jab`, `Punch_Cross`
- Sentarse y pararse: `Sitting_Enter`, `Sitting_Exit`, `Sitting_Idle_Loop`
- Levantar algo de una mesa: `PickUp_Table`
- Reposo: `Idle_Loop`, `Idle_Talking_Loop`

**No vienen** (habría que animarlos o buscarlos con licencia):

- Sentadilla con repeticiones, estocada (zancada), peso muerto, puente de glúteo
- Flexiones de brazos, plancha, dominadas (la meta de habilidad de la app), remo
- Abdominales y ejercicios de piso en general
- Estiramientos, movilidad y calentamiento
- Bicicleta, escaleras, saltar lazo

El resto de la librería no aplica: armas, hechizos, espada, caídas y golpes recibidos, manejar, cargar una antorcha.
