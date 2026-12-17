# Manual del panel de Ruby

**Dirección:** https://ruby.recepzia.com
**Para quién es:** el dueño del negocio y su equipo (barberos o profesionales).
**Versión:** borrador del 17-12-2026, escrito a partir del código del panel en producción. Los nombres de los menús son los que aparecen hoy en pantalla. Donde pone «barbero», en otros sectores el panel dice «estilista», «fisioterapeuta», etc.

---

## 0. Roles: qué ve cada uno

Hay dos tipos de usuario del negocio (más el de Recepzia, que no se explica aquí):

| | **Dueño** | **Barbero** (profesional con acceso) |
|---|---|---|
| Menú principal | Hoy · Agenda · Clientes · Ruby | Mi día · Agenda · Clientes · Asistente |
| Menú «Gestión» / «Lo tuyo» | Negocio · Equipo · Ajustes · Ayuda | Mi horario · Mis números · Ayuda |
| Conversaciones de WhatsApp | Sí | **No** |
| Lista de espera | Sí | No |
| Servicios, equipo, ajustes | Sí | No |
| Ingresos y actividad | Sí | Solo sus números, y los importes solo si el dueño lo permite |

Lo que puede hacer el barbero lo decide el dueño en **Ajustes → Avisos y fidelidad**. Valores de fábrica:

| Permiso | De fábrica |
|---|---|
| El equipo ve todas las agendas | **No** (cada uno ve solo las suyas) |
| El equipo puede crear citas | **Sí** |
| El equipo edita fichas de cliente | **No** |
| Cada uno gestiona su horario | **No** |
| El equipo ve teléfonos de clientes | **Sí** (si se apaga, se ven enmascarados) |
| Barberos ven ingresos | **No** |

Bloquear clientes, marcarlos VIP y borrarlos es siempre solo del dueño.

**En el móvil**, la barra inferior tiene Hoy, Agenda, **+ Cita** (en el centro, si tienes permiso para crear citas), Clientes y Ruby. El resto (Negocio, Equipo, Ajustes, Ayuda) está en el menú de tu cuenta, el botón con tus iniciales.

**En todo el panel:**
- **Buscador** (arriba): clientes, citas y pantallas.
- **Campana**: citas nuevas, cancelaciones, «no vino», huecos ofrecidos y recuperados, altas en lista de espera, chats que te necesitan y clientes bloqueados.

---

## 1. Hoy (dueño) / Mi día (barbero)

La pantalla de inicio. Las flechas de arriba cambian de día.

- **Aviso «Ruby te necesita»**: hay chats que Ruby ha pasado a una persona y tienen mensajes sin leer. Tócalo para ir a ellos.
- **Cifras del día**:
  - **Citas hoy**, comparadas con el mismo día de la semana pasada, y cuántas están sin confirmar.
  - **Facturación prevista** y lo ya cobrado. Solo la ve quien puede ver ingresos.
  - **Recuperado por Ruby** este mes: importe y número de huecos rescatados de la lista de espera.
  - **Ocupación**: el porcentaje del horario de hoy que está reservado y el tiempo libre que queda.
- **En la silla**: qué hace cada profesional ahora mismo (cliente, servicio y minutos que quedan) o cuál es su siguiente cita. Botones:
  - **Ha venido / Terminada**: al terminar, suma la visita y el sello de fidelidad.
  - **No vino**.
  - **Voy con retraso**: eliges los minutos, ves a quién se avisa y Ruby les manda un WhatsApp.
- **Bandeja de Ruby** (solo dueño): las últimas 5 conversaciones.
- **Agenda del día en barras** (en el ordenador): una fila por profesional. Colores: hecha, por venir, sin confirmar, recuperada por Ruby y la línea de «ahora».
- **Lo siguiente** (en el móvil, y para el barbero también en el ordenador): las próximas citas.
- **Primeros pasos** (solo dueño, mientras falte algo): datos del negocio, servicios, equipo y horarios, WhatsApp, recordatorios y reseñas. Desaparece sola cuando todo está hecho.

---

## 2. Agenda

Tiene dos pestañas: **Calendario** y **Lista de citas**.

### 2.1 Calendario

