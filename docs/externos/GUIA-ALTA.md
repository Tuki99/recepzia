# Guía de alta en Recepzia (Ruby)

**Para quién es:** el dueño o la dueña de un negocio que va a empezar con Ruby, la recepcionista con IA que contesta el WhatsApp del negocio y gestiona la agenda.
**Tiempo:** una cita de unos 30 minutos con Recepzia, más la conexión de WhatsApp, que depende de Meta (de minutos a horas).
**Versión:** borrador del 17-12-2026, escrito a partir de lo que hace hoy el panel (`ruby.recepzia.com`). Lo marcado como **POR CONFIRMAR** todavía no está decidido o comprobado.

> Hoy Ruby está pensada para **barberías**. El panel ya cambia el vocabulario según el tipo de negocio (barbero, estilista, fisioterapeuta, doctor/a…), pero Recepzia solo ofrece hoy el servicio a barberías. Para otros sectores: **POR CONFIRMAR** con Recepzia.

---

## 1. Lo que necesitas tener antes de empezar

| Qué | Para qué | Notas |
|---|---|---|
| **Un número de teléfono para Ruby** | Es el número al que te escribirán los clientes | Debe poder recibir un SMS o una llamada de verificación. **No puede estar en uso en la app de WhatsApp ni en WhatsApp Business** del móvil. Si ya lo usas ahí, hay que darlo de baja de la app antes (lo hace el propio dueño desde la app). Si prefieres conservar tu WhatsApp actual en el móvil, usa un número nuevo para Ruby. |
| **Una cuenta de Facebook / Meta Business** | WhatsApp oficial (la API de Meta) se da de alta en Meta | Puede ser la tuya (tú eres titular) o la de Recepzia. **Quién es titular: POR CONFIRMAR** en tu contrato. |
| **Un método de pago en Meta** | Meta cobra por algunos mensajes (recordatorios y avisos fuera de 24 h, y según volumen también otros) | Lo paga el titular de la cuenta de Meta. **Quién asume este coste: POR CONFIRMAR** en tu contrato. |
| **Un email tuyo** | Será tu usuario del panel y sirve para recuperar la contraseña | Que sea un buzón que leas. |
| **Tu lista de servicios** | Ruby solo ofrece lo que esté dado de alta | Nombre, duración en minutos y precio. Mejor pocos y claros. |
| **Tu equipo y sus horarios** | Ruby solo da citas dentro del horario de cada profesional | Días y horas de cada uno, qué servicios hace cada uno, vacaciones previstas. |
| **Datos del negocio** | Ruby los da a quien pregunta | Teléfono, dirección y ciudad. |
| **Enlace de tu ficha de Google** (opcional) | Para que Ruby pida reseñas después de cada visita | El enlace para «escribir una reseña» de tu ficha. |
| **Telegram** (opcional) | Avisos al momento de citas nuevas y cancelaciones | — |

**Precio:** cuota mensual **[PRECIO POR DECIDIR]** y puesta en marcha **[PRECIO POR DECIDIR]**. Periodo de prueba: el sistema permite una prueba de 14 días por defecto, pero si se ofrece y en qué condiciones está **POR CONFIRMAR**.

---

## 2. Cómo es el proceso (resumen)

1. **Recepzia crea tu negocio** en el sistema y te entrega tu usuario y una contraseña inicial.
2. **Tú (o con nosotros al lado) configuras** servicios, equipo, horarios, datos del negocio y cómo habla Ruby.
3. **Recepzia conecta tu WhatsApp** con la API oficial de Meta y da de alta las plantillas de mensajes.
4. **Prueba final**: un mensaje de verdad, una cita, una cancelación.
5. Ruby empieza a atender.

En la pantalla **Hoy** del panel verás la tarjeta **«Primeros pasos»**. Se rellena sola con lo que de verdad está hecho y desaparece cuando todo está listo. Los pasos marcados con la etiqueta **«Recepzia»** (WhatsApp y recordatorios) los hacemos nosotros.

---

## 3. Paso a paso en el panel

### 3.1 Primer acceso

1. Entra en **https://ruby.recepzia.com** con el email y la contraseña que te hemos dado.
2. Ve a **Ajustes → Cuenta** y cambia la contraseña (mínimo 10 caracteres).
3. Si un día la olvidas: en la pantalla de entrada, «¿Has olvidado tu contraseña?». Te llega un enlace por email que vale 30 minutos.

