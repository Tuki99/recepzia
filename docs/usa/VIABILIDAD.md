# Clon de Recepzia para EE. UU.: valoración de viabilidad (fase 1)

*22-12-2026 · rama `usa-viabilidad` · sin código, solo análisis y preguntas.*
*«POR CONFIRMAR» = no lo he podido comprobar en una fuente primaria o depende de un asesor. Nada de esto es asesoramiento legal ni fiscal.*

---

## 0. Resumen en una página

**Mi opinión sincera: es viable, pero no es «solo tornarla y buscar clientes».** El código sirve como base, y eso es una ventaja real. Lo difícil en EE. UU. no es el código, sino tres cosas:

1. **El canal.** Allí se usan el SMS y el teléfono, no WhatsApp. Recepzia está hecha alrededor de WhatsApp (`lib/wa/*`, `WaConversation`, plantillas de Meta). El SMS exige registrar **cada negocio** en el sistema A2P 10DLC de las operadoras, con tasas y semanas de espera, y cuesta bastante más por mensaje que WhatsApp en España.
2. **La competencia ya está ahí y es barata.** Las agendas que ya usan los salones (Vagaro, Fresha, Booksy, Square, GlossGenius) están añadiendo su propia IA: Vagaro cobra unos **10 $/mes** más un plan de SMS, y Fresha **99,95 $/mes** con llamadas. Además hay decenas de recepcionistas IA por voz (Goodcall desde 79 $, Rosie desde 49 $, Smith.ai desde 95 $). Un negocio estadounidense **no va a cambiar de agenda** para tener recepcionista, y Recepzia trae su propia agenda. Ese es el mayor problema de encaje.
3. **La distribución desde España.** Sin alguien sobre el terreno, el idioma, el horario y la confianza («¿una empresa de España atiende a mi barbería de Texas?») pesan mucho.

**Dónde sí veo una oportunidad clara:** negocios **hispanos** de EE. UU. (barberías, salones, talleres) que atienden a clientes en inglés y en español. Recepzia ya es nativa en español y tiene WhatsApp, muy usado por esa clientela. Una recepcionista **bilingüe por SMS y WhatsApp**, con **respuesta automática a llamadas perdidas**, es un ángulo que los grandes no cubren bien y que vosotros podéis vender en vuestro idioma. **POR CONFIRMAR** con entrevistas a negocios reales.

**Lo que más me preocupa:** Recepzia todavía **no tiene ningún cliente de pago** y WhatsApp real sigue pendiente de Meta. Abrir un segundo frente ahora parte el tiempo de Alberto en dos. Esto solo tiene sentido si el socio carga con la mayor parte del trabajo comercial en EE. UU. y si se pone una fecha de corte (§7).

**Recomendación técnica:** **una sola base de código con configuración por mercado** (idioma, moneda, canal, zona horaria), con **dos despliegues totalmente separados**: otro servidor, otra base de datos, otro dominio y otras claves. La alternativa es un fork. La decisión depende de quién será dueño del código (§4), así que es una de las preguntas.

**Recomendación legal:** empezar **sin clínicas, dental ni med spas** (HIPAA). Antes de cobrar a nadie, hacen falta un **pacto de socios** y una **licencia del código** de Soluciones Internet S.L. a la nueva empresa, revisados por un abogado.

---

## 1. Mercado y competencia en EE. UU.

### 1.1 Qué hay y cuánto cuesta

Datos consultados el 22-12-2026. Casi todos vienen de **comparadores o de competidores**, no de la página de precios del propio proveedor, así que todos están **POR CONFIRMAR** en la web de cada uno.

