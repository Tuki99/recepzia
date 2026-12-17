# Conectar WhatsApp (API oficial de Meta) a Recepzia, desde cero

*Guía para Alberto. Redactada el 17-dic-2026. Fuentes oficiales consultadas ese día, salvo que se indique otra fecha. Lo que no he podido comprobar va marcado **POR CONFIRMAR**.*

## Resumen en 10 líneas

1. Crea **una cuenta de Meta Business (portfolio) nueva a nombre de Soluciones Internet SL** y **verifica la empresa** cuanto antes: sin verificar solo tienes **2 números** y **250 clientes distintos al día** fuera de la ventana de 24 h.
2. Crea **una sola app de desarrollador** ("Conectar con clientes a través de WhatsApp"). Esa app sirve para todas las barberías del principio.
3. Para cada barbería necesitas **un número propio** que reciba SMS o llamadas y que **no esté en la app de WhatsApp**. Lo ideal es un móvil o una SIM nueva.
4. El token debe ser **permanente, de un usuario del sistema**. El temporal de la API caduca enseguida y deja al bot mudo.
5. En Recepzia, los datos **no se pegan en `/dashboard/whatsapp`** sino en **`/dashboard/whatsapp/probar`**, y solo los ve un usuario con rol **admin**. Son: número visible, Phone Number ID, Access Token, App Secret y Verify Token.
6. El webhook es `https://ruby.recepzia.com/api/wa/webhook`, con el mismo Verify Token y suscrito al campo **`messages`**.
7. Hay que crear las **6 plantillas** en idioma **«Spanish» (código `es`)**: 5 de Utilidad (≈0,02 $) y 1 de Marketing (≈0,07 $). Copia sus nombres en la ficha admin del negocio.
8. ⚠️ **Urgente en el código:** Recepzia llama a la **Graph API v21.0, que Meta retira el 21-ene-2027**. Hay que subir de versión antes de esa fecha.
9. ⚠️ **Coste nuevo:** desde el **1-oct-2026**, cada número tiene **1.000 mensajes de servicio gratis al mes** y los siguientes se cobran. Hay que revisar `docs/COSTES.md`, que los da como gratis.
10. **Para empezar**, todos los números van en tu propio portfolio y luego refacturas a cada barbería. Más adelante te haces **Tech Provider con Embedded Signup**. Un bot de reservas de un negocio **está permitido**: Meta solo veta los asistentes de IA de uso general.

---

## 1. Requisitos previos (tenlo todo a mano antes de empezar)

| Qué | Detalle | Estado |
|---|---|---|
| **Cuenta personal de Facebook** | Es la que será administradora del portfolio. Usa la tuya real, con verificación en dos pasos activada, y **añade desde el primer día a una segunda persona administradora** para no volver a perder el acceso. | Recomendación |
| **Datos legales de la empresa** | Razón social exacta **Soluciones Internet SL**, CIF, domicilio social y teléfono, idénticos a los del Registro Mercantil o la AEAT. Meta compara el nombre letra a letra con los documentos. | POR CONFIRMAR el criterio exacto (no pude leer la página de ayuda de Meta) |
| **Web** | Una web pública donde aparezcan la razón social o la marca y el contacto: recepzia.com, con aviso legal en el que salgan **Soluciones Internet SL** y el CIF. | Recomendado |
| **Email del dominio** | Algo como `hola@recepzia.com` (ya existe). Meta suele verificar el dominio o mandar un código a un email de ese dominio. | POR CONFIRMAR el método |
| **Número de teléfono** | Ver la sección 1.1. | — |
| **Método de pago** | Una tarjeta de la empresa añadida en WhatsApp Manager → Configuración de pagos. Sin ella **no salen las plantillas**, que son de pago. | Imprescindible |

### 1.1 Qué número sirve

