# Contrato de encargo del tratamiento (art. 28 RGPD) — Recepzia

> **BORRADOR PARA REVISAR. NO ES ASESORAMIENTO LEGAL.** Lo ha redactado un asistente de IA el 17/12/2026 a partir de modelos públicos. Antes de firmarlo con clientes de pago, que lo revise una persona con formación jurídica (abogado, gestoría con servicio RGPD o similar). Los textos entre `[corchetes]` hay que rellenarlos o decidirlos. Lo marcado **POR CONFIRMAR** no se ha podido comprobar.

## Nota previa: en qué se basa este borrador

| Fuente | Qué es | Consultada |
|---|---|---|
| [AEPD, APDCAT y AVPD: *Directrices para la elaboración de contratos entre responsables y encargados del tratamiento*](https://www.aepd.es/guias/guia-directrices-contratos.pdf). Anexo I: «Ejemplo de cláusulas contractuales para supuestos en que el encargado del tratamiento trate los datos en sus locales y exclusivamente con sus sistemas» | Modelo orientativo de la AEPD. **Base principal de este borrador.** El documento no lleva fecha impresa: fecha de publicación **POR CONFIRMAR**. | 17/12/2026 |
| [AEPD: *Modelo de cláusula para contratos de encargados del tratamiento*](https://www.aepd.es/documento/clausulas-contratos-encargado-tratamiento.pdf) | Modelo que usa la AEPD en sus propios pliegos de contratación pública. Sirve de apoyo, pero está pensado para la contratación pública. | 17/12/2026 |
| [Decisión de Ejecución (UE) 2021/915 de la Comisión, de 4 de junio de 2021](https://eur-lex.europa.eu/eli/dec_impl/2021/915/oj), cláusulas contractuales tipo entre responsables y encargados (art. 28.7 RGPD), DOUE L 199 de 7/6/2021 | Únicas cláusulas **tipo** oficiales en sentido estricto. Alternativa si un cliente las pide. No sirven para transferencias internacionales. | 17/12/2026 (ficha EUR-Lex vía buscador; texto íntegro no leído) |

**Importante:** la propia guía de la AEPD dice que sus modelos del Anexo I **no son «cláusulas tipo» a efectos del art. 28.8 RGPD**: son un modelo orientativo que hay que adaptar (apartado 5 de las Directrices). Por eso este documento las adapta a Recepzia y no dice que sean «cláusulas tipo de la AEPD». Se ha elegido el Anexo I porque contempla justo el caso de Recepzia: el encargado trata los datos en sus propios sistemas.

---

## CONTRATO DE ENCARGO DEL TRATAMIENTO

En `[lugar]`, a `[fecha]`.

**DE UNA PARTE**, `[razón social o nombre del negocio cliente]`, con NIF `[…]` y domicilio en `[…]`, representada por `[nombre y cargo]` (en adelante, **el RESPONSABLE**).

**DE OTRA PARTE**, **SOLUCIONES INTERNET, S.L.**, con CIF B50736222 y domicilio en C/ Fernando Moliné 40, Local 1, 50171 La Puebla de Alfindén (Zaragoza), inscrita en el Registro Mercantil de Zaragoza, Tomo 2151, Folio 50, Hoja 21581, representada por `[nombre y cargo]` (en adelante, **el ENCARGADO**), que presta el servicio con la marca **Recepzia** (y **Ruby**, su versión para barberías).

> Los datos registrales están tomados del aviso legal de https://recepzia.com/aviso-legal (consultado el 17/12/2026). **POR CONFIRMAR** que siguen vigentes y quién firma en nombre de la sociedad.

Ambas partes se reconocen capacidad para firmar este contrato y

**EXPONEN**

I. Que el RESPONSABLE ha contratado con el ENCARGADO el servicio Recepzia (el «Servicio»): un asistente con inteligencia artificial que atiende a los clientes del RESPONSABLE por WhatsApp, gestiona su agenda de citas y le avisa de novedades, con un panel web de gestión.

II. Que para prestar el Servicio el ENCARGADO tiene que tratar datos personales de los que el RESPONSABLE es responsable del tratamiento. Por eso ambas partes firman este contrato, conforme al artículo 28 del Reglamento (UE) 2016/679 (RGPD) y a la Ley Orgánica 3/2018 (LOPDGDD).

**CLÁUSULAS**

### 1. Objeto del encargo

1.1. Con estas cláusulas el ENCARGADO queda habilitado para tratar, por cuenta del RESPONSABLE, los datos personales necesarios para prestar el Servicio.

1.2. El tratamiento consistirá en:
- recibir y contestar por WhatsApp, de forma automática con un asistente de IA, los mensajes de los clientes del RESPONSABLE sobre citas, horarios, precios y servicios;
- crear, cambiar y cancelar citas en la agenda del RESPONSABLE y gestionar listas de espera;
- enviar confirmaciones y recordatorios de cita a quien lo haya aceptado;
- pasar la conversación a una persona del RESPONSABLE cuando el cliente lo pida o el asistente no pueda resolverla;
- avisar al RESPONSABLE y a su personal de novedades (nuevas citas, cancelaciones, peticiones de atención humana) por el panel, por correo electrónico y, si el RESPONSABLE lo activa, por Telegram;
- guardar el historial de conversaciones, citas y notas en el panel para que el RESPONSABLE lo consulte;
- `[solo si está activo: transcribir notas de voz a texto — POR CONFIRMAR si la función está activa, ver SUBENCARGADOS.md]`.

1.3. Operaciones de tratamiento incluidas (marcadas sobre la lista del modelo de la AEPD):

- [x] Recogida  - [x] Registro  - [x] Estructuración  - [x] Modificación
- [x] Conservación  - [x] Extracción  - [x] Consulta  - [x] Comunicación por transmisión (solo a los subencargados autorizados y al propio RESPONSABLE)
- [ ] Difusión  - [ ] Interconexión  - [x] Cotejo (por ejemplo, reconocer a un cliente que ya existe por su teléfono)  - [x] Limitación
- [x] Supresión  - [x] Destrucción
- [x] Otros: generar respuestas automáticas con un modelo de lenguaje a partir del contenido de la conversación.

### 2. Información afectada

2.1. **Categorías de interesados:** clientes y posibles clientes del RESPONSABLE que le escriben por WhatsApp o tienen cita; personal del RESPONSABLE que usa el panel.

2.2. **Categorías de datos:**
- Identificación y contacto: nombre (o nombre de perfil de WhatsApp) y número de teléfono.
- Citas: servicio, profesional, fecha y hora, estado, historial de citas, ausencias.
- Contenido de los mensajes de WhatsApp intercambiados con el asistente y con el personal (texto y, en su caso, notas de voz).
- Notas que el RESPONSABLE añade sobre el cliente en el panel.
- Del personal del RESPONSABLE: nombre, correo, teléfono, usuario de Telegram si se activan los avisos, y registros de acceso al panel.

2.3. **Categorías especiales de datos (art. 9 RGPD): EXCLUIDAS POR DEFECTO.** El Servicio no está diseñado para tratar datos de salud ni otras categorías especiales. El RESPONSABLE se compromete a:
- no pedir datos de salud por el asistente;
- no escribir datos de salud en las notas del panel.

Si el RESPONSABLE es una clínica dental, de fisioterapia u otro centro sanitario, se aplicará el **Anexo B** (que hay que redactar antes de dar de alta a ese tipo de cliente). Ver la decisión pendiente en el resumen final.

> Motivo: en una clínica, el hecho mismo de tener cita ya puede revelar información de salud. Además, la política de WhatsApp limita el envío de información de salud (ver CONDICIONES-META.md). **POR CONFIRMAR** con un asesor si, en esos sectores, hace falta una evaluación de impacto (EIPD) y medidas reforzadas.

### 3. Duración

3.1. Este contrato dura lo mismo que el contrato de prestación del Servicio y termina cuando este termine, sea cual sea el motivo.

3.2. Al terminar, el ENCARGADO aplicará lo previsto en la cláusula 4.r (destino de los datos).

### 4. Obligaciones del encargado

El ENCARGADO y todo su personal se obligan a:

**a. Finalidad.** Usar los datos solo para prestar el Servicio. En ningún caso podrá usarlos para fines propios. En particular, **no los usará para entrenar modelos de IA** ni los cederá para que otros los usen así.

> `[POR DECIDIR]` Si Recepzia quiere usar estadísticas agregadas y anonimizadas (por ejemplo, número de citas por sector) para mejorar el producto, hay que decirlo aquí expresamente. Si no se dice, no se puede. Recomendación: no incluirlo por ahora.

**b. Instrucciones.** Tratar los datos según las instrucciones documentadas del RESPONSABLE: este contrato, la configuración que el RESPONSABLE haga en el panel y las que dé por escrito. Si el ENCARGADO considera que una instrucción infringe el RGPD o cualquier otra norma de protección de datos, informará inmediatamente al RESPONSABLE.

**c. Registro de actividades.** Llevar por escrito un registro de todas las categorías de actividades de tratamiento hechas por cuenta del RESPONSABLE, con el contenido del art. 30.2 RGPD (ver REGISTRO-ACTIVIDADES.md).

**d. No comunicar datos a terceros** sin autorización expresa del RESPONSABLE, en los supuestos legalmente admisibles, salvo a los subencargados autorizados en la cláusula 4.e.
- Si el ENCARGADO tiene que transferir datos a un tercer país porque se lo exige el Derecho de la Unión o de un Estado miembro, informará antes al RESPONSABLE, salvo que esa norma lo prohíba por razones importantes de interés público.
- **Transferencias internacionales autorizadas:** el RESPONSABLE autoriza las que conllevan los subencargados de la lista del Anexo A. Esas transferencias se amparan en las garantías indicadas para cada uno: cláusulas contractuales tipo de la Comisión (Decisión 2021/914) u otras del capítulo V del RGPD.

**e. Subcontratación (autorización general, art. 28.2 RGPD).**
- El RESPONSABLE autoriza al ENCARGADO a recurrir a los subencargados del **Anexo A** (lista vigente publicada en `[URL donde se publicará SUBENCARGADOS, p. ej. https://recepzia.com/subencargados — POR DECIDIR]`).
- Para añadir o sustituir un subencargado, el ENCARGADO lo comunicará antes y por escrito, por correo electrónico a la dirección del RESPONSABLE que conste en el panel, con al menos `[15]` días naturales de antelación. Indicará qué tratamiento se subcontrata y quién es el subencargado, con sus datos de contacto.
- El RESPONSABLE puede oponerse por escrito dentro de ese plazo, por motivos razonables de protección de datos. Si se opone y no hay alternativa, cualquiera de las partes puede resolver el contrato del Servicio sin penalización.
- Cada subencargado queda sujeto a las mismas obligaciones de protección de datos que el ENCARGADO, mediante contrato o acto jurídico. El ENCARGADO sigue siendo plenamente responsable ante el RESPONSABLE de lo que hagan sus subencargados.

> Se ha elegido la autorización **general** porque es la única viable con proveedores como Anthropic o Meta, que tampoco permiten vetar uno a uno a sus propios subencargados. El plazo de 15 días coincide con el que da Anthropic para oponerse (ver SUBENCARGADOS.md). Si un proveedor avisa con menos antelación, el ENCARGADO tendrá que trasladar el aviso enseguida.

**f. Secreto.** Mantener el deber de secreto sobre los datos personales, también después de que termine el contrato.

**g. Confidencialidad del personal.** Garantizar que las personas autorizadas para tratar los datos se comprometan por escrito a mantener la confidencialidad y a cumplir las medidas de seguridad.

**h. Prueba documental.** Mantener a disposición del RESPONSABLE la documentación que acredite el cumplimiento del apartado g.

**i. Formación.** Garantizar la formación necesaria en protección de datos de las personas autorizadas.

**j. Derechos de los interesados (opción B del modelo de la AEPD).** Si un cliente ejerce ante el ENCARGADO sus derechos de acceso, rectificación, supresión, oposición, limitación, portabilidad o a no ser objeto de decisiones individuales automatizadas, el ENCARGADO lo comunicará al RESPONSABLE por correo electrónico a `[dirección del RESPONSABLE]`. Lo hará de inmediato y nunca más tarde del día laborable siguiente al de la recepción, junto con la información relevante.
- Además, el ENCARGADO dará al RESPONSABLE herramientas en el panel para atender esos derechos: consultar, exportar, corregir y borrar los datos de un cliente. `[POR CONFIRMAR qué existe hoy en el panel]`

**k. Derecho de información (opción A del modelo de la AEPD).** Como el asistente es quien recoge los datos por WhatsApp, el ENCARGADO enviará en el primer contacto el aviso de IA y privacidad acordado con el RESPONSABLE (texto en AVISO-IA-Y-PRIVACIDAD.md). El RESPONSABLE revisa y aprueba ese texto al darse de alta. La información completa la da el RESPONSABLE en su propia política de privacidad o en la página que el ENCARGADO le facilite.

**l. Violaciones de seguridad.**
- El ENCARGADO notificará al RESPONSABLE, sin dilación indebida y en todo caso antes de `[48]` horas desde que tenga conocimiento, las violaciones de seguridad de los datos a su cargo. Lo hará por correo electrónico y por teléfono, junto con la información relevante.
- Si la tiene, facilitará como mínimo:
  - la naturaleza de la violación, con categorías y número aproximado de interesados y de registros afectados;
  - un punto de contacto;
  - las consecuencias probables;
  - las medidas adoptadas o propuestas.

  Si no puede darla toda a la vez, la irá dando de forma gradual sin dilación indebida.
- No hará falta notificar cuando sea improbable que la violación suponga un riesgo para los derechos y libertades de las personas.
- La notificación a la AEPD y, en su caso, a los interesados corresponde al RESPONSABLE (no se elige ninguna de las opciones A/B del modelo). El ENCARGADO le ayudará a redactarlas.

> El modelo de la AEPD exige que este plazo sea **inferior a 72 horas** (nota 8 del Anexo I). Las 48 h son una propuesta: Anthropic se compromete a notificar en 48 h a Recepzia. Si se elige un plazo más corto con los clientes, hay que asegurarse de que se puede cumplir.

**m. Evaluaciones de impacto.** Ayudar al RESPONSABLE a hacer las evaluaciones de impacto que procedan.

**n. Consultas previas.** Ayudar al RESPONSABLE en las consultas previas a la autoridad de control, cuando procedan.

**o. Demostrar el cumplimiento.** Poner a disposición del RESPONSABLE la información necesaria para demostrar que cumple, y permitir y facilitar auditorías o inspecciones del RESPONSABLE o de un auditor autorizado por él.
- `[Propuesta: con un preaviso de 30 días, como máximo una vez al año salvo que haya una brecha, y a cargo de quien la pida — POR DECIDIR]`

**p. Medidas de seguridad (opción A del modelo de la AEPD).** Aplicar las medidas del **Anexo C**, según la evaluación de riesgos hecha por el ENCARGADO el `[fecha]`. En todo caso, tendrá mecanismos para:
- garantizar la confidencialidad, integridad, disponibilidad y resiliencia permanentes de los sistemas;
- restaurar rápidamente la disponibilidad y el acceso a los datos si hay un incidente;
- verificar y evaluar con regularidad la eficacia de las medidas;
- seudonimizar y cifrar los datos cuando proceda.

**q. Delegado de protección de datos.** Designar un DPD y comunicar al RESPONSABLE su identidad, si el ENCARGADO está obligado a tenerlo.
- `[POR CONFIRMAR: con el volumen y la actividad actuales, probablemente no es obligatorio. Si se trataran a gran escala datos de salud de clínicas, habría que revisarlo (art. 37 RGPD y art. 34 LOPDGDD).]`
- Mientras no exista DPD, el contacto de privacidad es hola@recepzia.com, con «Protección de datos» en el asunto.

**r. Destino de los datos al terminar (opción C del modelo de la AEPD, con exportación previa).**
- Durante los `[30]` días siguientes al fin del Servicio, el RESPONSABLE podrá descargar desde el panel, o pedir por correo, una exportación de sus datos en un formato estructurado (CSV o JSON).
- Pasado ese plazo, el ENCARGADO destruirá los datos de sus sistemas y certificará la destrucción por escrito si el RESPONSABLE lo pide.
- Las copias de seguridad se borrarán en su ciclo normal de rotación, como máximo `[30/60/90]` días después. Mientras tanto estarán cifradas y sin uso.
- El ENCARGADO podrá conservar, bloqueados, los datos mínimos necesarios mientras puedan derivarse responsabilidades de la prestación.

**s. Subencargados con retención propia.** El RESPONSABLE sabe que algunos subencargados conservan los datos durante un plazo propio, que el ENCARGADO no controla (por ejemplo, Meta hasta 30 días los mensajes de WhatsApp Cloud API y Anthropic hasta 30 días las entradas y salidas de la API). Ver los plazos y fuentes en el Anexo A.

### 5. Obligaciones del responsable

Corresponde al RESPONSABLE:

a) Facilitar al ENCARGADO los datos y la configuración necesarios para el Servicio (horarios, servicios, profesionales, número de WhatsApp).

b) Tener una base jurídica válida para el tratamiento e informar a sus clientes en su propia política de privacidad, mencionando el uso de un asistente de IA y del ENCARGADO.

c) Obtener y conservar el consentimiento (*opt-in*) de sus clientes para recibir por WhatsApp mensajes que inicie el negocio, como los recordatorios, conforme a la ley y a la política de WhatsApp (ver CONDICIONES-META.md).

