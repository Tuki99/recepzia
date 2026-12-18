# Producción de reels de Recepzia (motor v2)

Sistema para hacer reels con calidad constante: **Alberto decide, el motor calcula los tiempos y HyperFrames monta**. Plan general en `docs/CONTENIDO-INSTAGRAM.md`; identidad en `brand/` (fuente única). Las reglas salen del análisis de 28 reels de referencia: `ANALISIS-REELS.md` (lista en `REFERENCIAS-REELS.md`).

## La idea

Un reel es **una voz que narra de principio a fin** sobre **un decorado** por el que se mueve la cámara. Cada frase de la voz trae sus subtítulos palabra a palabra, y cada animación (el móvil que vibra, el mensaje que llega, la cita que entra en la agenda) **se dispara en la palabra exacta** en la que se dice.

## Cómo se hace un reel

1. **Guion** en `contenido/reels/<nnn-nombre>/guion.json`: el decorado, y una lista de frases (`beats`). Una sola idea por reel.
2. **Voz**:
   - Sin locución, el motor genera una **voz guía provisional** (Kokoro, en local) para revisar ritmo y montaje.
   - Con locución, se pone `voz.m4a` (o `.wav`/`.mp3`) de Alberto leyendo las frases en orden. Se transcribe en local (faster-whisper) y desde ese momento manda su voz.
3. **Montar** (en el servidor; la imagen lleva Node, HyperFrames, ffmpeg, la voz guía y la transcripción):
   ```
   HF="docker run --rm -u $(id -u):$(id -g) -e HOME=/cache -e HYPERFRAMES_CACHE_DIR=/cache/hf -v $HOME/recepzia:/r -v $HOME/recepzia-contenido/cache-voz:/cache -w /r recepzia-hyperframes:0.10.46-voz"
   $HF node contenido/motor/build.mjs contenido/reels/<reel>
   ```
   El motor genera `proyecto/` y `TIEMPOS.md`, con lo que dura cada frase, dónde se dispara cada acción, cuándo entra el producto y los avisos de ritmo.
4. **Comprobar y generar**: `hyperframes check` (contraste, zonas seguras, lectura) → `hyperframes snapshot` → `hyperframes render`.
5. **Alberto revisa** y corrige el guion, la voz o las reglas; se repite desde el paso 3.

## El guion

```json
{
  "escenario": "barberia-noche",
  "voz": { "voz": "ef_dora", "velocidad": 1.05 },
  "beats": [
    { "texto": "*21:47.* El móvil vibra.", "dice": "Nueve y cuarenta y siete. El móvil vibra.",
      "camara": "general", "acciones": [{ "en": "vibra", "hacer": "vibrar" }] }
  ]
}
```

- `texto`: lo que se lee en pantalla. `*palabra*` o `*varias palabras*` van en recuadro dorado.
- `dice`: lo que se pronuncia, si es distinto del texto (números, horas).
- `camara`: posición de cámara del decorado; si cambia, la cámara se mueve al empezar la frase.
- `acciones`: qué pasa y en qué palabra (`en`), con `retraso` opcional. Las disponibles están al principio de cada escenario.
- `pausaAntes`: silencio antes de la frase, para un giro dramático.

## Reglas de ritmo (`motor/reglas.mjs`)

- Algo cambia en pantalla al menos cada segundo; el motor avisa de los tramos quietos.
- La primera frase se dice entera antes de 3 s y se ve completa desde el primer fotograma (miniatura).
- El producto entra entre el 30 y el 50 % del reel, como solución.
- Duración de 20 a 60 s. El cierre pide comentar una palabra (la respuesta por DM la lleva Muse, POR CONFIRMAR) y muestra recepzia.com.

## Escenarios

- `barberia-noche`: barbería de noche con reloj, sillón, mostrador y móvil; móvil grande con pantalla de bloqueo y chat con Ruby, agenda de mañana y cierre. Ilustración plana con la marca.

## Sonido

Efectos de la biblioteca que trae HyperFrames (Pixabay Content License: uso comercial sin atribución). Música opcional: `musica.mp3` en la carpeta del reel, a volumen bajo bajo la voz.

## Pendiente

- Locución real de Alberto (sustituye a la voz guía).
- Imágenes y planos de Google Flow como capas del decorado (personajes, fondos con más detalle).
- Música libre de derechos.
- Más escenarios: datos animados («Las cuentas de la barbería») y persona a cámara.
