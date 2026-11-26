# Recepzia · Costes reales, uno a uno (26 de noviembre de 2026)

**Leyenda:** **[M]** medido hoy en el sistema · **[P]** precio oficial publicado · **[E]** estimación (se explica cómo se calcula) · **[?]** dato que solo tienes tú.

---

## A. Servicios externos que usa la app en producción

Lo he comprobado en la configuración del servidor (solo los nombres, sin ver claves):

| # | Servicio | Para qué | Cómo cobra |
|---|---|---|---|
| 1 | **Anthropic (Claude)** | El cerebro de Ruby (WhatsApp) y el asistente del equipo | Pago por uso, sin cuota fija |
| 2 | **Meta · WhatsApp Cloud API** | Enviar y recibir los WhatsApp | Por cada plantilla entregada; las respuestas dentro de las 24 h son gratis |
| 3 | **Correo (SMTP)** | Avisos, recuperar contraseña, informes | `mail.solunet.es`: tu propio servidor de correo |
| 4 | **Telegram** | Resumen diario al dueño (opcional) | Gratis |
| 5 | **Servidor 10.10.88.10** | App, base de datos y copias | Propio (6 núcleos, 15 GB de RAM), compartido con otros proyectos tuyos |
| — | OpenAI (transcribir notas de voz) | No conectado | 0 € hoy |
| — | Pasarela de pagos (Stripe, etc.) | No hay | 0 € hoy; cobras por transferencia o domiciliación |

---

## B. Inteligencia artificial (Anthropic)

**Precio oficial de Claude Haiku 5.5 [P]:**
- 0,10 $ por millón de tokens de entrada.
- 0,50 $ por millón de tokens de salida.
- Lo que se reutiliza de la caché cuesta el 10 % de la entrada.

**Uso real de los últimos 7 días [M]** (Admin → Sistema): **37 respuestas de Ruby**, con
125.000 tokens de entrada, 210.000 de caché y 15.000 de salida.

| Por cada respuesta de Ruby | Tokens | Coste |
|---|---|---|
| Entrada | ~3.400 | 0,00034 $ |
| Caché | ~5.700 | 0,00006 $ |
| Salida | ~400 | 0,00020 $ |
| **Total** | | **≈ 0,0006 $** (algo más de medio milésimo de dólar) |

- La app no apunta lo que cuesta **escribir** en la caché. Por eso redondeo al alza a **0,00075 $ por respuesta**.
- **Barbería de 3 sillas [E]:**
  - ~450 citas/mes; un 63 % llegan por WhatsApp (dato de Negocio en la Demo): unas 280.
  - Unas 5 respuestas de Ruby por reserva, más preguntas sueltas: **~2.000 respuestas/mes**.
  - **≈ 1,50 $/mes (≈ 1,40 €)**.
- **Tope de seguridad [M]:** hay un límite de 200 respuestas al día por barbería. Lo máximo que puede gastar una
  barbería en IA, aunque alguien abuse, es **~4,50 $/mes**.
- **Gasto real hasta hoy [M]:** 37 respuestas ≈ **0,02 $ en una semana**.

⚠️ **Dos cosas que conviene corregir:**
1. El **asistente del equipo** usa todavía **Haiku 4.5**, que cuesta **10 veces más**
   (1 $ / 5 $ por millón [P]). Su uso es pequeño, pero no tiene sentido pagar 10 veces más.
2. En Admin → Ajustes están vacíos los campos de **precio de la IA**. Por eso el panel no muestra lo que te
   cuesta cada barbería. Hay que poner 0,10 y 0,50.

---

## C. WhatsApp (Meta)