d) Hacer, si procede, la evaluación de impacto y las consultas previas.

e) No introducir en el Servicio categorías especiales de datos fuera de lo previsto en el Anexo B.

f) Atender las peticiones de atención humana que el asistente le pase y responder a los derechos de los interesados en plazo.

g) Velar, antes y durante el tratamiento, por que el ENCARGADO cumpla el RGPD, y supervisar el tratamiento.

### 6. Responsabilidad

Si el ENCARGADO destina los datos a otra finalidad, los comunica o los usa incumpliendo este contrato, será considerado también responsable del tratamiento y responderá de las infracciones en que haya incurrido personalmente (art. 28.10 RGPD).

`[Límite de responsabilidad entre las partes: POR DECIDIR con el asesor. No inventar cifras.]`

### 7. Ley aplicable y jurisdicción

Este contrato se rige por la legislación española y el RGPD. Para cualquier controversia, las partes se someten a los juzgados y tribunales de `[Zaragoza — POR DECIDIR; ojo: si el cliente es consumidor, no se puede imponer el fuero, pero aquí los clientes son negocios]`.

Y en prueba de conformidad, firman este contrato por duplicado (o de forma electrónica) en el lugar y la fecha indicados.

| EL RESPONSABLE | EL ENCARGADO |
|---|---|
| `[firma]` | Soluciones Internet, S.L. `[firma]` |

