# Condiciones de Meta / WhatsApp Business para un bot de IA

> **BORRADOR PARA REVISAR. NO ES ASESORAMIENTO LEGAL.** Resumen preparado el 17/12/2026. Las condiciones de Meta cambian a menudo: vuelve a leerlas al crear la cuenta de WhatsApp Business y revísalas cada trimestre. Lo marcado **POR CONFIRMAR** no se ha podido comprobar.

## Fuentes consultadas (17/12/2026)

| Documento | Fecha que muestra | Estado de la lectura |
|---|---|---|
| [WhatsApp Business Messaging Policy (versión en español)](https://whatsappbusiness.com/es-la/policy/), a la que redirige `business.whatsapp.com/policy` | «Última actualización: 23 de septiembre de 2026» | Leída. Es la versión en español para Latinoamérica; la versión en inglés no se ha leído |
| [Meta Terms for WhatsApp Business Platform](https://www.facebook.com/legal/Meta-Terms-for-WhatsApp-Business-Platform), a la que redirige `whatsapp.com/legal/business-solution-terms` | — | **No se pudo leer** (la página necesita JavaScript). **POR CONFIRMAR** todo lo que dependa de ella |
| [WhatsApp Business Data Processing Terms](https://www.whatsapp.com/legal/business-data-processing-terms) | «Last updated: 22 August 2025» | Leída |
| [Getting opt-in (documentación para desarrolladores)](https://developers.facebook.com/docs/whatsapp/overview/getting-opt-in) | Sin fecha visible | Leída |
| [Cloud API — Data Privacy & Security](https://developers.facebook.com/docs/whatsapp/cloud-api/overview/data-privacy-and-security) | Sin fecha visible | Leída |
| [Pricing (precios)](https://developers.facebook.com/docs/whatsapp/pricing) | Sin fecha de actualización. Menciona cambios con efecto el 1/10/2026 y el 1/1/2027 | Leída en parte. Lo marcado (resumen) no es texto literal |
| [Comisión Europea, nota de prensa IP/26/1276](https://ec.europa.eu/commission/presscorner/detail/en/ip_26_1276) | Junio de 2026 | Localizada con el buscador; resumen de fuentes secundarias |

## 1. ¿Se puede usar un bot de IA en WhatsApp Business?

**Sí, para atender a los clientes del propio negocio.**
- La política permite automatizar las respuestas dentro de la ventana de atención de 24 horas, siempre que haya vías claras para hablar con una persona (ver el punto 3).
- La página de precios contempla expresamente que los mensajes de servicio los conteste «una IA de terceros» o una persona.

**Lo que está restringido: los «AI Providers» de propósito general.**
- Desde el 15/1/2026 (y el 15/10/2025 para los nuevos), las condiciones de Meta impiden usar la plataforma para ofrecer **asistentes de IA de propósito general** cuyo producto es la propia IA (tipo ChatGPT dentro de WhatsApp).
- En la UE, la **Comisión Europea impuso el 9/6/2026 medidas cautelares** a Meta para mantener el acceso de esos asistentes rivales mientras dure su investigación (nota IP/26/1276 y prensa especializada).
- Hay una tarifa específica «AI Providers», con fecha del 16/2/2026 según la página de precios (resumen, no texto literal).

**¿Afecta a Recepzia?** Previsiblemente **no**. Recepzia es un asistente para tareas concretas de cada negocio (citas, horarios, precios), no un asistente general. **POR CONFIRMAR**:
- leyendo la cláusula exacta (según la prensa, el apartado 4.7 «AI Providers» de las Meta Terms) cuando se pueda abrir la página;
- que el bot no responda a temas ajenos al negocio. Recomendación técnica: limitar el bot a temas del negocio y, si le preguntan otra cosa, redirigir con educación.

## 2. Consentimiento (*opt-in*)

Según la Business Messaging Policy y la página «Getting opt-in»:
- Solo puedes **iniciar** tú una conversación con alguien que te haya dado su número **y** su permiso (*opt-in*) para recibir mensajes de tu negocio por WhatsApp.
- El *opt-in* tiene que dejar claro **el nombre del negocio** y que la persona acepta recibir sus mensajes. Puede recogerse por cualquier canal: web, en persona, en papel, por teléfono o por el propio WhatsApp.
- Recomendación de Meta: *opt-in* **por categoría** (por ejemplo, recordatorios de cita por un lado y promociones por otro) e instrucciones claras de baja. Hay que respetar las bajas.
- El negocio es responsable de que el consentimiento sea válido según la ley aplicable. En España, además del RGPD, el art. 21 de la LSSI para comunicaciones comerciales.

**Aplicado a Recepzia:**
- Las **respuestas** a un cliente que escribe primero no necesitan *opt-in*: están dentro de la ventana de 24 h.
- Los **recordatorios** de cita son mensajes que inicia el negocio, normalmente fuera de la ventana de 24 h: necesitan *opt-in* y plantilla. Ver la pregunta propuesta en AVISO-IA-Y-PRIVACIDAD.md.
- **Promociones** («hueco libre esta tarde», «-20 % en barba»): *opt-in* específico de marketing y plantilla de marketing. Recomendación: no ofrecerlo hasta tenerlo resuelto.
- Guardar prueba del *opt-in*: fecha, texto de la pregunta y respuesta.

## 3. Atención humana

- La política exige que, si hay automatización, existan **vías de escalado claras y directas**: pasar a un chat con una persona, teléfono, correo, web, visita presencial o formulario.
- **Aplicado a Recepzia:** la palabra PERSONA y el paso al negocio (ver AVISO-IA-Y-PRIVACIDAD.md). Además, el negocio tiene que **contestar de verdad**: si nadie atiende, se incumple en la práctica.
- **Aviso de IA:** en la política leída **no hay una obligación expresa** de decir que es una IA. Sí obliga a dar «los avisos correspondientes» según la ley aplicable. En la UE, el art. 50.1 del Reglamento de IA sí lo exige (ver AVISO-IA-Y-PRIVACIDAD.md). Conclusión: avisar siempre.

## 4. Plantillas y ventana de 24 horas

- **Ventana de atención:** se abre cuando el usuario escribe (o llama) y dura 24 h desde su último mensaje; cada mensaje nuevo la reinicia. Dentro de ella se puede responder con mensajes libres.
- **Fuera de la ventana:** solo **plantillas aprobadas** por Meta, que puede revisarlas, aprobarlas, pausarlas o rechazarlas.
- **Categorías de plantilla:** *Marketing*, *Utility* (de servicio, por ejemplo recordatorios o confirmaciones) y *Authentication*.
- **Recepzia necesitará como mínimo:**
  - una plantilla *Utility* de recordatorio de cita;
  - otra *Utility* de cambio o cancelación iniciado por el negocio.

  No meter contenido promocional en una plantilla *Utility*: Meta puede recategorizarla o rechazarla.

## 5. Precios (solo lo leído; no se dan importes salvo el literal)

- Desde el **1/7/2025**, Meta cobra **por mensaje entregado** (texto literal de la página), ya no por conversación.
- Se cobran las plantillas *Marketing*, *Utility* y *Authentication*, según el país.
- **Mensajes de servicio** (respuestas dentro de la ventana): la página dice que hay **1.000 gratis al mes por número de teléfono** y que, **desde el 1/10/2026**, se cobran a partir del 1.001 (texto literal). Según el resumen de la página, solo los organismos públicos y las entidades sin ánimo de lucro elegibles quedan exentos. **POR CONFIRMAR** el precio por mensaje de servicio para España.
- *Utility* dentro de una ventana abierta: según el resumen, deja de ser gratuito desde el 1/10/2026. **POR CONFIRMAR**.
- Nuevas tarifas por moneda desde el **1/1/2027**: **POR CONFIRMAR** antes de fijar precios a clientes.
- **Impacto:** el coste de WhatsApp ya no es casi cero. Un negocio con mucho volumen puede pasar de 1.000 mensajes de servicio al mes. Hay que meterlo en el precio de Recepzia (lo trata la sesión de precios y competencia).

## 6. Salud y datos sensibles

Según la Business Messaging Policy (versión en español, 23/9/2026):
- No se puede usar WhatsApp para **telemedicina**, ni para pedir o enviar **información de salud**, cuando la normativa aplicable lo prohíba en sistemas que no cumplan requisitos más estrictos.
- «Productos médicos y de salud» está en la lista de productos que no se pueden comprar, vender ni promocionar por WhatsApp.
- No se pueden pedir ni compartir números completos de tarjetas, de cuentas bancarias ni de documentos de identidad.
- **Aplicado a clínicas dentales y de fisioterapia:**
  - pedir cita se puede;
  - el bot no debe pedir síntomas ni enviar información clínica, y debe avisar de que no se envíe (ver el añadido para clínicas en AVISO-IA-Y-PRIVACIDAD.md);
  - nada de promocionar tratamientos médicos por WhatsApp sin revisar antes la política de productos.

  **POR CONFIRMAR** con un asesor antes de dar de alta a la primera clínica.

## 7. Datos y privacidad en Cloud API (resumen)

Meta actúa como encargado del negocio en Cloud API y guarda los mensajes **30 días como máximo**. Para las transferencias UE→EE. UU. se aplica la *WhatsApp Business Data Transfer Addendum* (si contrata WhatsApp Ireland). Detalle en SUBENCARGADOS.md, punto 2.

## 8. Lista de comprobación al crear la cuenta de WhatsApp Business

- [ ] Decidir **quién es titular** de cada cuenta: el negocio cliente o Soluciones Internet (ver SUBENCARGADOS.md, punto 2).
- [ ] Leer y guardar en PDF, con fecha, las Meta Terms for WhatsApp Business Platform y la Business Messaging Policy que se aceptan.
- [ ] Verificar el negocio en Meta Business Manager con los datos reales.
- [ ] Crear y aprobar las plantillas *Utility* (recordatorio y cambio de cita).
- [ ] Activar la palabra PERSONA y el aviso de IA en el primer mensaje.
- [ ] Guardar el *opt-in* de recordatorios.
- [ ] Limitar el bot a los temas del negocio.
- [ ] Revisar los precios vigentes antes de cerrar el precio de Recepzia.