- Vistas: **Día, Semana, Quincena y Mes**.
- En la vista de día hay una columna por profesional y fichas para filtrar por persona. Los **huecos libres** salen con **raya discontinua**: tócalo y se abre una cita nueva ya rellenada.
- Arriba se ven citas, ocupación, tiempo libre e importe previsto.
- Un día sin nadie trabajando aparece como **«Cerrado»**.
- El barbero, salvo permiso, solo ve su columna.

### 2.2 Lista de citas

- Filtros: **Cuándo** (hoy, próximas, pasadas, todas), **Estado** (pendientes, confirmadas, completadas, canceladas, no vino) y **profesional**.
- Las citas que vienen de la lista de espera llevan la etiqueta **«RECUPERADA»**.

### 2.3 Una cita

Al tocar una cita ves sus datos, la nota de la cita, la ficha del cliente con sus últimas visitas y «Lo último con Ruby» (el chat). Acciones:

| Acción | Qué hace |
|---|---|
| **Confirmar** | Pasa de «sin confirmar» a «confirmada». |
| **Vino** | La marca como terminada y suma la visita y el sello. |
| **No vino** | Queda en la ficha del cliente. Tiene **Deshacer**. |
| **Mover de hora** | Eliges día, persona y hueco. Opcionalmente, Ruby avisa al cliente. |
| **Repetir** | Crea la misma cita la semana siguiente, mismo hueco. |
| **Cancelar** | Cancela y **ofrece el hueco a la lista de espera**. |

Las citas **confirmadas** cuya hora de fin pasó hace más de 3 horas se dan por **terminadas solas**. Las «sin confirmar» no se tocan.

### 2.4 Nueva cita

Botón **+ Cita** o **Nueva cita**: servicio → con quién (o «El primero libre») → día y hora → nombre, teléfono y una nota opcional.
También hay un botón para **apuntar a alguien que acaba de entrar sin cita**.

---

## 3. Clientes

### 3.1 Lista

- Búsqueda por nombre o teléfono (por teléfono solo si puedes ver teléfonos).
- Filtros: **Todos, VIP, Con ausencias, Nuevos este mes**. Orden: «Mejores», entre otros.
- Etiquetas: **Bloqueado** y **Premio** (le toca premio de fidelidad).
- **Descargar CSV** (solo dueño): todos tus clientes en un archivo que abre Excel.
- **Nuevo cliente** (dueño, o barbero con permiso).

### 3.2 Ficha de cliente

- Cifras: visitas, **cada cuánto viene**, **qué suele pedir**, gastado (si ves ingresos), «no vino» y sellos.
- Sus citas, próximas y anteriores. El barbero sin permiso solo ve las citas que ha tenido con él.
- **Datos y notas**: nombre, teléfono, email, cumpleaños, profesional habitual y notas para el equipo. También aparece **lo que Ruby recuerda** de ese cliente: notas cortas que Ruby guarda sola, por ejemplo su profesional favorito.
- Acciones del dueño: **Marcar VIP**, **Bloquear / Desbloquear** (a un cliente bloqueado Ruby no le contesta) y borrar.

### 3.3 En espera (lista de espera) — solo dueño

Pestaña **Clientes → En espera**.

- Quién espera hueco: servicio, con quién («cualquier barbero» o uno concreto), cuántas visitas tiene y desde cuándo espera.
- Estados: **esperando** u **Oferta enviada**.
- Acciones: **Apuntar cliente**, **Dar cita** (crea la cita a mano), **Priorizar** y **Quitar**.

**Cómo elige Ruby a quién ofrecer un hueco** cuando alguien cancela:
1. Solo entra quien pidió un servicio que hace **ese** profesional, que **cabe** en el hueco y cuya franja deseada incluye esa hora.
2. Van primero los que **pueden recibir el mensaje ya**: han escrito en las últimas 24 horas, o el negocio tiene aprobada la plantilla de oferta.
3. Después, quien pidió **a ese profesional**.
4. Después, los **priorizados** a mano, los **VIP**, los que **más visitas** tienen y, por último, el que **lleva más tiempo** esperando.

Se ofrece a **una persona cada vez**. Si no contesta en el tiempo fijado en Ajustes (15 minutos de fábrica), Ruby pasa al siguiente. Si dice «sí», la cita se crea sola.

