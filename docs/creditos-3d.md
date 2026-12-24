# Créditos y fuentes 3D

Todo lo 3D de Better Together debe tener fuente y licencia anotadas aquí antes de entrar al repositorio. Por ahora: nada de Mixamo.

## Opciones de cuerpo realista (CP-04a.2, para elegir en `#/lab-3d` → «Elige el maniquí»)

Pesos para la red (gzip). Todas se pueden usar en una web pública salvo las marcadas.

1. **MakeHuman · MPFB 2** (`humano-f.glb`, `humano-m.glb`, 164 KB c/u). Contenido **CC0** (el código del complemento es GPL-3, pero lo que genera es CC0). Proporciones y anatomía reales, cara creíble. Esqueleto «game_engine» con nombres de Unreal: **mueve las mismas animaciones de Quaternius**, redirigidas en Blender. Trae **dos formas de peso** (delgado y robusto), así que muestra peso distinto de verdad, no solo ensanchando. Ropa deportiva pintada en el sombreador (camiseta y pantaloneta) para un cuerpo neutro.
2. **Blender Studio · Human Base Meshes 1.4.1** (`cuerpo-f.glb`, `cuerpo-m.glb`, 82 KB c/u). **CC0**. La anatomía más limpia y realista, pero **sin esqueleto**: no se anima sin riggearla a mano (Rigify). Estatura sí; peso solo con el ensanche del contorno.
3. **Quaternius · Mannequin** de Universal Animation Library (`mannequin.glb`, 117 KB). **CC0**. Maniquí articulado, neutro y sin cara; es el cuerpo con el que se hicieron las animaciones, así que se mueven perfecto. Uno solo (sin mujer ni hombre). Peso: solo el ensanche.
4. **Quaternius · Superhero** (actual, 87 KB). CC0. Proporciones de superhéroe, estilo de juguete.

Descartadas o sin probar:
- **Quaternius «Regular» y «Teen»**: vienen solo en la versión Source de Universal Base Characters (USD 19,99 o más, CC0). Siguen el mismo estilo caricaturesco de la marca. **No se compró nada.**
- **Mixamo** (Adobe): según las preguntas frecuentes de Mixamo (foro de Adobe), no se pueden distribuir los archivos «crudos» de personajes y animaciones, y un `.glb` que el navegador descarga se parece mucho a eso; Adobe no lo aclara para la web. Además, Kevin pidió no usarlo.
- **SMPL / SMPL-X**: licencia solo para investigación no comercial.
- **Ready Player Me** y similares: avatares de cara caricaturesca; no se evaluaron.

### Cómo se armó MakeHuman
- Blender 5.2.6 (descarga oficial, SHA-256 verificado y notarizado por Apple) con **MPFB 2.0.18** (extensions.blender.org, SHA-256 `c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad`), sin instalarlos en el equipo: corrieron desde una carpeta temporal.
- `scripts/3d/armar-makehuman.py`: humano con valores medios (edad 25, músculo y proporciones al 50 %), pezones aplanados, esqueleto «game_engine», solo cuerpo y ojos (13.524 vértices), formas de peso desde los humanos al 0 % y 100 % de peso de MakeHuman, zona de ropa por vértice y las animaciones Reposo, Caminar y Celebrar de `UAL1_Standard.glb` **redirigidas por nombre de hueso** (53 de 53 emparejados): cada hueso copia el giro del original desde la pose de reposo, con la dirección de los huesos igualada, y la cadera se mueve a escala de su altura.
- `scripts/3d/comprimir.mjs`: simplificado al 45 % (27.036 → 12.166 triángulos), cuantizado y meshopt.

### Cómo se armó Blender Studio
- `human-base-meshes-bundle-v1.4.1.zip` (download.blender.org/demo/asset-bundles/human-base-meshes/, 50,6 MB), SHA-256 `811f43accbb31a88266d932f8f5563b2d13586fca0ba2693aad1f5fe582b3515`, descargado el 19/12/2026. Licencia CC0 según la página de Asset Bundles de blender.org («Human Base Meshes … CC0»).
- `scripts/3d/exportar-blender-studio.py`: `GEO-body_female_realistic` y `GEO-body_male_realistic` en su nivel base (sin multires) con los ojos, un material liso. Luego `comprimir.mjs`.

### Cómo se armó el Mannequin
- `scripts/3d/mannequin.mjs`: la malla «Mannequin» de `UAL1_Standard.glb` con solo 3 animaciones renombradas; luego `comprimir.mjs`.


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

## Ejercicios de Movimiento (CP-04c, 24/12/2026)

- **Maniquí**: MakeHuman (CC0), mujer y hombre. Se eligió entre los 4 del laboratorio porque es el único realista que trae a la vez huesos y formas de peso, así que se ajusta a la persona. Los otros siguen solo en `#/lab-3d`.
- **Cabello, tenis, ropa y piso**: propios, hechos con código a la medida de cada cuerpo (`apps/web/src/lab3d/atuendo.ts`, `cuerpo.ts`, `motor.ts`). Sin modelos ni texturas de terceros.
- **Movimientos**: propios, hechos con código. No se usó ninguna animación de terceros. Cada uno se describe con posiciones de cadera, manos y pies en `apps/web/src/lab3d/movimientos.ts`, y `esqueleto.ts` dobla codos y rodillas (cinemática inversa).
- **Ropa, músculos en lima, mancuernas, barras, bancas y poleas**: dibujados por código (`cuerpo.ts`, `implementos.ts`). La zona de cada músculo es aproximada, para orientar; no es un atlas de anatomía.
- **Para revisar o agregar uno**: con `npm start`, abrir `/bettertogether/dev/ejercicios.html?ids=sentadilla,flexion&sexo=m` (galería que no entra en la compilación).