**Precio en España por plantilla entregada [P]** (tablas de Meta de julio–octubre de 2026,
[Meta](https://developers.facebook.com/docs/whatsapp/pricing), [SleekFlow](https://sleekflow.io/blog/whatsapp-business-price)):
- **Utilidad:** 0,02 $.
- **Marketing:** 0,0707 $.
- **Respuestas dentro de la ventana de 24 h:** gratis.

**Qué plantillas usa la app** (de `PLANTILLAS-META.md`) y cuánto costarían en una barbería de 3 sillas [E]:

| Plantilla | Tipo | Cuándo sale | Envíos/mes | Coste/mes |
|---|---|---|---|---|
| Conversación normal con Ruby | Servicio | El cliente escribe y Ruby contesta | ~2.000 | **0 $** |
| `recordatorio_cita` | Utilidad | **2 por cita** (24 h y 2 h antes) | ~900 | **18,00 $** |
| `oferta_hueco` | Utilidad | Al cancelarse una cita, a quien espera | ~60 | 1,20 $ |
| `cambio_cita` / `aviso_retraso` | Utilidad | Al mover una cita o avisar de un retraso | ~20 | 0,40 $ |
| `resumen_diario` | Utilidad | Al dueño, cada día (gratis si va por Telegram) | 30 | 0,60 $ |
| `pedir_resena` | **Marketing** | Tras la visita, si está activado. Ya está limitada a **una vez cada 90 días por cliente**. | ~85 | **6,00 $** |
| **Total** | | | | **≈ 26 $/mes** |

- **Con un solo recordatorio** y la reseña **solo tras la primera visita** de cada cliente
  (~20 al mes): **≈ 12 $/mes**.
- Si el cliente escribió en las 24 h anteriores, el recordatorio sale gratis. Así que en la realidad será algo menos.
- **Gasto real hasta hoy [M]:** 0 $. Ninguna barbería tiene aún el WhatsApp real funcionando.
  En Wolf constan **7 mensajes que no salieron** por falta de plantillas aprobadas.

---

## D. Costes fijos (no dependen del número de barberías)

| # | Concepto | Coste | Fuente |
|---|---|---|---|
| 1 | **Servidor** (propio, compartido) | [?] Tu coste de luz, conexión y amortización. Como referencia, un servidor alquilado equivalente cuesta del orden de 10–20 €/mes. | [E] |
| 2 | **Dominio recepzia.com** | [?] Normalmente 10–20 €/año | [E] |
| 3 | **Correo** (mail.solunet.es) | Ya lo pagas por Solunet | [M] |
| 4 | **Copias fuera del servidor** (tu Plesk) | Ya lo pagas por Solunet | — |
| 5 | **Número de WhatsApp de la demo** | [?] Una SIM o un número virtual (unos pocos €/mes) | [E] |
| 6 | **Meta Business / app de desarrollador** | Gratis | [P] |
| 7 | **Anthropic** | Sin cuota fija | [P] |
| 8 | **Herramientas de contenido** (HyperFrames, plantillas propias, CapCut) | 0 € | [P] |

## E. Costes de vender y de empresa (los pones tú)

| Concepto | Notas |
|---|---|
| Tu tiempo | La más grande: ventas (~2 mañanas/semana), altas (~30 min cada una) y soporte |
| Impresión de hojas | ~0,10–0,30 € por hoja a color a doble cara [E] |
| Desplazamientos | Visitas por Zaragoza |
| Cobro | Por transferencia, 0 €. Si un día usas tarjeta (Stripe, etc.), una comisión por cobro [P en su web] |
| Gestoría, seguros y cuota de autónomo | [?] Dependen de cómo factures (Solunet o aparte) |
| IVA | Se cobra encima del precio; **no es coste** |

---

## F. Resumen por barbería (3 sillas, ~450 citas al mes)

| Concepto | Como está hoy | Ajustado (1 recordatorio + reseña solo a clientes nuevos) |
|---|---|---|
| IA (Anthropic) | 1,50 $ | 1,50 $ |
| WhatsApp (Meta) | 26 $ | 12 $ |
| **Coste variable** | **≈ 27,50 $ ≈ 25,50 €** | **≈ 13,50 $ ≈ 12,50 €** |
| **Margen con 49 €** | 23,50 € (48 %) | **36,50 € (74 %)** |
| **Margen con 79 €** | 53,50 € (68 %) | **66,50 € (84 %)** |

(Conversión aproximada a 1 $ ≈ 0,93 €. Una barbería de 1 silla cuesta más o menos un tercio.)

**Con 10 barberías fundadoras (49 €):**
- Ingresos de 490 €/mes, menos ~125 € de costes variables: **~365 €/mes** antes de costes fijos y de tu tiempo.

**Conclusiones:**
1. **La IA es casi gratis** (~1,5 €/barbería). Lo que de verdad cuesta es **WhatsApp**, sobre todo los recordatorios y las peticiones de reseña.
2. Los dos ajustes de WhatsApp **dividen el coste variable por dos**.
3. Lo que falta por medir son **las respuestas por reserva** en una barbería real. Son estimaciones hasta que Wolf lleve 2 semanas con WhatsApp.
4. Lo que solo tú sabes es **el coste del servidor y tu tiempo**. Para decidir el precio, lo que más pesa es el tiempo: unas 2 h al mes de soporte por barbería, a lo que valga tu hora.

---

## G. Ajustes que propongo (cada uno necesita tu visto bueno)
1. Poner el precio de la IA en Admin → Ajustes (0,10 / 0,50), para que el panel muestre el coste real de cada barbería.
2. Pasar el asistente del equipo de Haiku 4.5 a **Haiku 5.5** (10 veces más barato) y dejar el `.env` del servidor igual que el panel.
3. **Un solo recordatorio** por defecto (24 h). El segundo, opcional por barbería.
4. **Pedir la reseña una sola vez por cliente** (hoy es una vez cada 90 días).
5. **Contar el gasto de WhatsApp por barbería** en el panel (hoy solo se cuenta el de la IA). Es el coste grande y ahora no se ve.