Según la [página oficial de números de teléfono](https://developers.facebook.com/docs/whatsapp/cloud-api/phone-numbers) (consultada el 17-dic-2026):

- Tiene que ser **tuyo**, llevar prefijo de país (+34) y **poder recibir un SMS o una llamada** para el código. **No valen números cortos.**
- **Móvil (recomendado).** Un fijo también vale, pero recibiendo el código por **llamada**, no por SMS.
- **No puede estar en uso en la app de WhatsApp ni en WhatsApp Business.** Si lo está, primero hay que **borrar esa cuenta de WhatsApp** desde el móvil: Ajustes → Cuenta → Eliminar cuenta. Ojo: eso borra los chats de ese teléfono. Una vez conectado a la API, el número **sigue sirviendo para llamadas y SMS normales**, pero ya no para usar WhatsApp en el móvil.
- Al registrarlo, Meta **obliga a poner un PIN de verificación en dos pasos** de 6 dígitos. **Apúntalo** en tu gestor de contraseñas, porque sin él no se puede mover ni borrar el número.
- Un portfolio nuevo puede registrar **como mucho 2 números**. Con la empresa verificada, el límite sube a **20**.
- Lo más sencillo para la demo es **una SIM prepago nueva**, de unos pocos euros al mes. Para cada barbería, lo mejor es una SIM nueva o su fijo (con código por llamada), **no el móvil personal del dueño**.
- Los números virtuales o VoIP **POR CONFIRMAR**: Meta no los prohíbe en esa página, pero el número tiene que poder recibir el código.

---

## 2. Montarlo en Meta paso a paso

> Haz los pasos tú, en tu navegador. En los menús de Meta los nombres cambian a menudo. Si algo no coincide, busca el texto parecido.

### Paso 1 · Crear el Business Portfolio (antes «Business Manager»)

1. Entra en <https://business.facebook.com> con tu Facebook y pulsa **Crear una cuenta comercial** (o **portfolio empresarial**).
2. Nombre: **Recepzia**, o **Soluciones Internet SL**. Rellena tu nombre y el **email de empresa** (`hola@recepzia.com`) y confirma el email que te llega.
3. En **Configuración → Información del negocio**, rellena la **razón social legal exacta, la dirección, el teléfono y la web**, igual que en las escrituras.
4. En **Configuración → Usuarios → Personas**, invita a una **segunda persona administradora** de confianza.

### Paso 2 · Verificar la empresa

**Para qué sirve:** sube el límite de números de 2 a 20 y el de mensajes de 250 a 2.000 clientes al día. Además, es **obligatoria para ser Tech Provider** (sección 5). Fuente: [Límites de mensajes](https://developers.facebook.com/docs/whatsapp/messaging-limits) (17-dic-2026).

1. Ve a **Configuración → Centro de seguridad → Verificación del negocio → Iniciar verificación**. Guía oficial: [Cómo verificar tu empresa](https://www.facebook.com/business/help/2058515294227817).
2. Meta te pide **nombre legal, dirección, teléfono y web**, y después una forma de confirmar el contacto: un código por email del dominio, por SMS, por llamada o por un registro DNS.
3. **Documentos que se suelen aceptar en España (POR CONFIRMAR).** La [lista oficial](https://www.facebook.com/business/help/159334372093366) no se pudo leer de forma automática, así que ábrela tú antes de subir nada. Lo habitual es:
   - **Tarjeta de identificación fiscal (NIF/CIF)** de la AEAT, o el certificado censal (modelo 036).
   - **Escritura de constitución**, o **nota simple del Registro Mercantil**.
   - Para la dirección o el teléfono: una **factura de suministros o de teléfono a nombre de la SL** con el mismo domicilio.
   - El nombre y la dirección del documento tienen que ser **idénticos** a lo que escribiste en el paso 1.3.
4. **Plazo:** de unos días a 2 semanas (**POR CONFIRMAR**). Mientras tanto puedes seguir con los pasos siguientes.

### Paso 3 · Crear la app de desarrollador

Fuente: [Cloud API · Get started](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started) (17-dic-2026).

1. Entra en <https://developers.facebook.com> y regístrate como desarrollador con la misma cuenta.
2. **Mis apps → Crear app.** Como caso de uso, elige **«Conectar con clientes a través de WhatsApp»**. Ya no hay que elegir el tipo «Empresa», como decía `WHATSAPP-ALTA.md`.
3. Nombre de la app: **Recepzia**. Email: el de la empresa. **Portfolio:** el del paso 1.
4. Pulsa **Empezar a usar la API**. Meta crea o conecta una **cuenta de WhatsApp Business (WABA)** dentro de tu portfolio.
5. En **Configuración de la app → Básica**, rellena la **URL de la política de privacidad** (la de recepzia.com), la categoría y el icono. Ahí mismo está la **Clave secreta de la app** (**App Secret**, botón «Mostrar»). La necesitarás en la sección 3.
6. Más adelante, para que la app funcione con datos reales, ponla en modo **Activo / Publicada** desde el interruptor superior. **POR CONFIRMAR** si Meta lo exige para la Cloud API de tu propia WABA.

### Paso 4 · Número de pruebas (gratis, para practicar)

1. En **WhatsApp → Configuración de la API**, Meta te da un **número de prueba** (de EE. UU.) y un **token temporal** («Generar token de acceso»).
2. En **«Para» / To**, añade **tu móvil** como destinatario de prueba (confirmas con un código). El número máximo de destinatarios de prueba es **POR CONFIRMAR**; tradicionalmente eran 5.
3. Pulsa **Enviar mensaje**: te llega la plantilla `hello_world`. **Si respondes desde tu móvil**, se abre la ventana de 24 h y ya puedes probar texto libre.
4. Con este número puedes conectar **la demo de Recepzia** (sección 3) para ver que llegan los mensajes. **El token temporal caduca enseguida**, así que úsalo solo para esta prueba.

### Paso 5 · Añadir el número real

1. En **WhatsApp → Configuración de la API → Añadir número de teléfono**, o desde WhatsApp Manager → Números de teléfono.
2. **Nombre visible (display name):** el nombre de la barbería o de Recepzia tal como lo verán los clientes. Tiene que **corresponderse con el negocio** y Meta lo revisa ([normas](https://www.facebook.com/business/help/757569725593362), **POR CONFIRMAR** el detalle). Se puede cambiar hasta 10 veces cada 30 días ([fuente](https://developers.facebook.com/docs/whatsapp/display-names)).
3. **Verifica el número** con el código que llega por SMS o por llamada.
4. **Pon el PIN de 6 dígitos** de verificación en dos pasos y guárdalo.
5. Apunta el **Phone Number ID**, el número largo que aparece debajo del teléfono. **No es el número de teléfono.**
6. Comprueba en WhatsApp Manager que el número aparece como **Conectado**. Meta avisa de que añadirlo **no siempre lo deja registrado** para la Cloud API: si sale «Pendiente», hay que registrarlo con el PIN (`POST /{phone-number-id}/register`). **POR CONFIRMAR** si el panel lo hace solo.

### Paso 6 · Token permanente (usuario del sistema)

Fuente: [Cloud API · Get started, paso 5](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started) (17-dic-2026).

1. Entra en <https://business.facebook.com/latest/settings> y ve a **Usuarios → Usuarios del sistema → Añadir**. Nombre: `recepzia-bot`. Rol: **Administrador**.
2. Selecciónalo y pulsa **Asignar activos**:
   - **Apps** → Recepzia → *Control total* («Administrar app»).
   - **Cuentas de WhatsApp** → tu WABA → *Control total*.
3. Pulsa **Generar token**, elige la app Recepzia y marca los permisos **`whatsapp_business_messaging`**, **`whatsapp_business_management`** y **`business_management`**.
4. Caducidad: **Nunca** (**POR CONFIRMAR** que la opción sigue llamándose así).
5. **Copia el token al momento** (empieza por `EAA…`): Meta solo lo enseña una vez. Guárdalo en tu gestor de contraseñas, **nunca en un documento ni en un chat**.

---

## 3. Qué pide Recepzia y dónde se pega

Lo he comprobado leyendo el código en el servidor el 17-dic-2026, con acceso de solo lectura.

### 3.1 Dónde está el formulario

- **No está en `/dashboard/whatsapp`**: esa página es ahora la bandeja de **Conversaciones**.
- El formulario está en **`/dashboard/whatsapp/probar`** («Probar a Ruby»), en la columna de la derecha, dentro del negocio que corresponda (`app/dashboard/whatsapp/probar/page.tsx`).
- **Solo lo ve completo quien tenga rol `admin`** (`technical={session.role === "admin"}`). El dueño solo ve si está «Conectado» o «Pendiente». Así que entra **con tu usuario admin** y cambia al negocio correcto.
- `WHATSAPP-ALTA.md` dice «panel → WhatsApp». **Habría que corregirlo** para que diga «Probar a Ruby».

### 3.2 Los campos (componente `components/whatsapp/WhatsAppConnect.tsx`)

| Campo en Recepzia | De dónde sale en Meta | Notas |
|---|---|---|
| **Número visible** | El teléfono en formato `+34 6xx xx xx xx` | Solo se muestra en el panel. |
| **Phone Number ID** | WhatsApp → Configuración de la API (paso 5.5) | Es **la clave** con la que el webhook sabe de qué barbería es cada mensaje (`waPhoneNumberId`). Pégalo sin espacios. |
| **Access Token** | Token del usuario del sistema (paso 6) | Se guarda **cifrado** (AES-GCM). Si lo dejas vacío al editar, se mantiene el anterior. |
| **App Secret** | App → Configuración → Básica → Clave secreta (paso 3.5) | Se guarda cifrado. Sirve para comprobar la firma `x-hub-signature-256`. **En producción, si falta el App Secret, se rechazan todos los mensajes.** |
| **Verify Token** | **Te lo inventas tú**, por ejemplo `ruby-verify-wolf-2026` | Tiene que ser **idéntico** al que pongas en el webhook de Meta. |

Después pulsa **Guardar credenciales** y luego **Probar conexión con Meta**. La prueba pregunta a Meta por el número y te devuelve el nombre y el teléfono, o el error.

### 3.3 Webhook (en la app de Meta)

Fuente: [Crear el endpoint del webhook](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint) (17-dic-2026).

1. En la app, ve a **WhatsApp → Configuración → Webhook → Editar**.
2. **URL de devolución de llamada:** `https://ruby.recepzia.com/api/wa/webhook`
3. **Token de verificación:** el Verify Token del panel. Recepzia acepta cualquiera que coincida con **algún** negocio (`route.ts`, función `GET`).
4. Pulsa **Verificar y guardar**. Debe salir ✓.
5. En **Campos del webhook**, suscríbete a **`messages`**. Es imprescindible: por ahí llegan los mensajes y los estados de entrega.

**Cómo encaja con varios negocios.** Una app tiene **una sola URL de webhook**. Como Recepzia reparte los mensajes por `phone_number_id`, **una sola app vale para todas las barberías**. En cada negocio se pega **el mismo App Secret** (el de esa app) y un Verify Token propio.

**Nota.** Si una WABA se crea fuera del flujo de la app, puede hacer falta suscribir la app a esa WABA (`POST /{waba-id}/subscribed_apps`). **POR CONFIRMAR**: no está en las páginas que pude leer. Si Meta dice que todo está bien pero no llega nada, mira esto primero.

---

## 4. Plantillas

### 4.1 Cómo crearlas

Fuente: [Template fundamentals](https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates) (17-dic-2026).

1. En <https://business.facebook.com>, ve a **WhatsApp Manager → Plantillas de mensajes → Crear plantilla**.
2. **Categoría:** Utilidad o Marketing (ver la tabla).
3. **Nombre:** exactamente el de la tabla, en **minúsculas y con guiones bajos**.
4. **Idioma: «Spanish» (código `es`).** ⚠️ **No elijas «Spanish (SPA)» (`es_ES`).** El código de Recepzia envía `language: { code: "es" }` (`lib/wa/send.ts`). Si la plantilla está en `es_ES`, Meta no la encuentra y el envío falla.
5. **Cuerpo:** copia el texto de `docs/PLANTILLAS-META.md` con las variables `{{1}}…{{n}}` en el mismo orden. **Rellena un ejemplo realista para cada variable**, porque es obligatorio.
6. **Botones** de respuesta rápida donde se indique.
7. Envíala. **La revisión tarda hasta 24 h** y suele ser automática.
8. Cuando esté **Aprobada**, entra en Recepzia → **/admin → ficha del negocio → «Plantillas de Meta»** y pega **el nombre exacto** en su casilla (`components/admin/TenantAdminControls.tsx`). Si la casilla está vacía, no se envía nada. Si el nombre no coincide, falla con el error 132000 y llega un aviso.

**Límites.** Puedes tener 250 plantillas por WABA mientras la empresa no esté verificada, y crear como mucho 100 por hora.

### 4.2 Las 6 plantillas de Recepzia

Tomadas de `docs/PLANTILLAS-META.md`. `WHATSAPP-ALTA.md` habla de «tres», pero **son seis**.

| # | Nombre | Categoría | Botones |
|---|---|---|---|
| 1 | `recordatorio_cita` | Utilidad | `Confirmo` · `No puedo ir` |
| 2 | `oferta_hueco` | Utilidad | `Sí, lo quiero` · `No, gracias` |
| 3 | `cambio_cita` | Utilidad | — |
| 4 | `aviso_retraso` | Utilidad | — |
| 5 | `pedir_resena` | **Marketing** | — |
| 6 | `resumen_diario` | Utilidad | — |

**Categorías.** Utilidad es para avisos sobre algo que el cliente ya tiene o ha pedido, sin nada promocional. Marketing es todo lo que busca atraer o vender. Fuente: [Template categorization](https://developers.facebook.com/docs/whatsapp/updates-to-pricing/new-template-guidelines) (17-dic-2026). Cosas a tener en cuenta:

- Desde el 9-abr-2025, si Meta decide que una plantilla de Utilidad es en realidad de Marketing, **la aprueba directamente como Marketing**. Funciona igual, pero cuesta más.
- Clasificar mal una plantilla de forma repetida tiene castigos que van subiendo: aviso → límite de envíos de Utilidad (7 días) → bloqueo de la Utilidad (7 o 30 días) → restricción de todo el portfolio (30 días). Por eso, **en las de Utilidad, nada de emojis, ofertas ni frases de reclamo**.
- Tienes 60 días para pedir que revisen una categoría.

### 4.3 Precio en España

Fuente principal: [Pricing on the WhatsApp Business Platform](https://developers.facebook.com/docs/whatsapp/pricing) (17-dic-2026).

- **Se cobra por mensaje entregado** (desde el 1-jul-2025), según la categoría y el país del destinatario. **España es un mercado propio** («Spain (ES) - 34»). Los mensajes que te escriben los clientes no se cobran.
- **Tarifas que ves hoy para España:**

  | Categoría | USD | EUR | Estado |
  |---|---|---|---|
  | Marketing | ≈ 0,0707 $ | ≈ 0,0585 € | Fuentes no oficiales: [formbeep](https://formbeep.com/whatsapp-api-pricing/), [getkanal](https://getkanal.com/blog/whatsapp-business-pricing-guide), [whautomate](https://whautomate.com/whatsapp-business-api-pricing-spain) |
  | Utilidad | ≈ 0,0200 $ | ≈ 0,0166 € | Mismas fuentes |

  Las tarifas de la tabla de Meta del 1-oct-2026 están **POR CONFIRMAR**. La página oficial enlaza la tabla en CSV/PDF pero no pude leer las cifras. Descárgala tú desde el enlace «EUR list rates» de esa página, o mírala en <https://business.whatsapp.com/products/platform-pricing#rates>. Factura en **EUR** si Meta te deja elegir la moneda.
- **Gratis:**
  - Las **plantillas de Utilidad enviadas mientras está abierta la ventana de 24 h** (desde el 1-jul-2025).
  - Todo durante la **ventana gratuita de entrada**, que puede durar hasta 7 días cuando el cliente llega desde un anuncio de clic a WhatsApp. No se aplica a Recepzia.
- ⚠️ **Mensajes de servicio** (las respuestas normales de Ruby dentro de las 24 h): **desde el 1-oct-2026, Meta da 1.000 gratis al mes por número** y no se acumulan de un mes a otro. Se entiende que **a partir del 1.001 se cobran**, pero la tarifa está **POR CONFIRMAR**. `docs/COSTES.md` calcula unas 2.000 respuestas al mes por barbería «a 0 $», así que **ese cálculo ha quedado antiguo**.
- Meta solo cambia precios el 1-ene, 1-abr, 1-jul y 1-oct. Hay tarifas nuevas el **1-ene-2027** (según la página, no cambian para España, **POR CONFIRMAR**).

---

## 5. Modelo a futuro: muchos negocios

Cada barbería tiene que tener **su propio número**, porque Recepzia identifica al negocio por el Phone Number ID. Hay tres formas de organizarlo:

| Opción | Cómo funciona | Qué exige | Pros y contras |
|---|---|---|---|
| **A. Todo en tu portfolio** (hoy) | Tú das de alta el número de cada barbería en **tu** WABA o portfolio, con **tu** app y **tu** tarjeta. Luego refacturas a cada barbería. | Nada más allá de esta guía. **Verificar la empresa** para pasar de 2 a 20 números. | ✅ Rápido y gratis. ❌ Tope de 20 números. Todas comparten el límite de mensajes del portfolio y su calidad: **una barbería que haga spam perjudica a las demás**. El nombre visible de cada número tiene que corresponderse con la barbería (**POR CONFIRMAR** si Meta lo acepta bajo un portfolio ajeno). |
| **B. Tech Provider + Embedded Signup** | La barbería pulsa «Conectar WhatsApp» en Recepzia, entra con **su** Facebook y crea **su** portfolio y su WABA, y paga a Meta **con su tarjeta**. Tu app recibe permiso para gestionar ese número. | 1) **Empresa verificada**. 2) **App Review** con vídeos que muestren el envío de un mensaje y la creación de una plantilla. 3) **Acceso avanzado** a `whatsapp_business_messaging` y `whatsapp_business_management`. 4) Programar el flujo (Facebook Login for Business + JS SDK, **versión 4**; la 2 y la 3 se retiraron el 15-oct-2026) y suscribir la app a la WABA de cada cliente. **Límites:** 10 altas por semana al principio y 200 tras la Access Verification. | ✅ Escala bien, cada barbería es dueña de su número y lo paga ella, y la calidad de una no afecta a las demás. ❌ Semanas de trámite y algo de desarrollo. |
| **C. Solution Partner (BSP)** | Eres socio oficial de Meta, con una **línea de crédito** que compartes con tus clientes (les facturas tú el WhatsApp). | Solicitarlo en el programa de partners de Meta, con volumen, solvencia y equipo. | ❌ No es realista ahora. |

Fuentes: [Embedded Signup](https://developers.facebook.com/docs/whatsapp/embedded-signup) y [Get started for Tech Providers](https://developers.facebook.com/docs/whatsapp/solution-providers/get-started-for-tech-providers) (17-dic-2026).

**Recomendación:**
- **Ya:** opción A para la demo y los 3–5 primeros clientes.
- **En paralelo:** termina la verificación de la empresa y prepara el App Review.
- **A partir de unos 5 clientes, o antes de llegar a 20 números:** pasa a la opción B.

Hay una variante intermedia: hacer el alta como Tech Provider **apoyándote en un Solution Partner** que ya tenga la app aprobada (Meta la contempla). Tiene coste y está **POR CONFIRMAR**.

---

## 6. Políticas de Meta sobre bots de IA (vigentes en dic-2026)

- **La norma de IA (desde el 15-ene-2026):** los términos de WhatsApp Business incluyen una cláusula de «AI Providers» que **prohíbe ofrecer asistentes de IA de uso general** (tipo ChatGPT) cuando la IA es el producto principal. **No afecta a los negocios que usan IA para atender a sus propios clientes.** Fuentes: [TechCrunch, 18-oct-2025](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform) y el [texto de los términos de Meta](https://www.facebook.com/legal/Meta-Terms-for-WhatsApp-Business-Platform). La cita literal está **POR CONFIRMAR**: la página no se pudo leer de forma automática, ábrela tú. Algunos blogs dicen que hay una excepción en el EEE, pero solo lo dice uno, así que también está **POR CONFIRMAR**.
- **Cómo encaja Ruby:** es una recepcionista que **solo reserva, cambia o cancela citas de una barbería concreta**, así que entra en lo permitido. **Para no tener problemas:**
  - El prompt debe **negarse a hablar de cosas que no tengan que ver con el negocio**.
  - Debe decir que es un asistente automático.
  - Debe poder **pasar la conversación a una persona**. Recepzia ya lo hace: «Si un chat te necesita, contesta tú desde aquí».
  - Que Meta exija explícitamente esa vía hacia un humano está **POR CONFIRMAR** (no pude leer la [Business Messaging Policy](https://business.whatsapp.com/policy)).
- **Opt-in (consentimiento).** Fuente: [Getting opt-in](https://developers.facebook.com/docs/whatsapp/overview/getting-opt-in) (17-dic-2026).
  - Hay que tener el consentimiento del cliente **antes de escribirle tú primero**, es decir, antes de mandarle plantillas.
  - Desde nov-2024 el consentimiento puede ser general (no hace falta que mencione WhatsApp), pero tiene que **decir claramente el nombre del negocio** y cumplir la ley local (RGPD/LSSI).
  - Si el cliente escribe él primero, la conversación ya está iniciada por él.
  - Para los **recordatorios a clientes que reservaron por teléfono o en persona**, apunta el consentimiento en la ficha (una casilla «Acepta avisos por WhatsApp»).
  - En `pedir_resena` (Marketing), ofrece una forma de darse de baja.
- **Riesgos de bloqueo:**
  - Si muchos clientes **bloquean o denuncian** el número, baja la calificación de calidad. Meta entonces **limita los envíos** y, en casos graves, restringe el número o el portfolio entero.
  - Con la opción A, eso **afecta a todas las barberías a la vez**.
  - Plantillas de Marketing disfrazadas de Utilidad: ver los castigos de la sección 4.2.
  - **Límite de mensajes:** un portfolio nuevo solo puede escribir **a 250 clientes distintos al día fuera de la ventana de 24 h**. Al verificar la empresa sube a 2.000, y después a 10.000, 100.000 o sin límite de forma automática si la calidad es buena ([fuente](https://developers.facebook.com/docs/whatsapp/messaging-limits)). Con varias barberías mandando recordatorios, **250 se queda corto enseguida**, así que **verifica la empresa pronto**.
  - **Perder la cuenta otra vez:** pon dos administradores, verificación en dos pasos y guarda los PIN y los tokens en un gestor de contraseñas.

---

## 7. Checklist final de principio a fin

**En Meta**
- [ ] El portfolio está creado con los datos legales exactos y tiene **2 administradores**.
- [ ] La verificación de la empresa está **enviada**, y luego **aprobada**.
- [ ] La app «Recepzia» tiene política de privacidad y el **App Secret** apuntado.
- [ ] Has hecho la prueba con el número de pruebas: `hello_world` llega a tu móvil.
- [ ] El número real está **Conectado**, con el PIN guardado y el **Phone Number ID** apuntado.
- [ ] Hay un token **permanente** de usuario del sistema con los 3 permisos.
- [ ] El **método de pago** está añadido en WhatsApp Manager.
- [ ] El webhook apunta a `https://ruby.recepzia.com/api/wa/webhook`, está **verificado ✓** y suscrito a **`messages`**.
- [ ] Las 6 plantillas están creadas en **Spanish (`es`)** y **aprobadas**.

**En Recepzia (con usuario admin)**
- [ ] En `/dashboard/whatsapp/probar` del negocio, los 5 campos están guardados y **«Probar conexión con Meta»** devuelve OK con el nombre y el número.
- [ ] En /admin → ficha del negocio → Plantillas de Meta están los 6 nombres exactos.

**Prueba real, desde tu móvil personal**
- [ ] Escribe «hola» al número: Ruby saluda con el nombre del negocio en menos de 5 s.
- [ ] Reserva una cita y comprueba que **aparece en la agenda**.
- [ ] Mándale una nota de voz o una foto: Ruby responde y no se queda callada.
- [ ] Cancela respondiendo al bot: la agenda queda libre.
- [ ] El chat sale en **Conversaciones** (`/dashboard/whatsapp`) y puedes contestar a mano.
- [ ] **Plantilla fuera de las 24 h:** crea una cita para mañana con otro móvil que no haya escrito en las últimas 24 h, fuerza o espera el recordatorio, y comprueba que llega `recordatorio_cita` y que el botón `Confirmo` confirma la cita.
- [ ] Con `pedir_resena` activada, la petición llega tras la visita.
- [ ] En WhatsApp Manager → Información, la calidad sale **verde (alta)** y ves el gasto del día.
- [ ] Prueba técnica en el servidor (la lanza quien tenga permiso): `bash /home/jgarcia/wa-e2e.sh "hola"` debe devolver `HTTP:200`.

**Si falla** (resumen de `WHATSAPP-ALTA.md`):
- **No se verifica el webhook:** el Verify Token no coincide exactamente.
- **Meta dice que todo está bien pero Ruby no contesta:** falta suscribir `messages`, el Phone Number ID está mal, falta el App Secret (sin él, producción rechaza los mensajes) o falta `subscribed_apps` en la WABA.
- **Contestaba y dejó de hacerlo:** el token era temporal, se ha rechazado el pago o **la Graph API v21.0 ya está retirada** (ver más abajo).

---

## Pendientes técnicos encontrados (fuera de esta guía)

1. **Subir la versión de la Graph API.** `lib/wa/send.ts`, `lib/wa/media.ts` y `app/api/wa/test/route.ts` usan `v21.0`, que **se retira el 21-ene-2027** ([versiones](https://developers.facebook.com/docs/graph-api/changelog/versions), 17-dic-2026). La recomendación es `v25.0` (dura hasta el 29-jul-2028) o `v26.0`.
2. **Actualizar `docs/COSTES.md`.** Los mensajes de servicio se cobran a partir de 1.000 al mes por número desde el 1-oct-2026.
3. **Corregir `WHATSAPP-ALTA.md`.** La ruta correcta es «Probar a Ruby», son 6 plantillas y no 3, el idioma debe ser `es` y no `es_ES`, ahora se elige un caso de uso en vez del tipo de app «Empresa», y el token lleva también el permiso `business_management`.