### 3.2 Datos del negocio

**Ajustes → Negocio**: nombre, eslogan, teléfono, ciudad, dirección y colores.
Rellena sí o sí **teléfono y dirección**: Ruby se los da a quien pregunte dónde estáis. Pulsa **Guardar cambios** (abajo).

### 3.3 Servicios

**Equipo → Servicios** (en el móvil, en el menú de tu cuenta, el botón con tus iniciales).

- **Nuevo servicio**: nombre, precio y duración.
- El precio y la duración se cambian en la propia fila y se guardan con **Guardar**.
- Un servicio **desactivado** no se borra: Ruby simplemente deja de ofrecerlo.
- Si un servicio dice «Nadie lo tiene asignado», ningún profesional lo hace y Ruby no podrá darlo. Asígnalo en Equipo.

Ejemplo (ficticio): «Corte · 30 min · 15 €», «Barba · 20 min · 10 €», «Corte + barba · 45 min · 22 €».

### 3.4 Equipo y horarios

**Equipo → Barberos** (el nombre cambia según tu sector).

Para cada profesional:
1. **Alta**: nombre, puesto y teléfono interno (no lo ven los clientes) y los **servicios que hace**.
2. **Horario semanal**: franjas por día (puedes poner dos franjas, por ejemplo mañana y tarde). **Sin horario, Ruby no le da citas.**
3. **Días no disponibles**: vacaciones, médico, etc.
4. **Acceso al panel** (opcional): «Crear acceso» con un usuario y una contraseña temporal, para que vea su agenda en el móvil.

Abajo, en **«Cierres de toda la barbería»**, apunta festivos o días que cerráis todos.

### 3.5 Cómo habla Ruby

**Ajustes → Recepcionista**:

- **Su nombre** (por defecto «Ruby») y **tono**: cercano (tutea, con emojis), formal (de usted) o neutro.
- **Saludo** propio, si quieres. Puedes usar `{nombre}` y `{negocio}`.
- **Instrucciones**: reglas de tu casa que Ruby seguirá siempre. Ejemplo ficticio: «Los tintes solo los hace Marco. Recomienda venir 5 minutos antes.»
- **Horario de atención del WhatsApp**: si lo dejas vacío, Ruby contesta **24 horas**. Si marcas días y horas, fuera de ese horario solo responde con el **mensaje de cerrado** (como mucho una vez cada 2 horas por chat) y **no da citas**.
- **Antelación mínima** para reservar (sin margen, 30 min, 1, 2 o 4 horas).
- **Cancelar por WhatsApp hasta…** (siempre, o 2, 4, 12 o 24 horas antes).
- **Validez de la oferta de un hueco libre** (15, 30 o 60 minutos): el tiempo que tiene un cliente de la lista de espera para decir que sí antes de que Ruby pase al siguiente.

### 3.6 Avisos, fidelidad y permisos del equipo

**Ajustes → Avisos y fidelidad**:

- **Recuperación de huecos** (lista de espera): activada por defecto.
- **Recordatorios de cita**: por defecto, **uno, 24 horas antes**. Para tener también uno 2 horas antes hay que escribir `24,2`. Ojo: hoy ese campo solo aparece **si activas «Resumen diario al dueño»**. Si no lo ves, pídeselo a Recepzia.
- **Resumen diario al dueño** por WhatsApp a tu móvil, a la hora que elijas.
- **Informe semanal** (lunes por la mañana, por email y por Telegram si lo tienes).
- **Pedir reseña en Google**: hora y media después de una cita terminada, como mucho una vez cada 3 meses por cliente. Pega el enlace de tu ficha.
- **Fidelidad por sellos**: cada visita terminada suma un sello; eliges cuántas visitas y el premio.
- **Bloqueo automático por faltas de respeto**.
- **Qué puede hacer tu equipo**: ver todas las agendas, crear citas, editar fichas de cliente, gestionar su propio horario, ver teléfonos de clientes, ver ingresos.

### 3.7 Telegram (opcional)

**Ajustes → Telegram → Vincular mi Telegram**. Abre el enlace en el móvil, pulsa **Start** y el panel lo detecta solo. Recibirás citas nuevas, cancelaciones y el resumen del día, y podrás escribir `/status`.

