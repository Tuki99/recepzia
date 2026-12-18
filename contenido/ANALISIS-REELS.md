# Análisis de 28 reels de referencia y cómo cambiamos los de Recepzia

18-dic-2026. Son 28 de los 30 reels de [REFERENCIAS-REELS.md](REFERENCIAS-REELS.md); el 12 y el 15 no se pudieron descargar. Cada uno se midió con `hyperframes measure`: duración, cortes, planos, cara en pantalla y cuánto tiempo hay sonido. Después revisé las hojas de fotogramas (un fotograma por segundo) de los más representativos. Los vídeos están en el servidor (`~/recepzia-contenido/referencias/`), fuera de git, y se borran cuando cerremos este análisis.

## Conclusión

**Nuestro reel 001 falla en lo que hacen bien todos los que funcionan:**
1. Una voz narra de principio a fin.
2. Algo cambia en pantalla cada segundo.
3. Todo pasa dentro de un mismo «mundo», no en diapositivas que se suceden.
4. El producto aparece dentro de una historia con personajes y números.

El 001 tenía diapositivas con texto que aparece y se queda quieto, sin voz y con subtítulos de 4 palabras abajo.

La buena noticia: **los dos reels de nuestro nicho que más se parecen a lo que queremos están hechos con animación de marca, sin grabar a nadie**:
- el 01, «Si abriera una barbería…», con 145.000 «me gusta»;
- el 06, «Dos barberías. Misma calle.», con 14.000.

Y el 06 usa casi nuestra paleta: azul marino con resaltes en azul. Este estilo lo podemos hacer con HyperFrames y Google Flow.

## Lo que dicen los números

| Grupo | Reels | Duración media | Cortes por segundo | Plano mediano |
|---|---|---|---|---|
| A. Negocio de barberías, en español | 14 | 53 s | 0,15 | largo: muchos son un único plano animado |
| B. Software para barberías y salones | 6 | 51 s | 0,53 | 2,5 s |
| C. Tecnología con acabado cuidado | 8 | 44 s | 0,32 | 4 s |

- **Duran más de lo que suponíamos.** Los que mejor funcionan en nuestro nicho están entre 36 y 83 s. El límite de 45 s se nos queda corto: un reel puede durar hasta unos 60 s si la historia se sostiene.
- **Contar cortes no sirve.** Los animados más virales (01, 06, 08) apenas tienen cortes de plano, pero cambia algo cada 0,5-1 s: una palabra nueva, un dato, un elemento que entra o un movimiento de cámara. Los de persona a cámara cortan cada 1,7-3 s (07, 17) y los subtítulos cambian cada segundo. **La regla buena es «algo cambia cada ≤1 s»**, no cuántos cortes hay.
- **Hay sonido casi todo el tiempo** (93-100 %). Siempre hay voz o música, sin silencios.
- **La cara, cuando la hay, se ve grande**: un 17-28 % del alto del encuadre en los de persona a cámara (04, 17, 18).

## Lo que se ve en los fotogramas

**01 · «Si abriera una barbería, nunca tendría una silla vacía»** (145.000 «me gusta», 63 s, animado)
- Es un único decorado: un sillón rojo sobre fondo oscuro. La cámara se acerca y se desenfoca, sin cortes.
- La frase de la voz se escribe arriba palabra a palabra, con la palabra clave resaltada en un recuadro de color.
- Los datos se construyen mientras se nombran: una tarjeta de membresía de 35 $, una semana L-D que **se llena de bloques «CITA»**, un contador que sube de 2.550 a 3.500 $ y tarjetas de socio apiladas.
- Las etiquetas pequeñas van en monoespaciada.
- Es literalmente nuestra agenda llenándose.

**06 · «Dos barberías. Misma calle. Mismo corte.»** (14.000 «me gusta», 36 s, app de fidelización)
- La historia es una comparación: «Una, el martes lleno, y la otra, vacía». Le sigue «¿La diferencia?», a pantalla completa, como pausa dramática.
- Usa monigotes (personajes de palo) en el mostrador y el producto dentro de un móvil, con la interfaz real y los «+150 puntos» animándose.
- El texto se acumula arriba en dos tipografías (sin serifa para lo normal, cursiva con serifa para el énfasis) y resaltes en recuadro azul.
- El fondo es azul marino casi negro.

**08 · «Así es como puedes robar clientes al negocio de al lado, legalmente»** (7.500 «me gusta», 1.424 comentarios)
- Animación 3D con un personaje con nombre: «Este es Álex».
- Hay dos barberías y el móvil en mano con un dedo que toca: una pide llamar por teléfono, la otra tiene un enlace con «¡Cita reservada!».
- Después llega el giro: «Pero ahora viene el truco».
- Los subtítulos van arriba, con la palabra clave en recuadro.

**02 · «Cuánto sacas si abres una barbería con tu bro»** (37.000 «me gusta», 83 s)
- Animación 3D con personajes, una lista numerada («1. el local», «2. que parezca barbería») y cifras grandes que aparecen sobre la escena.
- Corta cada 3 s y lleva un icono por capítulo abajo a la izquierda.

**07 · «Mi barbería ha costado más de 74.500 €»** (11.000 «me gusta»)
- El barbero habla a cámara mientras camina por su local.
- Subtítulos de **una sola palabra** en el centro y cifras grandes («12.000 €», «4.000 €»).
- Inserta fotos y planos de detalle, con cortes cada 1,7 s.

