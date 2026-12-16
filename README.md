# Señas al Vuelo by Luis Romo

**Juega en línea:** <https://luisromo66.github.io/senas-al-vuelo/>

Juego web contrarreloj para practicar el abecedario manual (dactilología) de la Lengua de Señas Mexicana.
Aparece una palabra en una guirnalda de papel picado y la deletreas con la mano frente a la cámara: cada
letra que aciertas pinta su bandera. Gana quien junte más puntos antes de que se acabe el tiempo.

## Probarlo

- Abre `index.html` en Chrome, Edge o Safari y acepta el permiso de la cámara. La primera vez descarga
  el detector de manos (unos 20 MB), así que necesita internet.
- Sin cámara: `index.html?demo` se juega con el teclado y una mano de ejemplo hace la seña.
  `?demo=auto` juega solo. `&t=20` cambia la duración.
- En línea está en <https://luisromo66.github.io/senas-al-vuelo/> (ver "Publicar").

El video se procesa en el dispositivo con MediaPipe (WebAssembly). No se envía ni se guarda.

## Comandos

```bash
npm install
npm run build        # genera index.html a partir de src/
npm test             # reconocedor: poses, ruido, letras con movimiento, listas de palabras
npm run test:e2e     # partida completa en Chromium sin interfaz (teclado y cámara simulada)
npm run gallery      # dibuja todas las letras en shots/gallery.png
npm run shots        # capturas de todas las pantallas en shots/
npm run og           # vuelve a generar og.png, la imagen que se ve al compartir el enlace
```

Las pruebas de navegador usan el Chromium de Playwright (`npx playwright install chromium`) o el navegador
que indiques con `CHROME_PATH=/ruta/a/chrome`.

## Publicar

GitHub Pages sirve la raíz de la rama `main` (Settings → Pages → Deploy from a branch → `main`, `/ (root)`).
El sitio son tres archivos de la raíz, los tres generados: `index.html` (el juego completo), `og.png` (la
imagen que muestran las redes al compartir el enlace) y `.nojekyll` (para que Pages sirva todo tal cual).

Para publicar un cambio: `npm run build` (o `npm run og` si cambió el diseño del inicio y hay que rehacer la
imagen), revisa con `npm test` y `npm run test:e2e`, y sube el resultado a `main`. En un minuto está en línea.

La dirección pública vive en `"homepage"` de `package.json`; de ahí salen la dirección canónica y las
etiquetas para compartir. Si mudas el juego a otro dominio, cámbiala ahí y vuelve a generar.

La cámara solo funciona en páginas con https (o en `localhost`), y GitHub Pages lo da de entrada.

## Crédito y enlaces

El nombre del autor aparece en tres lugares, todos en `src/index.template.html`: el sello junto al título
(`.byline`, que al tocarlo abre su página web), la firma de la barra del juego (`.watermark`) y el pie del cartel de resultados
(`.poster-credit`). Justo debajo del título va la fila "Redes sociales" (`.redes`): un ícono por enlace, sin
texto. Cada ícono se nombra en la plantilla como `<!--icon:brands/instagram-->` y `tools/build.mjs` lo copia
de Font Awesome Free al generar la página; para agregar otro, usa el nombre del archivo en
`node_modules/@fortawesome/fontawesome-free/svgs/`. El título de la pestaña y las etiquetas `og:`/`twitter:`
están en el `<head>` del mismo archivo. `tests/credits.mjs` revisa que todo siga ahí y que nada se desborde.

## Cómo está armado

`src/` son scripts sin `import`/`export`; `tools/build.mjs` los concatena en ese orden dentro de un solo
`<script type="module">`, junto con los estilos y las tipografías.