---

## ANEXO A — Subencargados autorizados

Se incorpora por referencia la lista de **SUBENCARGADOS.md**, en la versión vigente en la fecha de firma. Resumen:

| Subencargado | Para qué | País de tratamiento |
|---|---|---|
| Anthropic Ireland, Limited (y Anthropic, PBC y sus subencargados) | Generar las respuestas del asistente (IA) | EE. UU. y otros. Ver el detalle en SUBENCARGADOS.md |
| WhatsApp Ireland Limited / Meta | Enviar y recibir mensajes de WhatsApp (Cloud API) | UE/EE. UU. Ver el detalle |
| Soluciones Internet, S.L. (medios propios) | Alojamiento, base de datos y correo (mail.solunet.es) | España (**POR CONFIRMAR** el centro de datos) |
| Telegram Messenger Inc. | Avisos al personal del RESPONSABLE, solo si este los activa | Países Bajos/otros. Ver el detalle |
| `[OpenAI Ireland Ltd]` | `[Transcribir notas de voz — solo si la función está activa: POR CONFIRMAR]` | Ver el detalle |

## ANEXO B — Clínicas y centros sanitarios (PENDIENTE)

No usar este contrato con clínicas dentales, de fisioterapia ni otros centros sanitarios hasta redactar este anexo con un asesor. Debería cubrir como mínimo:
- si el asistente puede o no recibir información clínica;
- un aviso específico en el primer mensaje («no envíes información médica por WhatsApp»);
- la evaluación de impacto;
- medidas reforzadas, como cifrado de las notas y registros de acceso;
- la compatibilidad con la política de WhatsApp sobre información de salud.