**17 · Squire, «La barbería no es un cine»** (1.300 «me gusta», orgánico)
- Plano fijo de pódcast, la persona hablando a cámara con la cara grande.
- Subtítulos de 2-3 palabras con la palabra que se dice resaltada en azul, y un emoji de vez en cuando.
- Es una opinión sobre el oficio y no habla de la app.

**30 · Canva con una creadora** (1,5 M de vistas)
- Montaje rápido de su vida real: un collage, el teclado, la pantalla del producto.
- Palabras sueltas con tipografías mezcladas y fondos de color plano con fotos recortadas.
- Corta cada segundo.

## Patrones que repiten los que funcionan

1. **Gancho como situación concreta con contraste o cifra, en el primer fotograma.** Ejemplos: «Dos barberías. Misma calle…», «Si abriera una barbería…», «Cuánto sacas…», «Así es como puedes robar clientes… legalmente».
2. **Narración continua.** La voz no para; el texto en pantalla es esa misma voz, escrita.
3. **Subtítulos sincronizados palabra a palabra**, de dos formas:
   - acumulados arriba, en 2-3 líneas, con la palabra clave en recuadro de color (animados);
   - de 1-3 palabras en el centro, con la palabra actual resaltada (persona a cámara).
4. **Un solo mundo visual por reel.** Un decorado, una calle o un mostrador por los que la cámara se mueve, con elementos que persisten. No son diapositivas sueltas.
5. **Los datos se construyen en pantalla**: contadores que suben, calendarios que se llenan, tarjetas que se apilan. Cada número aparece cuando la voz lo dice.
6. **Personajes y comparación**: Álex, «Barbería Toni» contra «Barbería Leo», o un antes y un después.
7. **El producto entra hacia el 35-45 % del reel, como solución**, dentro de un móvil, con un dedo que toca y una confirmación («¡Cita reservada!»).
8. **Una pausa dramática en el giro**: «¿La diferencia?» o «Pero ahora viene el truco».
9. **Cierre con palabra clave en comentarios** («Comenta CALCULADORA», «Comenta PERFIL»). Los que lo usan tienen de 290 a 1.400 comentarios.
10. **Fondo oscuro con un color de acento.** Encaja con nuestro azul marino y dorado.

## Reglas nuevas del motor (cambian `reglas.mjs` y `build.mjs`)

| Regla | Antes | Ahora |
|---|---|---|
| Voz | Opcional | **Obligatoria y continua**. Sin voz no se monta: como mucho, un borrador para revisar el guion |
| Ritmo | Tiempo de lectura por escena | **Algo cambia cada ≤1 s**. El motor lo comprueba y avisa de los tramos quietos |
| Subtítulos | 4 palabras, abajo | Sincronizados palabra a palabra. Dos estilos: **acumulado arriba con recuadro de acento** o **1-3 palabras en el centro** |
| Estructura | Diapositivas | **Un decorado por reel** con movimientos de cámara; las escenas son posiciones de cámara y elementos que entran y salen |
| Datos | Cifra estática | **Contadores, calendario que se llena, tarjetas que se apilan, móvil con dedo y confirmación** |
| Duración | 15-45 s | **20-60 s**. El gancho sigue en ≤3 s |
| Producto | En cualquier escena | Entra **hacia el 35-45 %**, como solución |
| Cierre | Botón y web | **«Comenta PALABRA»** (la responde Muse, POR CONFIRMAR) más recepzia.com |

## Tres series que propongo

1. **«La hora de la barbería»** (nombre provisional), animación de marca: una sola barbería con su barbero protagonista, y en cada capítulo una hora y un problema (las 21:47 y un mensaje sin contestar, el martes a las 11:00 vacío, la cancelación de las 17:30). La pantalla se parte en «sin Ruby» y «con Ruby» en el giro. Personajes y decorados generados en Google Flow con el mismo estilo, y la interfaz de Ruby animada en un móvil.
2. **«Las cuentas de la barbería»**, datos animados al estilo del 01: cuánto cuesta un hueco vacío, cuánto pierdes por no contestar, cuánto recupera la lista de espera. La agenda llenándose de citas es nuestro producto. Necesita cifras verificables: no inventaremos datos.
3. **Tú a cámara**, como Squire o el 07: opiniones y consejos del oficio en 30-45 s, con subtítulos de 1-3 palabras, insertos de imágenes generadas y, a veces, Ruby en el móvil.

## Generación con IA

- **Imágenes** (Google Flow, cuota gratuita): decorados y personajes con un estilo fijo. Hay que darle imágenes de referencia para que Álex sea siempre el mismo Álex.
- **Vídeo** (Veo en Flow): planos cortos de ambiente, con la cuota gratis mientras alcance.
- **Animación de interfaz, datos y textos**: HyperFrames, con la marca de `brand/`.
- **Etiqueta de IA**: Instagram puede marcar las piezas con imagen o vídeo realista generado. El estilo ilustrado o 3D de marca lo evita en buena parte y además se nota menos como «relleno de IA».

## Pendiente o por confirmar

- **Transcripción automática bloqueada**: el servidor corta la descarga del modelo en el mismo punto, a unos 376 MB. Sin ella no puedo sincronizar los subtítulos con tu voz. Hay que descargar el modelo desde otra red o transcribir en otra máquina.
- Que Muse pueda responder a una palabra clave en los comentarios: POR CONFIRMAR.
- Las cifras de la serie 2 tienen que salir de datos reales o de fuentes citadas.
- **No copiamos.** Usamos los patrones, no las ideas concretas de cada reel (por ejemplo, el «Dos barberías, misma calle» del 06 es de otra marca y no lo usamos).
