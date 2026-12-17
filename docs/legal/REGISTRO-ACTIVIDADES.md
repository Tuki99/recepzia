# Registro de actividades de tratamiento — Soluciones Internet, S.L. (Recepzia)

> **BORRADOR PARA REVISAR. NO ES ASESORAMIENTO LEGAL.** Preparado el 17/12/2026. Es un registro interno (art. 30 RGPD): no se publica, pero hay que tenerlo al día y enseñarlo a la AEPD si lo pide. Lo marcado **POR CONFIRMAR** no se ha comprobado, y lo marcado **POR DECIDIR** depende de una decisión de Alberto.

**¿Es obligatorio aunque seamos menos de 250 personas?** Sí, con toda probabilidad. El art. 30.5 RGPD exime a las organizaciones de menos de 250 empleados **salvo** que el tratamiento no sea ocasional, pueda suponer un riesgo o incluya categorías especiales de datos. El tratamiento de Recepzia es continuo: no es ocasional. (Texto del art. 30.5 citado en la nota 2 del Anexo I de las [Directrices de la AEPD](https://www.aepd.es/guias/guia-directrices-contratos.pdf), consultadas el 17/12/2026.)

**Datos comunes del registro**

| Campo | Valor |
|---|---|
| Entidad | Soluciones Internet, S.L., CIF B50736222 |
| Domicilio | C/ Fernando Moliné 40, Local 1, 50171 La Puebla de Alfindén (Zaragoza) |
| Contacto de privacidad | hola@recepzia.com (asunto «Protección de datos») |
| Delegado de protección de datos | No designado (**POR CONFIRMAR** que no es obligatorio; ver la cláusula 4.q del contrato) |
| Representante en la UE | No aplica: la entidad está establecida en España |
| Fecha de esta versión | `[fecha de aprobación]` |
| Próxima revisión | `[cada 6 meses o con cada cambio de proveedor o función]` |

---

## PARTE 1 — Como ENCARGADO del tratamiento (art. 30.2 RGPD)

### E-1. Servicio Recepzia / Ruby para negocios clientes

| Campo (art. 30.2) | Contenido |
|---|---|
| **a) Responsables por cuenta de los que se actúa** | Cada negocio cliente con contrato de encargo firmado. Hay que llevar un **anexo con la lista**: razón social, NIF, contacto, fecha del contrato y sector. `[Hoy: solo clientes de prueba — POR CONFIRMAR si se han firmado contratos con ellos]` |
| **b) Categorías de tratamientos hechos por cuenta de cada responsable** | Atención automática por WhatsApp con IA. Gestión de la agenda de citas y de las listas de espera. Envío de confirmaciones y recordatorios. Paso de la conversación a una persona. Avisos al personal por panel, correo y Telegram. Conservación del historial de conversaciones, citas y notas. `[Transcripción de notas de voz — POR CONFIRMAR]` |
| Interesados | Clientes y posibles clientes de cada negocio. Personal del negocio que usa el panel |
| Datos | Nombre o nombre de perfil, teléfono, datos de cita, contenido de los mensajes (texto y, en su caso, audio), notas del negocio. Del personal: nombre, correo, teléfono, Telegram, registros de acceso. **Sin categorías especiales por defecto.** En clínicas dentales o de fisioterapia hay riesgo de datos de salud: ver el Anexo B del contrato (pendiente) |
| **c) Transferencias internacionales** | Anthropic (EE. UU. y otros países; CCT de la UE). Meta/WhatsApp (EE. UU.; Data Transfer Addendum). Telegram (fuera de la UE posible; **sin garantía documentada**). `[OpenAI (EE. UU.; CCT) — si está activo]`. Detalle en SUBENCARGADOS.md |
| Subencargados | Ver SUBENCARGADOS.md |
| **d) Medidas de seguridad** | Ver el Anexo C del contrato. Hay que rellenarlo con lo que exista de verdad (**POR CONFIRMAR**) |
| Plazo de conservación | Mientras dure el contrato con cada negocio. Al terminar: exportación en `[30]` días y borrado después. Copias de seguridad: rotación de `[X]` días. Dentro del contrato: **plazo de borrado de conversaciones antiguas POR DECIDIR**. Recomendación: que el negocio lo elija, con un valor por defecto de `[12]` meses |
| Retención en subencargados | Meta: hasta 30 días. Anthropic: hasta 30 días (salvo excepciones). Ver SUBENCARGADOS.md |

---

## PARTE 2 — Como RESPONSABLE del tratamiento (art. 30.1 RGPD)

### R-1. Contactos comerciales y demos (leads)