## ANEXO C — Medidas técnicas y organizativas

Hay que rellenarlo con lo que **existe hoy de verdad**. No firmar con medidas que no estén aplicadas.

| Medida | Estado |
|---|---|
| Servidor propio en España, con acceso SSH solo por clave, cortafuegos y fail2ban | POR CONFIRMAR |
| Cifrado en tránsito (HTTPS/TLS) en el panel y en las API | POR CONFIRMAR |
| Cifrado del disco o de las copias de seguridad | POR CONFIRMAR |
| Copias de seguridad diarias, cifradas, fuera del servidor, con prueba de restauración periódica | Previsto en la Fase 6 (restic + pg_dump). POR CONFIRMAR. Si las copias van a un proveedor externo (R2, B2, Hetzner…), ese proveedor es un **subencargado nuevo** y hay que añadirlo al Anexo A |
| Separación de los datos de cada negocio cliente (control de acceso por cliente en la aplicación) | POR CONFIRMAR (la documentación externa señala que el README dice «BD aislada por instancia» y que puede no ser cierto) |
| Contraseñas robustas en el panel; segundo factor de autenticación | POR CONFIRMAR |
| Secretos (claves de API) fuera del código y cifrados | Previsto (SOPS + age). POR CONFIRMAR |
| Registro de accesos y de acciones de administración | POR CONFIRMAR |
| Lista de personas con acceso y compromiso de confidencialidad firmado | POR HACER |
| Procedimiento de gestión de brechas (quién avisa a quién y en qué plazo) | POR HACER |
| Minimización: los avisos por Telegram no incluyen más datos de los necesarios | POR DECIDIR (ver SUBENCARGADOS.md) |
| Plazo de borrado automático de conversaciones antiguas | POR DECIDIR (hoy no hay un plazo definido) |