---

## 4. Ruby (solo dueño)

Pestañas: **Conversaciones**, **Probar a Ruby** y **Asistente**.

### 4.1 Conversaciones (la bandeja de WhatsApp)

- Filtros: **Todas, Sin leer, Atiendes tú**.
- Cada chat muestra **«Ruby atiende»** o **«Atiendes tú»**.
- **Hablar tú con un cliente**: abre el chat, **pausa a Ruby** en esa conversación y escribe. **Ruby no vuelve sola**: reactívala cuando acabes.
- Ruby pausa un chat por su cuenta y te avisa («Ruby te necesita») cuando el cliente pide una persona, nota enfado o no resuelve lo suyo en dos intentos.
- Si el WhatsApp aún no está conectado, la pantalla lo dice: los chats que veas son de prueba.

### 4.2 Probar a Ruby

- **Simulador**: escribes como si fueras un cliente. Es el mismo motor que atiende tu WhatsApp. **Las citas que cierres aparecen de verdad en tu agenda.**
- Sin WhatsApp conectado, puedes «hablar como» un cliente de la lista de espera para ver cómo le llega una oferta.
- **WhatsApp de tu negocio**: estado de la conexión («Conectado» o «Pendiente»). La conexión la hace Recepzia; el dueño no ve ni edita las claves.

### 4.3 Asistente

Un chat para gestionar el negocio con lenguaje normal.

- **Dueño**: preguntas («¿cuánto hemos facturado esta semana?») y cambios, por ejemplo «sube el corte a 16 €». **El asistente propone el cambio y no se aplica hasta que pulsas Confirmar.** Puede crear, mover o cancelar citas, editar clientes (VIP, bloqueo), crear o cambiar servicios, cambiar horarios y días libres, ajustar la fidelidad, gestionar la lista de espera y pausar o reanudar a Ruby en un chat. **No envía WhatsApps.**
- **Barbero**: «Asistente de jornada», **solo consulta** su agenda, huecos, servicios y clientes. No cambia nada.

---

## 5. Negocio (solo dueño)

Pestañas: **Resumen, Métricas, Ingresos, Actividad**.

### 5.1 Resumen («Así va [mes]»)

Del día 1 a hoy, comparado con el mismo tramo del mes pasado:
- **Facturado** (citas terminadas), **Recuperado por Ruby**, **Reservas por WhatsApp**, **Clientes nuevos** y **No vinieron**.
- Facturación día a día, **por profesional** y **los servicios que más facturan**.
- Accesos directos a las pantallas de gestión.

### 5.2 Métricas

Últimos 6 meses: citas por mes, ingresos del mes, no-shows, porcentaje de reservas por WhatsApp, huecos recuperados, servicios más pedidos y estado de las citas.
**El barbero** entra aquí desde **«Mis números»** y solo ve lo suyo; los importes, solo si el dueño activa «Barberos ven ingresos».

### 5.3 Ingresos

Facturación por mes (6 meses), por profesional **con comisión** y por servicio.
La comisión de cada profesional se pone en su ficha de Equipo y es solo para tus cálculos.

### 5.4 Actividad

Las últimas 80 acciones del negocio: citas creadas, confirmadas, completadas o canceladas, huecos recuperados, clientes nuevos, cambios de servicios y ajustes, y recordatorios enviados. Indica si lo hizo **Ruby** o una persona.

---

## 6. Equipo (solo dueño)

Pestañas: **Barberos** (o el nombre de tu sector) y **Servicios**.

### 6.1 Profesionales

- Arriba: en activo, citas del mes, cuántos tienen acceso al panel, **cuántos no tienen horario** (a esos Ruby no les da citas) y libranzas próximas.
- **Ficha de cada profesional**:
  - **Perfil y servicios**: nombre, puesto, teléfono interno, **comisión (%)** y los servicios que hace.
  - **Acceso individual**: **Crear acceso** con usuario y contraseña temporal, o editarlo.
  - **Disponibilidad y ausencias**: horario semanal (varias franjas por día) y días no disponibles.
- **Cierres de toda la barbería**: festivos y días que cerráis todos.

### 6.2 Servicios