| Proveedor | Tipo | Precio | Canal | Fuente |
|---|---|---|---|---|
| **Vagaro** (Vera Receptionist) | Agenda + IA | Agenda desde ~24–30 $/mes; IA **~10 $/mes** + plan de SMS desde ~20 $/mes | Texto y chat, **sin voz** | [vagaro.com/pro/updates](https://www.vagaro.com/pro/updates), [sagnikbhattacharya.com](https://sagnikbhattacharya.com/blog/vagaro-pricing-small-salon-calendars-ai) |
| **Fresha** (AI Concierge) | Agenda + IA | **99,95 $/local/mes**, 200 min y 500 mensajes; luego 0,60 $/min y 0,04 $/mensaje | Voz y mensajes | [usecarly.com](https://www.usecarly.com/blog/fresha-ai/) (competidor) |
| **Booksy** (AI Receptionist) | Agenda + IA | Agenda ~29,99 $/mes + 20 $ por profesional; IA **en beta**, sin precio publicado | POR CONFIRMAR | [biz.booksy.com](https://biz.booksy.com/en-us/features/ai-receptionist-beta), [superdupr.com](https://superdupr.com/blog/booksy-pricing) |
| **GlossGenius** | Agenda | 59 / 109 / 179 $/mes (sin pago anual), equipo ilimitado | — | [glossgenius.com](https://glossgenius.com/blog/appointment-software-pricing) |
| **Square Appointments** | Agenda | Plan gratis; Plus y Premium de pago (≈49 / 149 $, POR CONFIRMAR) | — | [costbench.com](https://costbench.com/compare/glossgenius-vs-square-appointments/) |
| **Goodcall** | Recepcionista IA por voz | **79–249 $/mes**, 0,50 $ por cliente extra | Voz | [cloudtalk.io](https://www.cloudtalk.io/blog/goodcall-pricing/), [xpay.sh](https://www.xpay.sh/saas-pricing/goodcall/) |
| **Rosie** | Recepcionista IA por voz | Desde **~49 $/mes** (por minutos) | Voz + SMS | [dialzara.com](https://dialzara.com/compare/rosie-vs-smith-ai), [quo.com](https://www.quo.com/blog/rosie-ai-pricing/) |
| **Smith.ai** | IA + personas | Desde ~95 $/mes; las cifras varían mucho según la fuente | Voz, chat y SMS | [dialzara.com](https://dialzara.com/compare/rosie-vs-smith-ai), [cloudtalk.io](https://www.cloudtalk.io/blog/smith-ai-pricing/) |
| **Weave** | Comunicación (dental y médico) | Desde **199 $/mes**; IA aparte, sin precio | Voz y SMS | [layer3labs.io](https://www.layer3labs.io/guides/weave-pricing-for-dental-and-medical-practices), [pricingsaas.com](https://pricingsaas.com/companies/getweave/diffs/2026W50) |
| **Podium** | Mensajería y reseñas | **399–599 $/mes**; «AI Employee» aparte | SMS y más | [eesel.ai](https://www.eesel.ai/blog/podium-pricing) |
| **Frontdesk, Beside, Allo, BookingBee…** | Recepcionista IA para salones | **30–100 $/mes** | Voz y SMS | [withallo.com](https://withallo.com/blog/best-ai-receptionist-for-hair-salons), [thesalonbusiness.com](https://thesalonbusiness.com/best-ai-receptionists-for-salons.md) |

**Lectura:**
- En EE. UU. la **voz manda**. La mayoría de las recepcionistas IA nacieron para contestar llamadas, y el texto es el complemento.
- El texto solo (lo que hoy hace Recepzia) ya se vende como **complemento de 10–30 $** dentro de la agenda que el negocio ya usa.
- La horquilla razonable para una recepcionista independiente es **49–149 $/mes**.

### 1.2 El problema de la agenda

Recepzia funciona porque **es** la agenda: consulta huecos reales, reserva y gestiona la lista de espera. En EE. UU., la mayoría de los salones y barberías ya tienen agenda (Square, Vagaro, Booksy, GlossGenius, Fresha, Squire…). Hay tres salidas:

1. **Vender a negocios que aún no usan agenda** o usan papel o Google Calendar. Es un grupo más pequeño y más pobre, pero existe, sobre todo entre los negocios hispanos pequeños.
2. **Integrarse con la agenda que ya tienen**, por ejemplo con la API de Square Appointments. Es lo más vendible, pero es trabajo nuevo y cada agenda es distinta. Si Square tiene una API de reservas utilizable para esto está **POR CONFIRMAR**.
3. **Vender «agenda + recepcionista» como sustituto completo.** Es la venta más difícil: hay que convencerles de migrar.

Para empezar recomiendo la **opción 1**, y estudiar la **2 con Square** si las entrevistas lo confirman.

### 1.3 Sectores para empezar (2 o 3)

| Sector | A favor | En contra | Mi nota |
|---|---|---|---|
| **Barberías y salones hispanos** | Bilingüe EN/ES; WhatsApp entre sus clientes; podéis vender en español; Recepzia ya está hecha para barberías | Precio bajo; muchos ya usan Booksy o Square | **★ Empezar aquí** |
| **Talleres mecánicos y de detailing** | Llamadas de mucho valor (una reparación vale cientos de dólares); las agendas de salón no los cubren; Recepzia ya tiene el sector «taller» | Su software (Tekmetric, Shopmonkey) es más de gestión que de citas; preguntan presupuestos que el bot no puede dar | **★ Segundo** |
| **Peluquería canina (pet grooming)** | Citas recurrentes, ausencias caras, dueños pequeños; ya existe el sector «peluquería canina» | Rivales de nicho (MoeGo y otros: POR CONFIRMAR) | **Tercero, opcional** |
| Tatuaje | Mucho mensaje de texto y de Instagram | Reservas con señal y diseño: más complejo | Más adelante |
| Dental, clínicas, fisio, med spa | El ticket más alto | **HIPAA**, Weave muy implantado | **Evitar al principio** |

---

## 2. Cambios técnicos de verdad (mirando el código)

He revisado `main` (`ebd09ed`): unas 24.000 líneas de TypeScript en 215 archivos de `app`, `components` y `lib`, 18 modelos de Prisma y 67 archivos de tests. Lo que encontré:

| Tema | Estado actual en el código | Qué hay que hacer |
|---|---|---|
| **Canal** | Todo es WhatsApp: `lib/wa/send.ts`, `parseIncoming.ts`, `format.ts`, los modelos `WaConversation` y `WaMessage`, y los campos `wa*` del `Tenant`. No hay nada de SMS, Twilio ni voz | Crear una **capa de canal** (WhatsApp, SMS y, más adelante, voz) y un adaptador de Twilio para SMS: webhook de entrada, envío, estado de entrega, **STOP/HELP/START obligatorios**, partir mensajes en segmentos de 160 caracteres y quitar emojis (un emoji hace que el segmento baje a 70 caracteres y el coste se dispara) |
| **Respuesta a llamadas perdidas** | No existe | Número de Twilio con desvío: si nadie contesta, se manda un SMS («Sorry we missed your call, I can book you here…»). Es barato, muy típico en EE. UU. y la puerta de entrada a la voz |
| **A2P 10DLC** | No existe | Somos una plataforma (ISV): **cada negocio cliente se registra como marca con su campaña** a través de la API de Trust Hub de Twilio. Hay que hacer el flujo de alta, el seguimiento del estado y poder vender mientras tanto (por ejemplo, empezar con WhatsApp o con un número toll-free verificado: POR CONFIRMAR) |
| **Idioma del panel** | No hay i18n. Unos 640 textos en JSX, más `lib/vertical.ts` (vocabulario por sector), avisos, correos y Telegram, todos en español | Meter `next-intl` o similar y extraer los textos. Es trabajo mecánico, pero largo, y Claude ayuda mucho |
| **Bot** | `lib/bot/prompt.ts`, `nlu.ts`, `engine.ts` y `receptionist.ts`, en español. **La degradación a reglas (`nlu.ts`) entiende español**, no inglés | Prompts en inglés americano y, mejor aún, **bilingües** (responder en el idioma del cliente). Rehacer las reglas en inglés. Revisar el aviso de IA |
| **Zona horaria** | `Tenant.timezone` existe, pero `Europe/Madrid` aparece en 18 sitios como valor por defecto. Ya se detectó un fallo: `fmtTime` usa la hora del proceso | Arreglarlo **también sirve a Recepzia** (Canarias). EE. UU. tiene 6 zonas y cambios de hora en otras fechas; Arizona no cambia |
| **Formato** | `Intl`/`toLocale*` en 26 sitios; «€» en 69 sitios de 41 archivos; teléfono con `"ES"` por defecto en `lib/phone.ts` | Configuración por mercado: `en-US`, 12 h (AM/PM), `$`, mes/día, teléfono `"US"` |
| **Cobro** | **No hay pasarela de pago**: `lib/plans.ts` solo cuenta el consumo y la facturación es manual | **Stripe Billing** (suscripción, prueba, exceso por uso) y **Stripe Tax** para el impuesto sobre ventas. Cada estado decide si grava el SaaS (muchos sí): POR CONFIRMAR con un asesor |
| **Legal en la app** | Textos legales españoles (RGPD) | Terms of Service, Privacy Policy (CCPA y CalOPPA), consentimiento para SMS en la reserva, aviso de IA y registro de los consentimientos |
| **Infraestructura** | Servidor propio en España (`10.10.88.10`) | **Servidor aparte en EE. UU.** (latencia, separación real de datos y claves). No mezclar con Recepzia ni con Solunet |

### 2.1 ¿Hace falta la voz para competir?

**Para empezar, no; para crecer, probablemente sí.** Un barbero con las manos ocupadas pierde llamadas, y el cliente estadounidense llama más que escribe. Propongo hacerlo por pasos:

1. **SMS + respuesta a llamadas perdidas** (la llamada se convierte en conversación de texto). Cubre buena parte del valor con poco coste.
2. **Voz IA** más adelante, con un proveedor (Twilio ConversationRelay, Vapi, Retell u otro: precios POR CONFIRMAR) conectado al mismo motor de reservas.

No conviene vender la voz antes de tenerla: es lo mismo que ya pasó con «Ruby Pro» en la web de Recepzia.

### 2.2 ¿Fork o una sola base?

| | **Una base + configuración por mercado** (recomendada) | **Fork** (copia separada) |
|---|---|---|
| Cómo | El mismo repo con `MARKET=es|us`: idioma, moneda, canal, plantillas y legal. Dos despliegues separados | Copia del repo en un punto concreto; a partir de ahí, cada uno por su lado |
| A favor | Un fallo se arregla una vez. Lo que se hace para EE. UU. (SMS, zonas horarias, llamadas perdidas) **también le sirve a Recepzia** | Arranque más rápido. Separación total. Nadie rompe el producto del otro |
| En contra | Hay que probar cada cambio en los dos mercados; aparecen interruptores por mercado; **el socio trabaja dentro del código de Recepzia** | En unos 6 meses son dos productos distintos. Cada arreglo se porta a mano (Claude ayuda, pero cuesta). El trabajo se duplica |
| Mantenimiento | Calculo un 10–20 % de trabajo extra para mantener las dos configuraciones (estimación propia) | Bajo al principio; crece con el tiempo |
| Encaje legal | Requiere licenciar a la empresa de EE. UU. y decidir de quién son las mejoras del socio | Más fácil de explicar: «te licencio esta copia» |

**Recomiendo una sola base** si Soluciones Internet sigue siendo dueña del código y el socio acepta que sus mejoras se compartan con Recepzia. **Recomiendo el fork** si queréis que la empresa de EE. UU. sea dueña de su propio código o si el socio no debe ver Recepzia. Ver la pregunta T1.

### 2.3 Estimación de trabajo (orientativa, POR CONFIRMAR)

Para una persona a tiempo parcial con Claude:

| Bloque | Semanas |
|---|---|
| Capa de canal + SMS con Twilio + STOP/HELP + respuesta a llamadas perdidas | 2 |
| Alta de A2P 10DLC por negocio (API de Trust Hub) | 1 (más la espera externa) |
| i18n del panel y de los correos | 1–2 |
| Bot en inglés o bilingüe + reglas en inglés | 1 |
| Zona horaria, 12 h, USD, teléfono | 0,5–1 |
| Stripe Billing + Tax | 1 |
| Textos legales, consentimientos, aviso de IA | 0,5–1 |
| Servidor en EE. UU., dominio, correo | 0,5 |
| **Total** | **≈ 7–9 semanas** |

---

## 3. Legal y empresa

> ⚠️ Esto es una lista de lo que hay que mirar, **no asesoramiento**. Hace falta un abogado en EE. UU. (TCPA y términos) y un asesor fiscal hispano-estadounidense.

### 3.1 SMS: TCPA y normas de las operadoras
- **TCPA:** para mandar SMS automáticos hace falta el **consentimiento previo** del cliente. Si el cliente escribe primero, contestar a esa conversación suele estar cubierto. Los **recordatorios** son mensajes «informativos», pero hay que recoger el consentimiento al reservar. Las demandas por TCPA son frecuentes y caras (de 500 a 1.500 $ por mensaje): POR CONFIRMAR con un abogado.
- **Retirada del consentimiento:** la FCC aprobó el 30-9-2026 una reforma que **acota la regla «revoke all»** para los mensajes informativos, en vigor desde el 25-11-2026. Parte de la regla tiene una prórroga hasta el 31-1-2027. Hay que respetar el STOP enseguida. Fuentes: [Federal Register](https://www.federalregister.gov/documents/2026/10/26/2026-21821/enhancing-the-ability-of-consumers-to-control-the-robocalls), [Troutman](https://www.troutman.com/insights/fcc-revises-tcpa-revocation-of-consent-rules-that-were-set-to-go-into-effect-in-january/), [Inside Global Tech](https://www.insideglobaltech.com/2026/10/02/update-fcc-adopts-final-order-and-further-notice-on-tcpa-consent-revocation/).
- **Leyes estatales tipo TCPA** (Florida, Oklahoma y otras), con horarios permitidos de envío y reglas propias: POR CONFIRMAR.
- **Marketing:** nunca mandar SMS en frío a prospectos. La captación por SMS sin consentimiento es el error típico que acaba en demanda.
- **Voz IA:** la FCC considera que una voz generada por IA es «voz artificial» a efectos de la TCPA. Las llamadas salientes con IA necesitan consentimiento: POR CONFIRMAR.

### 3.2 A2P 10DLC (registro en las operadoras)
Tarifas de Twilio desde el 1-8-2025 ([soporte de Twilio](https://support.twilio.com/hc/en-us/articles/1260803965530), [docs de Twilio](https://www.twilio.com/docs/trust-hub/registrations/a2p-10dlc-campaign)):
- **Marca:** 4,50 $ (sole proprietor o low-volume) o **46 $** (estándar, con verificación). Pago único.
- **Revisión de campaña:** **15 $**. Pago único.
- **Campaña:** **2 $/mes** (sole proprietor) o **10 $/mes** (estándar); hay una opción low-volume de ~1,50 $/mes.
- **Número:** ~1,15 $/mes.
- **Plazo de aprobación:** de días a semanas, con rechazos frecuentes si la web y la política de privacidad del negocio no cumplen: POR CONFIRMAR.

Con un registro estándar por cliente salen unos **~60 $ de alta y 11–12 $/mes por negocio**. Hay que repercutirlo en el alta o en la cuota.

### 3.3 Coste del SMS frente a WhatsApp
- Twilio en EE. UU.: ~0,0083 $ por segmento, más las tasas de la operadora (AT&T 0,0035 $, T-Mobile 0,0045 $). Saldría a unos **0,012–0,013 $ por segmento enviado**, y los entrantes también se pagan ([twilio.com/sms/pricing/us](https://www.twilio.com/en-us/sms/pricing/us)).
- Estimación propia por conversación de reserva: unos 8 mensajes de entrada y 8 de salida, con 1,5 segmentos de media → **≈ 0,20 $**.
- Una barbería con 300 conversaciones y 400 recordatorios al mes → **≈ 65–70 $ de SMS**, más la IA. **Es mucho más que WhatsApp en España.** Hace falta un cupo de conversaciones por plan, mensajes cortos y sin emojis.

### 3.4 Privacidad
- **CCPA/CPRA** (California) se aplica a partir de 25 M$ de facturación, 100.000 consumidores u otros umbrales. Al principio la nueva empresa no llegará, **pero sus clientes y la Privacy Policy sí cuentan** (CalOPPA obliga a tener política de privacidad). Hay otras leyes estatales (Virginia, Colorado, Texas…) con umbrales parecidos: POR CONFIRMAR.
- Hace falta un **contrato de tratamiento** (DPA) con cada negocio, el equivalente al encargado del RGPD.
- **HIPAA:** si entran dental, clínicas, fisio o med spas, hace falta un BAA con cada cliente y con los proveedores (Twilio, Anthropic, servidor). **Recomiendo quedarse fuera** los primeros 6–12 meses.

### 3.5 Aviso de que es una IA
- **California** (B&P Code §17940, la antigua SB 1001): no se puede usar un bot para engañar en una venta sin decir que es un bot. Ojo: el texto exacto no lo he podido comprobar hoy y queda POR CONFIRMAR.
- En 2026 hay **15 estados con leyes sobre chatbots**, 10 de ellas firmadas este año. Casi todas piden avisar al principio de que se habla con una IA. La SB 243 de California (chatbots «de compañía») tiene acción privada, aunque una recepcionista probablemente no entra en esa definición: POR CONFIRMAR. Fuentes: [Orrick](https://www.orrick.com/en/Insights/2026/04/2026-State-Chatbot-Laws-Key-Provisions-and-Regulatory-Trends), [Bloomberg Law](https://news.bloomberglaw.com/payroll/ai-chatbot-laws-are-emerging-as-a-hot-ticket-item-for-states), [Cooley](https://cooley.com/news/insight/2025/2025-10-21-ai-chatbots-at-the-crossroads-navigating-new-laws-and-compliance-risks).
- Recepzia ya tiene un aviso de IA en el primer mensaje (`aiNoticeFor`). Basta con traducirlo y adaptarlo: «Hi, I'm Nora, [Business]'s AI assistant».

### 3.6 Entidad, banco y Stripe
- **LLC en Delaware con Stripe Atlas:** **500 $** de pago único, que incluye el registered agent el primer año; después 100 $/año y el impuesto anual de Delaware. Atlas acepta fundadores no residentes. El **EIN tarda más sin SSN** ([Stripe](https://stripe.com/resources/more/how-much-does-it-cost-to-form-an-llc-in-delaware-fees-and-other-costs), [FitSmallBusiness](https://fitsmallbusiness.com/starting-a-business/stripe-atlas-review/)).
- **Wyoming:** más barato de mantener; muy usado por no residentes (doola, Firstbase…): POR CONFIRMAR los precios.
- **Banco:** Mercury, Relay o Wise Business suelen aceptar LLC de no residentes: POR CONFIRMAR.
- **LLC frente a C-corp:** una LLC con varios socios tributa como sociedad de personas (*partnership*) en EE. UU. Si queréis inversores algún día, lo normal allí es una C-corp en Delaware.
- **Fiscalidad España–EE. UU.: POR CONFIRMAR con un asesor.** Puntos que hay que llevarle:
  - Hacienda puede tratar la LLC como entidad en atribución de rentas y que los socios tributen en el IRPF;
  - formularios en EE. UU. (1065, 5472, 8804/8805 con socios extranjeros);
  - el convenio de doble imposición;
  - si el socio reside en EE. UU., su situación es distinta a la de Alberto;
  - si la sociedad socia es **Soluciones Internet S.L.** en lugar de Alberto como persona física, todo cambia.

---

## 4. Propiedad del código y acuerdo con el socio

### 4.1 El código es de Soluciones Internet S.L.
La nueva empresa no puede usarlo sin un acuerdo. Hay tres opciones:

| Opción | Qué es | A favor | En contra |
|---|---|---|---|
| **A. Licencia no exclusiva para EE. UU.** (recomendada) | SI S.L. licencia el código a la LLC solo para EE. UU. (o para toda América), a cambio de un pago o un porcentaje de ingresos | SI conserva el código; si la LLC cierra, no se pierde nada; encaja con la «una sola base» | Hay que fijar el precio de la licencia (operación vinculada si Alberto está en los dos lados: POR CONFIRMAR) |
| B. Aportación a cambio de participaciones | SI S.L. o Alberto aporta la licencia como capital de la LLC y recibe un porcentaje | Reconoce el valor del código en el reparto | Valorar el código es discutible; fiscalidad más compleja |
| C. Cesión (venta) de una copia | La LLC se queda con su copia en propiedad | Separación total; encaja con el fork | SI pierde el control de esa copia; si el socio sale, se la lleva |

El contrato debería incluir, como mínimo:
- territorio y **no competencia cruzada** (Recepzia no vende en EE. UU. y la LLC no vende en España ni en la UE);
- de quién son las **mejoras** (*grant-back*: lo que se haga para EE. UU. vuelve a SI);
- qué pasa si la LLC cierra o se vende;
- marcas: la LLC **no usa «Recepzia»** ni sus nombres de asistente;
- confidencialidad del código.

### 4.2 Pacto de socios
Hay que decidirlo **antes** de escribir una línea de código:
- **Reparto** del capital y por qué (código aportado frente a trabajo comercial).
- **Dedicación** mínima de cada uno en horas a la semana, y qué pasa si alguien no la cumple.
- **Vesting:** lo normal en EE. UU. es 4 años con 1 año de *cliff*. Si alguien se va en el mes 3, no se lleva el 50 %.
- **Roles:** quién vende, quién programa, quién da soporte y quién decide si hay empate.
- **Dinero:** quién pone el presupuesto inicial (§7) y si es préstamo o capital.
- **Salida:** derecho de compra, precio (fórmula), *drag/tag along* y qué pasa con la licencia.
- **No competencia** y confidencialidad.
- Ley aplicable y foro (España o Delaware).

**Recomendación:**
- un **abogado mercantil en España** para la licencia y la parte de SI S.L.;
- uno en **EE. UU.** para el *operating agreement* de la LLC y la revisión de TCPA y términos.

Hay skills de pacto de socios y de licencia de propiedad intelectual que pueden preparar un primer borrador para llevar al abogado, si queréis.

---

## 5. Comercial

### 5.1 Los primeros 10 clientes desde España
- **Horario:** la costa este va 6 h por detrás de España y la oeste, 9 h. Las demos de 15:00 a 21:00 (hora española) cubren la mañana y el mediodía de la costa este y el centro. **Empezad por Texas y Florida**: muchos negocios hispanos y zonas horarias manejables.
- **Lista de prospectos:** Google Maps y Yelp por ciudad y sector; filtrar por reseñas que se quejan de «never answers the phone» o «couldn't get through». **Nada de prospectos ni datos de Recepzia.**
- **Canales permitidos:**
  - llamada en frío a la tienda (a un número de empresa; ojo con los móviles y con la TCPA: POR CONFIRMAR);
  - **correo en frío** (CAN-SPAM: se puede, con baja y dirección física);
  - DM en Instagram;
  - grupos de Facebook de barberos o mecánicos;
  - **en persona**, si el socio está allí. **Nunca SMS en frío.**
- **Demo:** un número de EE. UU. al que el prospecto **escribe él mismo** y reserva con «su» recepcionista en 30 segundos. Vale más que un vídeo.
- **Oferta para los primeros:** 30 días de piloto gratis, sin alta y con el 10DLC pagado por vosotros, a cambio de un testimonio.
- **Anuncios:** solo después de tener 3–5 clientes y una página que convierta. Prueba pequeña en Meta, en inglés y en español, por ciudad: 500–1.000 $.
- **Confianza:** dirección y teléfono de EE. UU., soporte en horario de EE. UU. y reseñas. Una empresa «de España» resta si no hay alguien allí.

### 5.2 Precio en USD (propuesta para discutir)

| Plan | Precio/mes | Incluye |
|---|---|---|
| **Starter** | **79 $** | SMS + WhatsApp, bilingüe, respuesta a llamadas perdidas, 150 conversaciones, 1–2 profesionales |
| **Shop** | **129 $** | 400 conversaciones, hasta 6 profesionales, lista de espera, reseñas |
| **Voice** (cuando exista) | **+70–100 $** | Voz IA con minutos incluidos |
| Exceso | 0,30 $ por conversación | — |
| Alta | 0 $ en el piloto; después 49–99 $ (cubre el 10DLC) | — |

Así quedáis por encima del complemento de Vagaro (que es solo texto y solo para sus clientes) y por debajo de Fresha con voz, Weave y Podium. **Con los costes de SMS del §3.3, por debajo de ~79 $ el margen se hace muy fino.** POR CONFIRMAR con los costes reales del piloto.

### 5.3 El socio
Depende de dónde esté. Si **vive en EE. UU.**, debería encargarse de las ventas en persona, de la cara local (número, dirección y quizá la LLC a su nombre) y del soporte en horario de allí. Si **está en España**, los dos sois técnicos en remoto, nadie tiene presencia allí y la venta será más lenta. En ese caso, uno de los dos tiene que asumir **vender** como trabajo principal. Ver las preguntas S1–S3.

---

## 6. Marca y nombre

No he buscado ni registrado marcas, como pediste. Solo dos apuntes:
- **No uséis «Ruby»** para EE. UU.: Ruby Receptionists, Inc. es justo una empresa estadounidense de recepcionistas virtuales (ver `MULTISECTOR.md` §0).
- Si queréis, os propongo nombres en inglés cuando lo pidáis.

---

## 7. Qué haría falta para tener éxito

### 7.1 Criterios a 90 días (desde el lanzamiento del piloto)

| | Éxito (seguir) | Fracaso (parar o cambiar) |
|---|---|---|
| Clientes que pagan | **≥ 10**, o 5 que pagan y 10 en piloto | **< 3** |
| Demos hechas | ≥ 40 | < 15 (no hay ritmo comercial) |
| De la demo al piloto | ≥ 25 % | < 10 % |
| Bajas en los 60 primeros días | < 20 % | > 40 % |
| Coste de SMS + IA | < 30 % de lo facturado | > 50 % |
| Alta de 10DLC | < 10 días por negocio | Rechazos constantes |
| Recepzia | No se para por esto | Recepzia sigue sin clientes por falta de tiempo |

### 7.2 Presupuesto mínimo (primeros 6 meses, orientativo y POR CONFIRMAR)

| Partida | Coste |
|---|---|
| LLC (Atlas o similar) + registered agent + impuesto anual | 600–900 $ |
| Abogado en España (licencia y pacto) | 1.500–3.000 € |
| Abogado en EE. UU. (operating agreement, TCPA, ToS) | 1.500–5.000 $ |
| Asesor fiscal hispano-estadounidense (primer año) | 1.000–2.500 € |
| Servidor en EE. UU., dominio, correo | 300–600 $ |
| Twilio (números, 10DLC de los pilotos, SMS de prueba) | 300–800 $ |
| IA (Anthropic) en pilotos | 100–300 $ |
| Anuncios de prueba | 500–1.000 $ |
| Seguro de responsabilidad profesional y ciberriesgos | 1.000–2.000 $/año |
| **Total** | **≈ 7.000–15.000 €**, sin contar el tiempo de los dos |

### 7.3 Horas por semana

| Fase | Alberto | Socio |
|---|---|---|
| Construcción (≈ 8 semanas) | 8–12 h (revisión, base y despliegue) | 10–15 h (código de EE. UU.: SMS, i18n, Stripe) |
| Lanzamiento y ventas (12 semanas) | 3–5 h (soporte técnico) | **15–20 h de ventas y soporte** |

Si nadie puede dar **15 h a la semana a vender**, no recomiendo empezar.

---

## 8. Riesgos principales

1. **Partir el foco de Recepzia**, que aún no tiene clientes de pago. Es el riesgo número 1.
2. **Encaje con la agenda:** los negocios de EE. UU. ya tienen la suya (§1.2).
3. **Coste del SMS y burocracia de 10DLC** (§3.2 y §3.3).
4. **Demandas por TCPA** si se manda un solo SMS sin consentimiento.
5. **Voz:** los competidores la tienen y nosotros no.
6. **Socios:** sin pacto, una discusión sobre el reparto o la dedicación puede acabar con el proyecto, o llevarse el código.
7. **Fiscalidad cruzada** mal planteada desde el principio.
8. **Separación:** si se comparten servidor, claves o datos con Recepzia o Solunet, deja de estar «sin mezclar».

---

## 9. Preguntas para Alberto (y para tu socio)

**Objetivo y foco**
- **O1.** ¿Qué quieres que sea esto en 12 meses: un ingreso extra, un negocio para vivir de él o algo para vender? ¿Y tu socio?
- **O2.** ¿Qué pasa con Recepzia mientras tanto? ¿Pondrías una condición antes de empezar (por ejemplo, «Recepzia con 5 clientes de pago» o «WhatsApp aprobado por Meta»)?
- **O3.** ¿Cuántas horas a la semana puedes dar de verdad, sin quitárselas a Recepzia?

**El socio**
- **S1.** ¿Dónde vive tu socio? ¿Habla inglés con soltura comercial? ¿Tiene contactos con negocios en EE. UU. (y de qué sectores)?
- **S2.** ¿Quién de los dos va a **vender**? Si ninguno quiere, ¿estáis dispuestos a buscar un comercial a comisión allí?
- **S3.** ¿Cuántas horas a la semana puede dar y durante cuánto tiempo sin cobrar?
- **S4.** ¿Va a poner dinero, trabajo o las dos cosas? ¿Qué reparto tienes en mente y por qué?
- **S5.** ¿Le parece bien el vesting (4 años con 1 de cliff) y una cláusula de no competencia con Recepzia?

**Código y empresa**
- **T1.** ¿Debe Soluciones Internet S.L. seguir siendo dueña del código y licenciarlo (lo que recomiendo, con una sola base), o preferís que la empresa de EE. UU. tenga su propia copia (fork)?
- **T2.** ¿Quién sería socio de la LLC: tú como persona o Soluciones Internet S.L.? ¿Hay alguien más con participación en Soluciones Internet que deba aprobar esto?
- **T3.** ¿Aceptas que lo que se construya para EE. UU. (SMS, zonas horarias, llamadas perdidas) se use también en Recepzia, y viceversa?
- **T4.** ¿Os vale empezar **sin voz** (SMS, WhatsApp y llamadas perdidas) y añadirla si los pilotos la piden?

**Mercado**
- **M1.** ¿Te convence el ángulo **bilingüe e hispano** o queréis ir al mercado general en inglés desde el principio?
- **M2.** De barberías y salones, talleres y peluquería canina, ¿cuáles os atraen? ¿Tenéis contactos en alguno?
- **M3.** ¿Estáis dispuestos a hacer **10–15 entrevistas** a negocios de EE. UU. **antes** de programar? Recomiendo hacerlas primero: confirman (o tumban) el precio, la agenda y la voz por muy poco dinero.
- **M4.** ¿Queréis integraros con la agenda que ya usan (por ejemplo, Square) o vender solo a quien no tenga agenda?

**Dinero y plazos**
- **D1.** ¿Tenéis 7.000–15.000 € para los primeros 6 meses? ¿Quién los pone?
- **D2.** ¿Aceptáis los criterios de parada del §7.1, o los cambiaríais?
- **D3.** ¿Tenéis asesor fiscal y abogado, o hay que buscarlos (en España y en EE. UU.)?

---

## 10. Próximos pasos propuestos (cuando des el visto bueno)

1. **Fase 2: validar sin código** (2–3 semanas): entrevistas, landing en inglés con lista de espera y una demo manual por SMS desde un número de Twilio.
2. **En paralelo:** pacto de socios y licencia con el abogado, y consulta fiscal.
3. **Fase 3: construir** (≈ 8 semanas, §2.3), solo si la fase 2 sale bien.
4. **Fase 4: piloto** con 5–10 negocios y los criterios del §7.1.

*Parada aquí. Espero tus respuestas antes de seguir.*
