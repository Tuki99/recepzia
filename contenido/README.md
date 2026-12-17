# Producción de reels de Recepzia

Sistema para hacer reels con calidad constante: **Alberto decide, el motor calcula los tiempos y HyperFrames monta**. Plan general en `docs/CONTENIDO-INSTAGRAM.md`; identidad en `brand/` (fuente única).

## Cómo se hace un reel

1. **Guion** en `contenido/reels/<nnn-nombre>/guion.json`: una lista de escenas, cada una con lo que se ve y lo que dice Alberto (`voz`). Una sola idea por reel.
2. **Voz** (opcional, recomendada): Alberto graba `voz.m4a` leyendo los `voz` en orden. Se transcribe con Whisper a `voz.json` (palabras con tiempos). Desde ese momento **la voz decide lo que dura cada escena** y salen subtítulos automáticos.
3. **Imágenes**: las de Google Flow van a `media/`, con el nombre que indica `src` en su escena. Mientras falta una, sale un hueco con su prompt.
4. **Montar**: `node contenido/motor/build.mjs contenido/reels/<reel>` genera `proyecto/` y `TIEMPOS.md`, con lo que dura cada escena, qué regla lo ha decidido y los avisos.
5. **Comprobar y generar** (en el servidor, imagen `recepzia-hyperframes`): `hyperframes check` (contraste, zonas seguras de Instagram, tiempo de lectura, planos quietos) → `hyperframes snapshot` (hoja de fotogramas) → `hyperframes render`.
6. **Alberto revisa** y corrige el guion, la voz o las reglas; se repite desde el paso 4.

## Tipos de escena

| Tipo | Campos | Para qué |
|---|---|---|
| `gancho` | `antetitulo`, `grande`, `titulo` | Primera escena. Todo visible desde el fotograma 0, que es la miniatura |
| `titular` | `antetitulo`, `titulo`, `texto`, `tema` | Una idea en grande |
| `chat` | `mensajes: [{de: "cliente"\|"ruby", texto}]` | Conversación con Ruby (burbujas propias, sin imitar la interfaz de WhatsApp) |
| `cifra` | `cifra`, `etiqueta` | Un número que impacta |
| `imagen` | `src`, `prompt`, `titulo` | Foto a pantalla completa (Google Flow) con zoom lento |
| `cta` | `boton`, `url` | Cierre con logotipo |

`*texto*` marca el acento de marca: subrayado dorado sobre fondo claro y dorado sobre azul marino. `tema`: `claro`, `arena` u `oscuro`.

## Reglas de ritmo (`motor/reglas.mjs`)

- Lectura: 0,5 s + 0,3 s por palabra. Cada elemento espera a que se pueda leer el anterior.
- Con voz manda la locución: las animaciones se comprimen para caber en ella y se avisa si el texto no da tiempo a leerse.
- Gancho de 3 s como máximo; cierre de al menos 2,6 s y su última línea, de al menos 2 s.
- Nada queda quieto: deriva o zoom lento continuo en todas las escenas.
- Duración total de 15 a 45 s, según la pieza.
- Subtítulos de 4 palabras por golpe, dentro de la zona segura de Reels.

Fuentes de las reglas (consultadas el 17-dic-2026; son blogs, no documentación oficial de Instagram): [Buffer](https://buffer.com/resources/instagram-reels-instructions-and-ideas-for-small-businesses/), [Metricool](https://metricool.com/instagram-reels-guide/), [Hootsuite](https://blog.hootsuite.com/instagram-reels/amp/), [quso.ai](https://quso.ai/blog/instagram-reels-best-practices), [Captions](https://captions.ai/blog/how-to-make-instagram-reels), [Socialinsider](https://www.socialinsider.io/blog/instagram-reels-strategy/), [Sprout Social, algoritmo](https://sproutsocial.com/insights/instagram-algorithm/), [Buffer, algoritmo](https://buffer.com/resources//instagram-algorithms/). En resumen: el gancho decide en 1-3 s, el reel tiene que entenderse sin sonido, y lo que más pesa es el tiempo de visualización y que se envíe por mensaje (más que los «me gusta»).

## Pendiente

- Transcribir la voz con Whisper dentro del contenedor (HyperFrames lo trae con `init --audio`) y probar con la locución real de Alberto.
- Imágenes de Google Flow con Claude in Chrome (con Alberto delante).
- Música libre de derechos y nivel de voz frente a música (`data-volume`).
- Grabaciones reales del producto (simulador) como tipo de escena `clip`.
- Analizar reels de referencia (`hyperframes measure`) para ajustar las reglas.