| Archivo | Qué hace |
| --- | --- |
| `hand-model.js` | Mano paramétrica de 21 puntos, poses de las 27 letras y movimientos de J, K, Ñ, Q, X, Z |
| `classifier.js` | Medidas de la mano, puntaje por letra y el "juez" que decide cuándo una letra ya se hizo |
| `render-hand.js` | Dibujo del guante (cartas) y del trazo sobre la mano real |
| `content.js` | Descripción de cada letra y listas de palabras por nivel |
| `audio.js` | Sonidos sintetizados con Web Audio |
| `stage.js` | Cámara, detector de MediaPipe, mano de demostración y confeti |
| `ui.js` | Guardado local, guirnalda y cartas |
| `game.js` | Reloj, palabras, puntos, rachas, práctica |
| `screens.js` | Inicio, abecedario, resultados, ajustes, errores de cámara y diagnóstico |

Flujo de un cuadro de video: MediaPipe entrega 21 puntos de la mano → `handFeatures` mide ángulos y
distancias dentro de la propia mano → `letterScores` da un parecido de 0 a 1 por letra → `createJudge`
exige sostener la forma (o hacer el movimiento) y avisa cuando la letra cuenta.

## Reconocimiento

- **Letras sin movimiento (21):** reglas geométricas sobre los puntos de la mano. No dependen de la mano
  usada (derecha o izquierda) ni de la distancia a la cámara.
- **Letras con movimiento (J, K, Ñ, Q, X, Z):** forma base más un movimiento medido en "palmas".
- **Letra repetida (LL, RR, CC…):** deslizar la mano a un lado, o soltar y repetir.
- **Exigencia:** relajada, normal o estricta (`TOLERANCE` en `classifier.js`).

Límite conocido: las reglas se afinaron contra la mano paramétrica (con ruido, giros y errores de
profundidad simulados), no contra grabaciones reales. Lo normal es que algunas letras necesiten ajuste
con cámara de verdad, sobre todo las de puño (A, E, S, T), que cambian muy poco entre sí.

Para afinar con datos reales: en el juego presiona **F2**, haz la letra, usa "Guardar muestra de esta
mano" y luego "Descargar muestras". El JSON trae los 21 puntos (mundo e imagen) y la letra objetivo;
con eso se ajustan los umbrales de `letterScores` o se entrena un clasificador.

## Fuentes del abecedario

- *Manos con voz. Diccionario de Lengua de Señas Mexicana*, Libre Acceso A.C. y CONAPRED, 2011.
- *Glosario universitario de Lengua de Señas Mexicana*, Universidad de Guadalajara.

Las ilustraciones salen de la mano paramétrica siguiendo esas descripciones. Antes de publicarlo conviene
que una persona Sorda o intérprete de LSM revise letra por letra, en especial M, N, P, K, Q y X, que
tienen variantes regionales.

## Ideas para la siguiente versión

- Calibración personal: guardar unas muestras por letra y combinarlas con las reglas.
- Señas completas (no deletreadas): requiere un modelo entrenado con video de LSM.
- Servir el modelo y el WebAssembly desde el mismo dominio para no depender de CDNs.
- Tabla de récords compartida.

## Autor

Luis Romo

- Sitio: <https://romo.consulting/>
- Instagram: <https://www.instagram.com/luis.romo6>
- TikTok: <https://www.tiktok.com/@luisromo666>
- X: <https://x.com/LuisRomo666>
- LinkedIn: <https://www.linkedin.com/in/luisromodev>
- Contacto: <contact@luisromodev.com>

## Licencias de terceros

- MediaPipe Tasks Vision (Apache 2.0): se descarga de su CDN al jugar; no va incluido en este repositorio.
- Tipografías Bowlby One y Atkinson Hyperlegible Next (SIL Open Font License 1.1): van incrustadas en
  `index.html`. El texto de la licencia y los avisos de derechos de cada una están en `licenses/`.
- Íconos de la fila "Redes sociales": Font Awesome Free (CC BY 4.0), incrustados en `index.html` con su
  atribución; licencia en `licenses/`. Los logotipos de Instagram, TikTok, X y LinkedIn son marcas de sus
  dueños y aquí solo enlazan a los perfiles del autor.
