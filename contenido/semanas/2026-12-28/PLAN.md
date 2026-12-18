# Semana del 28 de diciembre de 2026 al 3 de enero de 2027 (todos los sectores)

Decidido con Alberto el 18-dic: desde esta semana la cuenta habla a **todos los negocios con cita**. Los 9 sectores de la app son barbería, peluquería, estética, dental, fisio, tatuaje, taller, clínica y otro (`lib/vertical.ts`).

Cómo se hace sin diluir el mensaje:
- Cada pieza habla de un problema común (mensajes sin contestar, huecos, reseñas).
- Los ejemplos rotan de sector dentro de la misma pieza: corte, tratamiento, sesión de fisio, revisión del taller.
- En las clínicas nunca aparecen datos de salud, ni de ejemplo.
- Los hashtags mezclan oficios. Las palabras del pie de foto llevan el sector para el buscador.

Lo que hay que vigilar: si la encuesta del lunes dice que casi todos los que siguen la cuenta son de un sector, ese sector gana peso en la semana siguiente.

## 1. Calendario de la cuenta de Recepzia

| Día | Hora | Pieza | Estado |
|---|---|---|---|
| Lun 28 | 21:00 | **Reel 4 · «Manos ocupadas»** (barbero, esteticista, fisio y mecánico) | Faltan tu voz y 4 imágenes |
| Mar 29 | 13:30 | **Carrusel 3 · «Un hueco libre al día»** (la cuenta por sector) | Listo, con portada en vídeo |
| Mié 30 | 21:00 | **Reel 8 · «Propósitos de 2027 de un negocio con cita»** | Falta tu voz |
| Jue 31 | 12:00 | Solo historia: «Feliz 2027» | Lista |
| Vie 1 | — | Nada (festivo) | — |
| Sáb 2 | 13:30 | **Carrusel 4 · «Cómo pedir una reseña sin ser pesado»** (barbería, estética y taller) | Listo, con portada en vídeo |
| Dom 3 | 20:30 | **Reel 5 · «"Un bot no entiende a mis clientes"»** (barbería y taller) | Faltan tu voz y 2 imágenes |

POR CONFIRMAR: las horas, como la semana anterior.

## 2. Lo que grabas

Se puede grabar todo junto con lo de la semana del 21. Un archivo por reel.

**Reel 4 · «Manos ocupadas»** (unos 40 s)
> Tienes las manos ocupadas. Una clienta con el esmalte a medias. Un paciente en la camilla. Un coche en el elevador. Un degradado a medio hacer. Y el móvil vibra. Una vez. Dos. Cinco. No puedes mirarlo. Cuando acabas, dos de esos cinco ya han reservado en otro sitio. Con Recepzia, mientras trabajas, cada mensaje recibe respuesta: ofrece tus horas libres y deja la cita apuntada. Tú solo levantas la vista cuando suena la campana. Comenta CITA y te enseñamos cómo queda en tu negocio.

**Reel 8 · «Propósitos de 2027»** (unos 35 s)
> Propósitos de dos mil veintisiete de cualquier negocio con cita. Cinco: no contestar «llámame». Cuatro: confirmar todas las citas la víspera. Tres: no perder ni una cancelación. Dos: dejar de contestar el móvil con las manos mojadas. Y uno: contestar a todos los mensajes, también a los de las once de la noche. El uno es el más difícil. Por eso existe Recepzia. Guárdalo y mándaselo a quien más lo necesite.

**Reel 5 · «"Un bot no entiende a mis clientes"»** (unos 40 s)
> «Un bot no entiende a mis clientes». Vale. Mira. «Ey, ¿tienes un huequito mañana pa' un degradado?». «¡Claro! Mañana a las 11:30 o a las 17:00. ¿Cuál te va mejor?». Otro: «¿Me podéis mirar un ruidito que hace el coche al frenar?». «Sí: el jueves a las 9:00 tenemos hueco para revisarlo. ¿Te lo apunto?». Entiende el huequito, el degradado y el ruidito. Y si algo no lo tiene claro, te lo pasa a ti. Comenta CITA y pruébalo tú.

Comprobado el 18-dic en el código de producción: el asistente pasa la conversación a una persona (herramienta `pasar_con_humano`) si el cliente lo pide, está molesto o no se resuelve en dos intentos.

## 3. Imágenes que faltan

Los reels usan fotos generadas, como las del piloto 004. Prompts para Google Flow (Nano Banana), en vertical 9:16, sin texto ni logotipos:

1. **Manicura**: «manos de una esteticista pintando las uñas de una clienta en un centro de estética de barrio en España, el móvil vibrando sobre la mesa con la pantalla encendida, luz cálida, foto realista».
2. **Fisio**: «fisioterapeuta trabajando la espalda de un paciente tumbado en la camilla, el móvil encendido sobre una repisa al fondo, consulta pequeña y luminosa en España, foto realista, sin caras reconocibles».
3. **Taller**: «mecánico bajo un coche levantado en el elevador de un taller de barrio en España, el móvil encendido sobre el banco de trabajo, luz de fluorescente, foto realista».
4. **Barbería**: «barbero haciendo un degradado con la máquina, el móvil vibrando en el mostrador junto a peines y tijeras, barbería de barrio en España, foto realista».
5. **Reel 5**: la 4 y la 3 sirven también.

POR CONFIRMAR: quién las genera. Si me las pasas, las meto. Si no, el reel se monta con los huecos marcados y la voz guía.

## 4. Historias de la cuenta de Recepzia

| Día | Historia | Sticker |
|---|---|---|
| Lun 28 | «¿Qué negocio tienes?» | Encuesta: «Barbería o peluquería» / «Estética» / «Clínica o fisio» / «Taller o tatuaje» |
| Lun 28 | El reel, compartido (21:05) | — |
| Mar 29 | «¿Cuánto cuesta un servicio en tu negocio?» | Caja de preguntas. Contesta en privado a cada uno con su cuenta: precio × 240 |
| Mar 29 | El carrusel, compartido (13:35) | — |
| Mié 30 | «¿Cuándo se pide la reseña?» | Test: «El mismo día» (correcta) / «A la semana» |
| Mié 30 | El reel, compartido (21:05) | — |
| Jue 31 | «Feliz 2027» | — |
| Sáb 2 | «¿Qué es lo que más te cuesta de la agenda?» | Caja de preguntas |
| Sáb 2 | El carrusel, compartido (13:35) | — |
| Dom 3 | El reel, compartido (20:35) | — |

## 5. Tu cuenta personal (captación)

Desde el lunes 28, 5 mensajes al día. Ninguno el 31 ni el 1. La lista de unas 30 negocios de tu zona, mezclando sectores, la haces la semana del 21.

Borradores para cambiarlos con tus palabras. No prometen nada que esté por confirmar:

- **Barbería o peluquería**: «¡Hola! Soy Alberto. Estoy montando Recepzia, una recepcionista que contesta el WhatsApp de la barbería y da las citas mientras tú cortas. ¿Te lo enseño en 10 minutos y me dices qué te parece?»
- **Estética**: «¡Hola! Soy Alberto. He visto vuestro trabajo y me encanta. Estoy montando Recepzia: contesta el WhatsApp del centro y da las citas mientras estás con una clienta. ¿Te lo enseño en 10 minutos?»
- **Clínica, dentista o fisio**: «¡Hola! Soy Alberto, de Recepzia. Contesta el WhatsApp de la consulta y da las citas, también fuera de horario. ¿Os lo enseño en 10 minutos?»
- **Taller**: «¡Hola! Soy Alberto. Estoy montando Recepzia: contesta el WhatsApp del taller y da cita para revisiones mientras estás con un coche. ¿Te lo enseño en 10 minutos?»
- **Tatuaje**: «¡Hola! Soy Alberto. Estoy montando Recepzia: contesta el WhatsApp del estudio y da las citas mientras tatúas. ¿Te lo enseño en 10 minutos?»

En clínicas y consultas, la demo no usa datos de pacientes, ni de ejemplo.

## 6. Textos para pegar

**Reel 4 · «Manos ocupadas»** (lunes 28)
> Cuando tienes las manos ocupadas, el WhatsApp espera. Y el cliente no. 📱
> Recepzia contesta por ti en segundos y deja la cita apuntada.
> Comenta CITA y te enseñamos cómo queda en tu negocio.
> #barberia #estetica #fisioterapia #taller #agendadecitas #whatsappbusiness

**Carrusel 3 · «Un hueco libre al día»** (martes 29): [c03-hueco/PIE.txt](../../carruseles/c03-hueco/PIE.txt).

**Reel 8 · «Propósitos de 2027»** (miércoles 30)
> Propósitos de 2027 de cualquier negocio con cita. ¿Cuál es el tuyo? 🥂
> Guárdalo y mándaselo a quien más lo necesite.
> #propositos2027 #barberia #estetica #taller #fisioterapia #autonomos

**Carrusel 4 · «Reseñas»** (sábado 2): [c04-resenas/PIE.txt](../../carruseles/c04-resenas/PIE.txt).

**Reel 5 · «Un bot no entiende a mis clientes»** (domingo 3)
> «Un bot no entiende a mis clientes». Mira cómo contesta al «huequito», al «degradado» y al «ruidito» del coche. 👀
> Comenta CITA y pruébalo tú.
> #barberia #taller #inteligenciaartificial #whatsappbusiness #agendadecitas