- Cifras del mes: servicios activos, ticket medio y el más pedido.
- Una fila por servicio: **precio y duración editables** (pulsa Guardar), lo que ha rendido este mes, quién lo hace y un interruptor de **activo**.
- «Nadie lo tiene asignado»: ningún profesional lo hace, así que Ruby no puede darlo.

---

## 7. Mi horario (barbero)

- Su semana y sus **días libres y vacaciones**.
- Si el dueño activa «Cada uno gestiona su horario», el barbero los cambia él mismo (solo los suyos). Si no, ve el aviso «Tu horario lo gestiona el dueño».
- Si su usuario no está vinculado a una ficha de profesional, verá un aviso para que el dueño lo vincule. Lo mismo pasa en el Asistente.

---

## 8. Ajustes (solo dueño)

| Pestaña | Qué hay |
|---|---|
| **Negocio** | Nombre, eslogan, teléfono, ciudad, dirección y colores (azul y acento). |
| **Recepcionista** | Nombre y tono de Ruby, saludo, **instrucciones** propias, **horario de atención del WhatsApp** (vacío = 24 h), mensaje fuera de horario, antelación mínima para reservar, hasta cuándo se puede cancelar por WhatsApp y validez de la oferta de un hueco. |
| **Avisos y fidelidad** | Recuperación de huecos, permisos del equipo, bloqueo automático por faltas de respeto, resumen diario al dueño (móvil y hora), **recordatorios de cita** (horas antes, por ejemplo `24,2`), informe semanal, reseñas en Google y fidelidad por sellos. |
| **Telegram** | Vincular, probar aviso y desvincular. |
| **Cuenta** | Cambiar tu contraseña (mínimo 10 caracteres). |

Los cambios de Negocio, Recepcionista y Avisos se guardan con **Guardar cambios**, en la barra de abajo, que avisa si tienes «cambios sin guardar».

**Detalles que conviene saber**
- **Recordatorios:** de fábrica solo hay **uno, 24 horas antes** (`24`). Para dos avisos escribe `24,2`. Hoy el campo **solo se ve si activas «Resumen diario al dueño»**: es un fallo conocido, pide a Recepzia que te lo ajuste si no quieres el resumen. El recordatorio de 24 h pide responder «SÍ» o «CANCELAR»; el de 2 h solo informa.
- **Horario de atención:** fuera de horario Ruby solo contesta el mensaje de cerrado (una vez cada 2 horas por chat) y **no da citas**.
- **Resumen diario y recordatorios** a quien no ha escrito en 24 horas necesitan plantillas aprobadas por Meta (las da de alta Recepzia).

---

## 9. Ayuda

**Ayuda** reúne respuestas cortas para el día a día (llega el cliente, no vino, voy con retraso, mover una cita, dar una cita a mano, huecos libres) y otras distintas para el dueño y para el barbero.
Contacto con Recepzia: **hola@recepzia.com** · **611 43 91 61**. El horario de atención humana que publica la web es de lunes a viernes, de 9:00 a 19:00.

---

## 10. Lo que Ruby hace sola (sin que toques nada)

- **Contesta el WhatsApp** en español: da citas en huecos libres, las cambia y las cancela, apunta a la lista de espera (solo si el cliente acepta) y responde sobre servicios, precios, dirección y horario.
- **Pide confirmación explícita** antes de crear, mover o cancelar una cita.
- **Entiende notas de voz** si el servicio de transcripción está activo (**POR CONFIRMAR** en cada instalación).
- **Envía recordatorios** (ver Ajustes).
- **Ofrece los huecos cancelados** a la lista de espera.
- **Da por terminadas** las citas confirmadas pasadas.
- **Pide reseñas**, **recuerda los sellos** de fidelidad y manda el **resumen diario** y el **informe semanal**, si los activas.
- **Pasa el chat a una persona** cuando hace falta y te avisa.
- Si le preguntan si es una IA, dice que es el **asistente virtual** del negocio.
- **Límite diario de IA**: de fábrica, 200 respuestas con IA al día por negocio. Si se supera, ese día contesta en **modo básico** (respuestas más simples, guiadas) hasta el día siguiente. Recepzia puede cambiar el límite por negocio.
