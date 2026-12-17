# Subencargados del tratamiento de Recepzia

> **BORRADOR PARA REVISAR. NO ES ASESORAMIENTO LEGAL.** Lista preparada el 17/12/2026 a partir de las páginas públicas de cada proveedor. Las condiciones de los proveedores cambian: revísalas antes de publicar esta lista y cada vez que un proveedor avise de cambios. Lo marcado **POR CONFIRMAR** no se ha podido comprobar.

Esta lista es el Anexo A del contrato de encargo (CONTRATO-ENCARGADO.md). Cuando esté revisada, conviene publicarla en una URL estable (por ejemplo `https://recepzia.com/subencargados`, **POR DECIDIR**) y avisar a los clientes de cada cambio con 15 días de antelación.

## Resumen

| # | Subencargado | Función en Recepzia | Datos que trata | País | Garantía de transferencia | DPA |
|---|---|---|---|---|---|---|
| 1 | **Anthropic Ireland, Limited** (Anthropic, PBC y sus subencargados) | Modelo de IA que redacta las respuestas del asistente | Contenido de la conversación que se envía al modelo: mensajes, nombre, datos de la cita y del negocio | No se indica una región fija. Sus subencargados de nube (Google Cloud, AWS, Azure) figuran como «Worldwide». Hay que suponer EE. UU. | Cláusulas contractuales tipo (CCT) de la UE, Decisión 2021/914, módulos 2 y 3, incorporadas en el DPA. Certificación en el Data Privacy Framework UE-EE. UU.: **no figura** en la DPA. **POR CONFIRMAR** en la lista oficial | [DPA de Anthropic](https://www.anthropic.com/legal/data-processing-addendum) |
| 2 | **WhatsApp Ireland Limited / Meta** (WhatsApp Business Platform, Cloud API) | Transporte de los mensajes de WhatsApp entre el cliente y Recepzia | Número de teléfono, nombre de perfil, contenido de los mensajes, metadatos de entrega | Centros de datos de Meta. Opción «Cloud API Local Storage» para elegir país | *WhatsApp Business Data Transfer Addendum*, incorporado si la entidad contratante es WhatsApp Ireland | [WhatsApp Business Data Processing Terms](https://www.whatsapp.com/legal/business-data-processing-terms) |
| 3 | **Soluciones Internet, S.L.** (medios propios) | Alojamiento de la aplicación, base de datos y panel | Todos los datos del Servicio | España. **POR CONFIRMAR** el centro de datos o proveedor físico | No hay transferencia | No aplica: es el propio encargado |
| 4 | **Soluciones Internet, S.L.** (correo propio `mail.solunet.es`) | Avisos y comunicaciones por correo al negocio | Correo del negocio y contenido del aviso (puede incluir nombre del cliente y cita) | España. **POR CONFIRMAR** | No hay transferencia si sale directamente del servidor propio. **POR CONFIRMAR** si se usa un relé SMTP externo | No aplica (**POR CONFIRMAR**) |
| 5 | **Telegram Messenger Inc.** | Avisos al dueño o al personal del negocio, solo si lo activa | Texto del aviso (hoy puede incluir nombre del cliente y cita), identificador del chat | Países Bajos para cuentas dadas de alta desde el EEE, según su política. Para la Bot API no se indica | **No encontrada**: Telegram no ofrece DPA ni CCT a desarrolladores de bots | **No existe** (ver abajo) |
| 6 | `[OpenAI Ireland Ltd]` | Transcribir notas de voz (`lib/ai/transcribe.ts`) | Audio de las notas de voz de los clientes | EE. UU. por defecto; existe la opción de residencia de datos en la UE | CCT de la UE (junio 2021) o decisión de adecuación, según su DPA | [DPA de OpenAI](https://openai.com/policies/data-processing-addendum) |

> **Fila 6:** según la documentación externa de la Fase 4, el código envía las notas de voz a OpenAI si hay una clave configurada. **POR CONFIRMAR** si la clave está activa en producción. Si lo está, OpenAI es un subencargado y hay que añadirlo al contrato y a la política de privacidad. Si no, quitar esta fila.

> **Posibles subencargados no listados:** si las copias de seguridad van a Cloudflare R2, Backblaze B2 o Hetzner (como propone la investigación de herramientas de la Fase 6), ese proveedor será un subencargado más. Lo mismo vale para cualquier servicio de monitorización que reciba datos personales (Healthchecks.io solo recibe latidos sin datos personales). **POR CONFIRMAR** antes de firmar.

---

## 1. Anthropic (IA)

Fuentes consultadas el 17/12/2026:
- [Data Processing Addendum](https://www.anthropic.com/legal/data-processing-addendum): «Effective Feb 24, 2025».
- [Commercial Terms of Service](https://www.anthropic.com/legal/commercial-terms): «Effective Jun 17, 2025».
- [Lista de subencargados](https://trust.anthropic.com/subprocessors), a la que redirige `anthropic.com/subprocessors`. Sin fecha de actualización visible.
- [¿Cuánto tiempo guardáis los datos de mi organización?](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data): artículo con fecha 1/7/2026.
- [¿Se usan mis datos para entrenar?](https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training): artículo con fecha 18/8/2026.
- [Artículo sobre la firma de la DPA](https://privacy.claude.com/en/articles/7996862): fecha 16/3/2026.

- **Entidad contratante:** para clientes con residencia en el EEE, Suiza o el Reino Unido es **Anthropic Ireland, Limited**, con ley y tribunales de Irlanda (Commercial Terms).
- **Cómo se aplica la DPA:** se incorpora **automáticamente** a los Commercial Terms al usar la API. No hace falta firmarla aparte. **POR CONFIRMAR** que la cuenta de API de Recepzia está a nombre de Soluciones Internet, S.L., con domicilio en España, y no de una persona física ni de una cuenta de consumidor.
- **Transferencias:**
  - la DPA incorpora las CCT de la UE (Decisión 2021/914), módulos 2 (responsable a encargado) y 3 (encargado a encargado);
  - cláusula 9, opción 2: autorización general de subencargados;
  - ley y foro: Irlanda.
- **Data Privacy Framework:** no aparece en la DPA ni en los Commercial Terms. Un análisis de terceros dice que Anthropic no figura en la lista oficial del DPF (no verificado en dataprivacyframework.gov). Por tanto, la garantía que hay que citar son las **CCT**, no el DPF.
- **Retención:** según su artículo de privacidad, la API borra entradas y salidas en su backend **en 30 días**. Excepciones:
  - funciones con retención controlada por el cliente (por ejemplo, Files API);
  - acuerdos de retención cero;
  - infracciones de la política de uso: hasta 2 años las entradas y salidas, y hasta 7 años las puntuaciones de seguridad;
  - obligaciones legales.
- **Entrenamiento:** por defecto no se usan las entradas ni las salidas de la API para entrenar (artículo de privacidad y Commercial Terms, sección B).
- **Subencargados de Anthropic:** Google Cloud Platform, Amazon Web Services y Microsoft Azure (nube, «Worldwide»), Cloudflare (red), y otros de soporte y facturación, sobre todo en EE. UU.
- **Aviso de cambios:** «aviso razonable» antes de dar acceso a un subencargado nuevo; plazo de **15 días** desde el aviso para oponerse por escrito (DPA, C.3). La página permite suscribirse a las actualizaciones: **conviene suscribirse** con un buzón que se lea.
- **Brechas:** notificación por escrito «sin dilación indebida y, en todo caso, en 48 horas» (DPA, G.1).
- **Pendiente:**
  - activar la retención cero si Anthropic la ofrece para esta cuenta (**POR CONFIRMAR**: requiere acuerdo específico);
  - comprobar si hay opción de procesamiento en la UE (**POR CONFIRMAR**: no se ha encontrado).

## 2. Meta / WhatsApp (WhatsApp Business Platform, Cloud API)

Fuentes consultadas el 17/12/2026:
- [WhatsApp Business Data Processing Terms](https://www.whatsapp.com/legal/business-data-processing-terms): «Last updated: 22 August 2025».
- [Cloud API — Data Privacy & Security](https://developers.facebook.com/docs/whatsapp/cloud-api/overview/data-privacy-and-security): sin fecha visible.
- [Meta Terms for WhatsApp Business Platform](https://www.facebook.com/legal/Meta-Terms-for-WhatsApp-Business-Platform), a la que redirige `whatsapp.com/legal/business-solution-terms`. **No se pudo leer** su contenido (la página necesita JavaScript).

- **Rol:** en Cloud API, Meta actúa como **encargado** (*data processor*) por cuenta de la empresa titular de la cuenta de WhatsApp Business.
- **Entidad contratante y transferencias:** si contrata **WhatsApp Ireland Limited**, se aplica la *WhatsApp Business Data Transfer Addendum*. Para clientes de la UE, Meta remite a esa adenda para las transferencias a EE. UU.
- **Subencargados de Meta:** empresas de Meta y terceros, en el EEE o en EE. UU. Meta avisa de los cambios; si el negocio no está de acuerdo, su remedio es dejar de usar el servicio.
- **Retención:** mensajes hasta **30 días** como máximo; identificadores de usuario borrados en 30 días desde el último estado del mensaje.
- **Cifrado:** Signal entre el usuario y Cloud API. Cloud API descifra los mensajes para entregarlos a Recepzia. En reposo están cifrados.
- **Certificaciones declaradas:** SOC 2 Type II e ISO 27001.
- **Localización:** existe la opción «Cloud API Local Storage», que guarda los datos en un país designado. **POR CONFIRMAR** si España o la UE están disponibles y si tiene coste.
- **Cuestión clave POR DECIDIR — quién es el titular de la cuenta de WhatsApp Business:**
  - (a) Cada negocio cliente tiene su propia cuenta (WABA) y Recepzia se conecta como proveedor de tecnología. En ese caso Meta es encargado **del negocio**, no subencargado de Recepzia.
  - (b) Soluciones Internet es titular de las cuentas y números. En ese caso Meta es subencargado de Recepzia.

  Cambia quién acepta las condiciones de Meta y quién responde ante ellas. La documentación externa (Fase 4) señala que hoy no está claro quién conecta WhatsApp. Esta lista asume, para ir sobre seguro, que Meta **es subencargado**.

## 3. Alojamiento propio (Soluciones Internet, S.L.)

- Servidor propio en España, según el encargo de esta tarea. **POR CONFIRMAR**:
  - si es hardware en un local propio, un servidor en alquiler (colocation) o un VPS de un proveedor. Si hay un proveedor del centro de datos con acceso físico o lógico, ese proveedor es un subencargado y hay que nombrarlo;
  - la ubicación exacta (provincia o centro de datos);
  - dónde van las copias de seguridad.
- La política de privacidad de Ruby dice «servidores propios ubicados en la Unión Europea». Conviene concretar «en España» y nombrar al proveedor físico si lo hay.

## 4. Correo (`mail.solunet.es`, propio)

- **POR CONFIRMAR:**
  - si el servidor de correo es el mismo servidor de la aplicación u otro propio;
  - si el correo saliente se envía directamente o a través de un relé (smarthost) de terceros. Si hay relé, ese tercero es un subencargado;
  - dónde se guardan los buzones.
- Los proveedores de correo de los destinatarios (por ejemplo, Gmail del barbero) **no** son subencargados de Recepzia: el destinatario es el propio responsable.
- Medida recomendada: que los correos de aviso lleven solo lo imprescindible.

## 5. Telegram (avisos al dueño)

Fuentes consultadas el 17/12/2026:
- [Política de privacidad de Telegram](https://telegram.org/privacy): registro de cambios con última entrada del 11/12/2026.
- [Bot Platform Developer Terms](https://telegram.org/tos/bot-developers): sin fecha visible.
- [Condiciones de servicio](https://telegram.org/tos).

- **Entidad:** las condiciones de bots son un acuerdo con **Telegram Messenger Inc.** En el EEE, Telegram se declara **responsable** del tratamiento, no encargado. Representante en la UE según el art. 27 RGPD: EDPO, Avenue Huart Hamoir 71, 1030 Bruselas.
- **Ubicación:** las cuentas dadas de alta desde el EEE o el Reino Unido se guardan en centros de datos de los **Países Bajos**. No se encontró una declaración específica para el tráfico de la Bot API.
- **DPA o CCT:** **no se encontró ninguno** para desarrolladores de bots. Las CCT que menciona su política son solo entre empresas del grupo Telegram.
- **Cifrado:** los mensajes de bots son chats en la nube (no los cifrados de extremo a extremo). Telegram tiene acceso a su contenido.
- **Consecuencia:** no se puede firmar con Telegram un contrato de encargo del art. 28. Opciones, **POR DECIDIR**:
  1. **Recomendada:** que los avisos por Telegram no lleven datos personales del cliente final (por ejemplo, «Nueva cita para mañana a las 10:30 — ver en el panel», sin nombre ni teléfono), y que el negocio los active expresamente sabiendo cómo funcionan.
  2. Mantener los avisos con datos, pero solo si el negocio lo elige expresamente, informando de que Telegram no ofrece DPA. Riesgo legal mayor.
  3. Sustituir Telegram por avisos dentro del panel (notificaciones push o PWA) o por correo propio.

## 6. OpenAI (solo si las notas de voz están activas)

Fuentes consultadas el 17/12/2026:
- [Data Processing Addendum de OpenAI](https://openai.com/policies/data-processing-addendum): «actualizado el 1/12/2025, en vigor el 1/1/2026».
- [Enterprise privacy](https://openai.com/enterprise-privacy): actualizada el 8/1/2026.
- [Your data (documentación de la API)](https://developers.openai.com/api/docs/guides/your-data): sin fecha visible.
- [Data residency](https://developers.openai.com/api/docs/guides/data-residency.md): sin fecha visible.

- **Entidad:** **OpenAI Ireland Ltd** si el cliente está en el EEE o en Suiza. OpenAI actúa como encargado. La DPA se firma con un formulario aparte, enlazado desde su página. **POR CONFIRMAR** si Recepzia la ha firmado.
- **Transferencias:** CCT de la UE (junio de 2021) o decisión de adecuación. El DPF no se menciona en su DPA.
- **Entrenamiento:** por defecto no se entrena con los datos de la API.
- **Retención:** la tabla por endpoint indica que `/v1/audio/transcriptions` no tiene retención para monitorización de abusos y es elegible para retención cero. **POR CONFIRMAR** en la configuración de la cuenta.
- **Residencia en la UE:** existe (`eu.api.openai.com`). Requiere un proyecto creado con región UE y pasar antes por ventas, y tiene recargo. **POR CONFIRMAR** el precio para Whisper.