| Campo (art. 30.1) | Contenido |
|---|---|
| Finalidad | Responder a quien pide información o una demo de Recepzia por la web, WhatsApp, teléfono o correo, y hacer el seguimiento comercial |
| Base jurídica | Medidas precontractuales a petición del interesado (art. 6.1.b RGPD) cuando pide una demo o un presupuesto. Interés legítimo (art. 6.1.f) para un seguimiento razonable. **Ojo:** la política actual de recepzia.com dice «consentimiento» e «interés legítimo». Hay que alinear la política con lo que se decida aquí (**POR DECIDIR** con el asesor) |
| Interesados | Dueños o empleados de negocios interesados (barberías, peluquerías, clínicas, etc.) |
| Datos | Nombre, tipo de negocio, teléfono y, en su caso, correo y nombre del negocio. Contenido de la conversación de WhatsApp |
| Destinatarios | Meta/WhatsApp (el formulario de la web abre WhatsApp). `[CRM u hoja de cálculo donde se apunten los leads — POR CONFIRMAR qué herramienta: si es externa, es un encargado de Recepzia]` |
| Transferencias internacionales | Meta (EE. UU.). `[Otras según la herramienta — POR CONFIRMAR]` |
| Conservación | La política actual dice «orientativo: hasta 12 meses desde el último contacto» si no se contrata. Recomendación: fijarlo en 12 meses y borrar de verdad (**POR DECIDIR**) |
| Medidas de seguridad | Acceso restringido a la cuenta de WhatsApp comercial y a la lista de leads. **POR CONFIRMAR** |
| Comunicaciones comerciales | Si se envían correos o WhatsApp comerciales a leads que no han pedido nada, hay que cumplir el art. 21 de la LSSI: consentimiento previo o relación contractual previa. Con WhatsApp, además, *opt-in* y plantillas de marketing (ver CONDICIONES-META.md) |

### R-2. Clientes de pago (gestión contractual y facturación)

| Campo | Contenido |
|---|---|
| Finalidad | Gestionar el contrato del Servicio, el alta, el soporte, la facturación y el cobro, y cumplir las obligaciones fiscales y contables |
| Base jurídica | Ejecución de contrato (art. 6.1.b). Obligación legal (art. 6.1.c): normativa fiscal y mercantil |
| Interesados | Personas de contacto y representantes de los negocios clientes. Autónomos clientes (son personas físicas) |
| Datos | Nombre, NIF, dirección, correo, teléfono, datos bancarios para el cobro, historial de facturas |
| Destinatarios | AEAT (facturas y, en su caso, registros VERI*FACTU). Banco o pasarela de cobro `[POR CONFIRMAR cuál]`. Gestoría o asesor contable `[POR CONFIRMAR; si existe, es un encargado de Recepzia y hace falta contrato]` |
| Transferencias internacionales | Ninguna prevista. `[Según la pasarela de cobro — POR CONFIRMAR]` |
| Conservación | Mientras dure el contrato y, después, los plazos legales: documentación contable (Código de Comercio) y prescripción tributaria. **POR CONFIRMAR** los plazos exactos con la gestoría antes de fijarlos aquí |
| Medidas | `[POR CONFIRMAR]` |

### R-3. Usuarios del panel (cuentas de acceso y seguridad)

| Campo | Contenido |
|---|---|
| Finalidad | Dar acceso al panel, autenticar a los usuarios, registrar accesos por seguridad y prevenir abusos |
| Base jurídica | Ejecución del contrato con el negocio (art. 6.1.b) e interés legítimo en la seguridad (art. 6.1.f) |
| Interesados | Dueños y personal de los negocios clientes |
| Datos | Nombre, correo, contraseña cifrada (hash), dirección IP, fechas de acceso |
| Destinatarios | Ninguno: alojamiento propio |
| Conservación | Cuentas: mientras dure el contrato. Registros de acceso: `[X]` meses (**POR DECIDIR**) |

> **Nota:** se puede discutir si este tratamiento es de Recepzia como responsable o como encargado del negocio. Se ha puesto como responsable porque la seguridad del propio sistema es una finalidad de Recepzia. **POR CONFIRMAR** con el asesor.

### R-4. Atención de derechos y reclamaciones de privacidad

| Campo | Contenido |
|---|---|
| Finalidad | Atender las solicitudes de ejercicio de derechos y las consultas de privacidad, y conservar la prueba de haberlas atendido |
| Base jurídica | Obligación legal (art. 6.1.c; arts. 12 a 22 RGPD) |
| Datos | Identificación del solicitante, solicitud, respuesta |
| Conservación | `[3 años — POR CONFIRMAR con el asesor]` |

### R-5. Herramientas internas de Recepzia (POR CONFIRMAR)

Si Recepzia usa su propia instancia del bot para su atención comercial, una herramienta de analítica en la web o un CRM, cada uno es un tratamiento como responsable o un encargado más. La web dice que no usa analítica ni cookies de seguimiento (página de cookies, consultada el 17/12/2026); **POR CONFIRMAR** técnicamente.

---

## Anexo — Lista de responsables (clientes) por cuenta de los que se actúa

| Negocio | NIF | Contacto | Sector | Fecha del contrato de encargo | ¿Datos de salud? |
|---|---|---|---|---|---|
| `[…]` | `[…]` | `[…]` | `[…]` | `[…]` | `[Sí/No]` |
