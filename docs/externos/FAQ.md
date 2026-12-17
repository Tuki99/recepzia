# Preguntas frecuentes de negocios — Recepzia (Ruby)

Borrador del 17-12-2026. Las respuestas describen lo que hace **hoy** el producto, no lo previsto. Lo que todavía no está decidido aparece como **POR CONFIRMAR** o **[PRECIO POR DECIDIR]**.

---

## Qué es y qué hace

**¿Qué es Ruby?**
Una recepcionista con IA que contesta el WhatsApp de tu negocio. Da, cambia y cancela citas en tu agenda, manda recordatorios y, cuando alguien cancela, ofrece el hueco a tu lista de espera. Con ella tienes un panel web (`ruby.recepzia.com`) con agenda, clientes, conversaciones y cifras del negocio.

**¿Para qué negocios sirve?**
Hoy, **barberías**. El panel ya adapta el vocabulario a otros sectores (peluquería, estética, dental, fisioterapia…), pero el servicio solo se ofrece a barberías. Para otros sectores: **POR CONFIRMAR**.

**¿Es un menú de botones?**
No. Ruby entiende mensajes escritos con naturalidad y también notas de voz, si la transcripción está activa (**POR CONFIRMAR**). Dos casos en los que contesta en **modo básico**, más simple y guiado:
- si el negocio pasa de su **límite diario de respuestas con IA** (de fábrica, 200 al día);
- si falla el servicio de IA.

**¿Contesta llamadas?**
No. Solo WhatsApp. Las llamadas no existen hoy en el producto.

**¿Tiene chat para mi web?**
**Hoy no.** El producto actual solo atiende WhatsApp. (Ver CONTRADICCIONES.md: la web lo anuncia.)

**¿Atiende 24 horas?**
Sí, si lo dejas así (es el valor de fábrica). Puedes poner un **horario de atención**: fuera de él, Ruby solo responde con un mensaje de «cerrado» y no da citas.

**¿En qué idioma habla?**
En español, siempre.

**¿Los clientes saben que hablan con una IA?**
Ruby no lo dice por su cuenta al saludar. Si se lo preguntan, responde que es el asistente virtual del negocio. La política de privacidad del servicio explica que es un asistente automatizado. Si debe avisarlo siempre desde el primer mensaje: **POR CONFIRMAR** (ver CONTRADICCIONES.md).

**¿Puede hablar una persona en vez de Ruby?**
Sí. En **Ruby → Conversaciones** pausas a Ruby en un chat y contestas tú. Ruby también pasa el chat a una persona y te avisa si el cliente lo pide, se enfada o no lo resuelve en dos intentos. **Después tienes que reactivarla tú** en ese chat.

**¿Puede Ruby inventarse huecos o precios?**
Está programada para no hacerlo. Los huecos salen siempre de tu agenda y los precios de tu lista de servicios. Antes de crear, mover o cancelar una cita, pide confirmación al cliente.

---

## WhatsApp

**¿Puedo usar mi número de WhatsApp de siempre?**
Sí, pero ese número **dejará de funcionar en la app de WhatsApp del móvil**: se usa con la API oficial de Meta y no puede estar en la app a la vez. Si quieres seguir usando tu WhatsApp en el móvil, usa un número nuevo para Ruby.

**¿Es WhatsApp oficial?**
Sí, la API oficial de WhatsApp Business (Meta).

**¿Quién lo conecta?**
Recepzia, en la puesta en marcha. Tú solo necesitas tener a mano el teléfono para recibir el código de verificación.

**¿Cuesta algo WhatsApp aparte?**
Meta cobra por algunos mensajes, por ejemplo los recordatorios a clientes que no han escrito en 24 horas y, según el volumen, también otros. **Quién paga ese coste y si va incluido en la cuota: POR CONFIRMAR.**

**¿Por qué un cliente no ha recibido el recordatorio?**
WhatsApp solo deja escribir con texto libre a quien te ha escrito en las últimas 24 horas. Para el resto hacen falta **plantillas aprobadas por Meta**, que da de alta Recepzia. Mientras no estén aprobadas, los recordatorios y las ofertas de hueco solo llegan a quien haya escrito hace poco.

---

## Agenda, recordatorios y lista de espera

**¿Puede reservar con un barbero concreto?**
Sí. El cliente pide con quién; si le da igual, Ruby elige al primero libre.

**¿Cuándo se envían los recordatorios?**
De fábrica, **uno, 24 horas antes**, que pide responder «SÍ» para confirmar o «CANCELAR». Puedes añadir otro, por ejemplo 2 horas antes, en Ajustes. Hoy ese campo solo aparece si activas el resumen diario (fallo conocido; Recepzia puede ajustarlo por ti).

**¿Cómo funciona la lista de espera?**
Si Ruby no encuentra hueco, ofrece al cliente apuntarse (solo lo apunta si acepta). Cuando alguien cancela, Ruby busca en la lista a quien encaje en ese hueco: el servicio lo hace ese profesional y la hora está en su franja. Le ofrece el hueco **a una persona cada vez**:
- van primero quienes pueden recibir el mensaje en ese momento;
- después, quien pidió a ese profesional;
- después, los priorizados, los VIP y los clientes con más visitas.

