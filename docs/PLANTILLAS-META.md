# Plantillas de WhatsApp (Meta) para Ruby

Se crean en WhatsApp Manager → Plantillas de mensajes, idioma **Español (es)**.
El **nombre** debe copiarse tal cual en Admin → ficha de la barbería → Plantillas de Meta.
Las **variables** {{1}}…{{n}} van en el orden exacto que manda el código; si no
coinciden, Meta rechaza el envío (código 132000) y el aviso llega a Telegram.

Ruby solo usa la plantilla cuando el cliente **no** ha escrito en las últimas 24 h;
dentro de esa ventana manda texto libre (gratis).

---

## 1. `recordatorio_cita` · Utilidad · clave en la ficha: Recordatorio de cita
**Cuerpo**
> Hola {{1}}, te recordamos tu cita de {{2}} con {{3}}: {{4}}, en {{5}}. ¿Vienes?

**Botones (respuesta rápida):** `Confirmo` · `No puedo ir`

| Variable | Qué es | Ejemplo para Meta |
|---|---|---|
| {{1}} | nombre del cliente | Luis |
| {{2}} | servicio | Corte + Barba |
| {{3}} | profesional | Lucía |
| {{4}} | día y hora | Lunes 23 nov a las 10:30 |
| {{5}} | barbería | Barbería Demo |

Ruby entiende `Confirmo` (confirma la cita) y `No puedo ir` (la cancela y ofrece el hueco).

## 2. `oferta_hueco` · Utilidad · clave: Oferta de hueco (frío)
**Cuerpo**
> Hola {{1}}, se ha liberado un hueco de {{2}} con {{3}}: {{4}}, en {{5}}. Estabas en nuestra lista de espera. ¿Lo quieres?

**Botones:** `Sí, lo quiero` · `No, gracias`

Variables: nombre · servicio · profesional · día y hora · barbería (mismos ejemplos).

## 3. `cambio_cita` · Utilidad · clave: Cambio de cita
**Cuerpo**
> Hola {{1}}, hemos cambiado tu cita de {{2}}: ahora es {{3}}. Si no te va bien, responde a este mensaje y lo arreglamos. {{4}}

| Variable | Ejemplo |
|---|---|
| {{1}} nombre | Luis |
| {{2}} servicio | Corte |
| {{3}} nueva fecha y profesional | el lunes 23 a las 11:00 con Álvaro |
| {{4}} barbería | Barbería Demo |

## 4. `aviso_retraso` · Utilidad · clave: Aviso de retraso
**Cuerpo**
> Hola {{1}}, {{2}} va con unos {{3}} minutos de retraso. Tu cita de las {{4}} empezará hacia las {{5}}. Perdona las molestias.

Variables: nombre (Luis) · profesional (Álvaro) · minutos (15) · hora prevista (10:30) · nueva hora (10:45).

## 5. `pedir_resena` · Marketing · clave: Petición de reseña
**Cuerpo**
> ¡Gracias por venir, {{1}}! Si te ha gustado tu visita a {{2}}, nos ayudas mucho dejando una reseña aquí: {{3}}

Variables: nombre (Luis) · barbería (Barbería Demo) · enlace (https://g.page/r/XXXX/review).
Al ser Marketing, el cliente puede silenciarla desde WhatsApp y cuesta algo más por envío.

## 6. `resumen_diario` · Utilidad · clave: Resumen diario
**Cuerpo**
> Resumen de hoy en {{1}}: {{2}}

Variables: barbería (Barbería Demo) · resumen en una línea
(«12 citas (10 completadas) · 180 € facturados · Mañana: 9 citas, la primera a las 9:30»).
Va al móvil del dueño; si tiene Telegram vinculado, se usa Telegram y no hace falta.

---

### Consejos para que las aprueben a la primera
- Categoría **Utilidad** para 1–4 y 6: son avisos sobre algo que el cliente ya tiene.
- No añadir emojis ni mayúsculas de reclamo en las de Utilidad.
- Rellenar los ejemplos de cada variable con valores realistas como los de arriba.
- Si Meta cambia una a Marketing, aceptar: funciona igual, solo cambia el precio.