---

## 4. Conexión de WhatsApp (API oficial de Meta)

**Lo hace Recepzia contigo.** En tu panel solo verás el estado («Conectado» o «Pendiente») en **Ruby → Probar a Ruby**. Las claves técnicas solo las ve y las edita el equipo de Recepzia.

Qué ocurre, para que sepas qué te pediremos:

1. **App y cuenta de WhatsApp Business en Meta.** Se crea en developers.facebook.com con la cuenta de empresa que acordemos.
2. **Alta del número.** Meta envía un **código por SMS o llamada** al número de Ruby. **Ten el teléfono a mano** ese día.
3. **Clave permanente.** Recepzia genera una clave de acceso que no caduca (la de prueba de Meta dura 24 horas y no sirve).
4. **Webhook.** Se indica a Meta que los mensajes lleguen a Ruby y se suscribe el campo «messages».
5. **Plantillas de mensajes.** WhatsApp solo deja escribir a un cliente con texto libre si él te ha escrito en las **últimas 24 horas**. Fuera de ese plazo hacen falta **plantillas aprobadas por Meta**. Ruby usa estas:

| Plantilla | Para qué | Tipo en Meta |
|---|---|---|
| Recordatorio de cita | Recordar la cita con botones «Confirmo» / «No puedo ir» | Utilidad |
| Oferta de hueco | Ofrecer un hueco liberado a alguien de la lista de espera | Utilidad |
| Cambio de cita | Avisar de que movéis una cita | Utilidad |
| Aviso de retraso | Avisar de que vais con retraso | Utilidad |
| Petición de reseña | Pedir reseña en Google | Marketing (cuesta más y el cliente puede silenciarla) |
| Resumen diario | Tu resumen del día en tu móvil | Utilidad |

Meta tarda **de minutos a horas** en aprobarlas. **Mientras no estén aprobadas**, los recordatorios, ofertas de hueco, avisos y resúmenes **solo llegan a quien haya escrito en las últimas 24 horas**.

> Estado actual: la cuenta de Meta de Recepzia **aún no está creada**, así que los plazos reales de alta están **POR CONFIRMAR**.

---

## 5. Prueba final (10 minutos)

Antes de conectar WhatsApp ya puedes probar en **Ruby → Probar a Ruby**: es un simulador donde hablas como si fueras un cliente. **Las citas que cierres ahí aparecen de verdad en tu agenda**; bórralas o cancélalas después.

Con WhatsApp ya conectado:

1. Desde un móvil que **no** sea el de Ruby, escribe «hola» al número del negocio. Ruby debe saludar con el nombre del negocio en pocos segundos.
2. Pide una cita (ejemplo ficticio: «un corte mañana por la tarde con Marco»). Ruby te pide nombre y apellidos si eres nuevo, te resume la cita y la cierra solo cuando dices que sí.
3. Comprueba que la cita aparece en **Agenda** y en **Hoy**.
4. Cancélala escribiendo a Ruby y comprueba que el hueco queda libre.
5. Opcional, para ver la recuperación de huecos: apunta a otro móvil de prueba en **Clientes → En espera**, con una franja que incluya ese hueco, y cancela de nuevo. Ese móvil debe recibir la oferta. Sin plantilla aprobada, solo le llega si ha escrito a Ruby en las últimas 24 horas.
6. Mira la conversación en **Ruby → Conversaciones**.

Si Ruby no contesta, avisa a Recepzia: **hola@recepzia.com** o **611 43 91 61** (L-V 9:00-19:00).

---

## 6. Después del alta

- La **primera semana**, revisa **Ruby → Conversaciones** cada día o dos y corrige las instrucciones de Ruby si algo no te gusta.
- Si un chat aparece como **«Atiendes tú»**, es que Ruby ha pasado la conversación a una persona (el cliente lo pidió, se enfadó o Ruby no lo resolvió en dos intentos). **Ruby no vuelve a contestar en ese chat hasta que la reactives.**
- Tus datos son tuyos: en **Clientes** puedes descargar todos tus clientes en CSV (Excel) cuando quieras.
- **Migración de datos** desde otra agenda (Booksy, Excel, cuaderno…): el panel no tiene hoy una herramienta de importación para el dueño. Cómo se hace y qué cuesta: **POR CONFIRMAR** con Recepzia.