Si no contesta en el tiempo que fijes (15 minutos de fábrica), pasa al siguiente. Si dice «sí», la cita se crea sola. También puedes apuntar y dar citas a mano desde **Clientes → En espera**.

**¿Qué pasa si un cliente no viene?**
Lo marcas como «No vino» y queda en su ficha. Las citas confirmadas que ya pasaron se dan por terminadas solas a las 3 horas de acabar.

**¿Puedo poner un plazo para cancelar?**
Sí: en Ajustes, «Cancelar por WhatsApp hasta…» (siempre, o 2, 4, 12 o 24 horas antes). También hay antelación mínima para reservar.

**¿Puedo cobrar una señal al reservar?**
No. El producto no cobra pagos ni señales.

---

## Equipo y panel

**¿Mis barberos pueden entrar al panel?**
Sí, cada uno con su usuario. Tú decides qué ven y qué hacen:
- si ven todas las agendas o solo la suya;
- si crean citas;
- si editan fichas;
- si cambian su horario;
- si ven teléfonos e ingresos.

Las conversaciones de WhatsApp y la lista de espera son solo del dueño.

**¿Funciona en el móvil?**
Sí. El panel funciona en el navegador del móvil, con una barra inferior y un botón central para crear citas. Una app nativa en las tiendas: no existe hoy.

**¿Puedo cambiar precios o horarios sin entrar en cada pantalla?**
Sí, con el **Asistente**. Ejemplo: «sube el corte a 16 €». Te propone el cambio y solo se aplica cuando pulsas Confirmar.

**¿Recibo avisos en el móvil?**
Sí:
- por **Telegram**, si lo vinculas: citas nuevas, cancelaciones y el resumen del día;
- por **WhatsApp**, el resumen diario, si lo activas;
- por **email**, el informe semanal de los lunes.

**¿Pide reseñas en Google?**
Si lo activas y pegas el enlace de tu ficha, sí: hora y media después de una cita terminada, como mucho una vez cada 3 meses por cliente.

**¿Tiene programa de fidelidad?**
Sí, de sellos: cada visita terminada suma uno y tú decides cuántos hacen falta y el premio. Ruby se lo recuerda al cliente.

---

## Precio y contrato

**¿Cuánto cuesta?**
Cuota mensual **[PRECIO POR DECIDIR]** y puesta en marcha **[PRECIO POR DECIDIR]**. La web publica hoy unas cifras, pero los precios están sin decidir (ver CONTRADICCIONES.md).

**¿Hay planes distintos?**
**POR CONFIRMAR.** Hoy el producto funciona igual para todos los clientes; no hay funciones que dependan del plan.

**¿Hay permanencia?**
La web dice «sin permanencia». Condiciones contractuales: **POR CONFIRMAR**.

**¿Hay prueba gratis?**
El sistema permite una prueba (14 días de fábrica). Si se ofrece y en qué condiciones: **POR CONFIRMAR**.

**¿Hay límite de conversaciones?**
Hay un límite técnico diario de respuestas con IA (200 al día de fábrica, ajustable por Recepzia). Si se supera, Ruby sigue contestando, pero en modo básico. Un límite comercial por plan: **POR CONFIRMAR**.

---

## Datos y privacidad

**¿De quién son los datos de mis clientes?**
Tuyos. Tú eres el responsable del tratamiento y Recepzia (Soluciones Internet S.L.) actúa como encargado. Puedes descargar tus clientes en CSV cuando quieras. El contrato de encargo del tratamiento: **POR CONFIRMAR**.

**¿Dónde se guardan?**
En un servidor de Recepzia. Los mensajes pasan por WhatsApp (Meta). Para entenderlos, Ruby usa un servicio de IA externo (Anthropic, Claude). Si está activa la transcripción de notas de voz, el audio se envía a OpenAI. **POR CONFIRMAR**: la ubicación exacta de cada proveedor y su mención en la política de privacidad (ver CONTRADICCIONES.md).

**¿Qué guarda Ruby de mis clientes?**
Nombre, teléfono, sus citas, el historial de la conversación y notas cortas útiles, por ejemplo su profesional favorito. Está programada para **no** guardar datos sensibles como salud (salvo alergias a productos), religión o política.

**¿Puedo traer mis clientes de otra agenda?**
El panel no tiene hoy una herramienta de importación. Cómo se hace la migración y qué cuesta: **POR CONFIRMAR**.

**¿Y si me doy de baja?**
Descarga antes tus clientes en CSV. Qué pasa después con los datos y en qué plazo: **POR CONFIRMAR**.

---

## Soporte

**¿Con quién hablo si algo falla?**
**hola@recepzia.com** · **611 43 91 61**. La web publica un horario de lunes a viernes, de 9:00 a 19:00. Tiempos de respuesta garantizados: **POR CONFIRMAR**.
