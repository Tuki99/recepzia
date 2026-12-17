# Aviso de IA en WhatsApp y cambios en las políticas de privacidad

> **BORRADOR PARA REVISAR. NO ES ASESORAMIENTO LEGAL.** Preparado el 17/12/2026. Las políticas actuales se han leído sin modificar nada. Lo marcado **POR CONFIRMAR** no se ha comprobado; lo marcado **POR DECIDIR** depende de Alberto.

## 1. Por qué hace falta el aviso

- **Reglamento de IA (UE) 2024/1689, art. 50.1.** Quien ofrece un sistema de IA que conversa con personas tiene que diseñarlo para que la persona sepa que habla con una IA, salvo que sea evidente. Según varias fuentes jurídicas, la obligación se aplica desde el **2 de agosto de 2026** y el Ómnibus digital sobre IA no la ha aplazado:
  - [Goodwin, agosto de 2026](https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force);
  - [Ropes & Gray](https://www.ropesgray.com/en/insights/viewpoints/2026/08/102nfqm/you-talkin-to-me-operationalising-the-eu-ai-acts-transparency-obligations);
  - [Economist & Jurist](https://www.economistjurist.es/articulos-juridicos-destacados/europa-reescribe-el-ai-act-el-omnibus-de-ia-ya-es-ley-y-la-transparencia-no-espera/).

  Todas consultadas el 17/12/2026. Son fuentes secundarias: **POR CONFIRMAR** en el DOUE. Recepzia es el **proveedor** del sistema, así que esta obligación es suya, no solo del negocio.
- **RGPD, arts. 13 y 14.** Hay que informar a la persona en el momento de recoger sus datos. Según el contrato de encargo (cláusula 4.k, opción A), lo hace el asistente con un texto aprobado por el negocio.
- **Política de WhatsApp Business.** Si se automatiza la atención, hay que ofrecer vías claras para hablar con una persona (ver CONDICIONES-META.md).

## 2. Mensaje del primer contacto (WhatsApp)

**Cuándo:** en la primera respuesta del asistente a un número que no ha hablado antes con ese negocio. Va como mensaje normal: el cliente ha escrito primero, así que la ventana de 24 h está abierta y no hace falta plantilla. Si más adelante se quiere repetir el aviso a todos los clientes, guardar en la base de datos la fecha en que se envió (**POR DECIDIR**).

**Variables:** `{negocio}` es el nombre comercial; `{enlace}` es la página de privacidad del negocio (ver el punto 3.3).

### Versión estándar (barberías, peluquerías, estética…)

```
¡Hola! Soy el asistente virtual de {negocio} 🤖. Funciono con inteligencia artificial y te ayudo con citas, horarios y precios.

Tus datos (nombre, teléfono y mensajes) los trata {negocio} para atenderte y gestionar tus citas, con la ayuda de Recepzia (Soluciones Internet S.L.). Más info y tus derechos: {enlace}

Si prefieres hablar con una persona del equipo, escribe PERSONA en cualquier momento.
```

### Versión corta (si se quiere que el primer mensaje vaya directo a la respuesta)

```
Hola, soy el asistente virtual con IA de {negocio}. Escribe PERSONA para hablar con alguien del equipo. Privacidad: {enlace}
```

> La versión corta cumple lo mínimo (avisa de la IA, da la vía humana y enlaza la información). Es más débil para el RGPD, porque no dice quién trata los datos. Recomendación: usar la estándar.

### Añadido para clínicas (dental, fisioterapia…) — solo si se aprueba el Anexo B del contrato

```
Por favor, no envíes por aquí información médica (síntomas, diagnósticos, informes). Para eso, llámanos o habla con el equipo en la clínica.
```

### Pregunta de consentimiento para recordatorios (*opt-in*)

Envíala cuando se confirma la primera cita, no en el saludo:

```
¿Quieres que te mandemos un recordatorio por WhatsApp antes de tu cita? Responde SÍ o NO. Puedes darte de baja cuando quieras escribiendo BAJA.
```

Guarda en la base de datos la respuesta, la fecha y el texto de la pregunta: sirve de prueba del *opt-in*. Sin un SÍ, no se envían recordatorios por plantilla. (**POR CONFIRMAR** en el código si hoy se guarda algo parecido. La configuración por defecto es `reminderHours: [24]`.)

### Comportamiento obligado del bot

- Con PERSONA, HUMANO, «hablar con alguien» o similares: dejar de responder con IA en esa conversación, avisar al negocio por panel, correo o Telegram y contestar algo como: «Vale, aviso al equipo de {negocio} y te escriben en cuanto puedan. Horario de atención: {horario}».
- Con BAJA: dejar de enviar recordatorios y confirmar la baja.
- Si alguien pregunta «¿eres un robot?» o algo parecido, decir siempre la verdad.
- No hacer pasar al bot por una persona: ni nombres humanos sin aclarar que es un asistente, ni fotos de una persona real. Si Ruby es el nombre del asistente, el aviso tiene que dejar claro que Ruby es una IA.

## 3. Cambios en las políticas de privacidad

Páginas revisadas el 17/12/2026 (solo lectura):
- https://recepzia.com/privacidad: «Última actualización: julio de 2026»;
- https://ruby.recepzia.com/privacidad: «16 de julio de 2026»;
- además, https://recepzia.com/aviso-legal y https://recepzia.com/cookies.

### 3.1. https://ruby.recepzia.com/privacidad (personas que escriben al bot)

Lo que ya está bien: distingue al negocio como **responsable** y a Soluciones Internet como **encargado**, tiene un apartado de IA, ofrece atención humana y menciona a la AEPD.

| # | Problema actual | Cambio propuesto |
|---|---|---|
| 1 | Dice que el asistente «puede apoyarse en modelos de inteligencia artificial» y no nombra al proveedor | «Las respuestas las genera un modelo de IA de **Anthropic** (Anthropic Ireland, Limited). Los mensajes se envían a Anthropic solo para generar la respuesta. Anthropic no los usa para entrenar sus modelos y los borra en un plazo máximo de 30 días, salvo excepciones legales o de seguridad» (ver SUBENCARGADOS.md) |
| 2 | «Servidores propios ubicados en la Unión Europea» | «La aplicación y la base de datos están en servidores de Soluciones Internet en **España**. Para funcionar, el servicio usa los proveedores indicados abajo, algunos de los cuales tratan datos fuera de la UE». Si hay proveedor del centro de datos o de copias, nombrarlo (**POR CONFIRMAR**) |
| 3 | No hay apartado de **transferencias internacionales** | Nuevo apartado: Anthropic (EE. UU., cláusulas contractuales tipo de la Comisión Europea), Meta/WhatsApp (EE. UU., adenda de transferencia de datos de WhatsApp), `[OpenAI, si aplica]` y Telegram (solo si se mantienen avisos con datos) |
| 4 | Solo nombra a Meta como destinatario | Lista completa de subencargados, o enlace a la lista publicada |
| 5 | No hay plazo de conservación concreto para las conversaciones («para dar continuidad») | Indicar el plazo que se decida (por ejemplo, «las conversaciones se borran a los `[12]` meses de la última interacción, salvo que el negocio fije otro plazo») |
| 6 | Base jurídica: art. 6.1.b | Correcto para gestionar citas. Añadir que los **recordatorios** se envían solo si la persona los acepta (art. 6.1.a para esa parte, **POR CONFIRMAR** con el asesor) |
| 7 | Dice que no hay decisiones automatizadas con efectos jurídicos, pero no menciona el art. 22 | Añadir: «No tomamos decisiones basadas únicamente en tratamiento automatizado que produzcan efectos jurídicos o te afecten significativamente (art. 22 RGPD). Siempre puedes pedir que te atienda una persona» |
| 8 | Página genérica: no identifica a qué negocio escribe cada persona | Opción A: una página por negocio (`ruby.recepzia.com/privacidad/{negocio}`) con su razón social, NIF y contacto. Opción B: un texto que diga «el responsable es el negocio con el que hablas; sus datos aparecen en el primer mensaje». **POR DECIDIR.** Recomendada la A |
| 9 | Cambios publicados «aquí», sin aviso | Indicar la fecha de cada versión y guardar el historial |
| 10 | Habla solo de peluquerías y barberías | Si se abren otros sectores, especialmente clínicas, añadir el aviso de no enviar datos de salud |

### 3.2. https://recepzia.com/privacidad (web comercial; Recepzia como responsable)

| # | Problema actual | Cambio propuesto |
|---|---|---|
| 1 | El propio texto dice que es una «base RGPD estándar» pendiente de revisión legal | Quitar esa frase cuando lo revise el asesor |
| 2 | Dice «no cedemos datos a terceros» y a la vez que el formulario abre WhatsApp (Meta) | Explicar que el contacto pasa por WhatsApp (Meta) y nombrar cualquier otra herramienta interna (CRM, correo). «No vendemos tus datos» sí es correcto |
| 3 | Transferencias: «garantías previstas por la normativa europea», sin concretar | Concretar el mecanismo (adenda de transferencia de WhatsApp o cláusulas contractuales tipo) y el país (EE. UU.) |
| 4 | No menciona el **servicio** que presta Recepzia ni su papel de encargado | Añadir un párrafo: «Si eres cliente de un negocio que usa Recepzia, el responsable de tus datos es ese negocio; consulta https://ruby.recepzia.com/privacidad» |
| 5 | Bases jurídicas: consentimiento e interés legítimo | Alinear con REGISTRO-ACTIVIDADES.md, R-1 (medidas precontractuales o interés legítimo). **POR DECIDIR** con el asesor |
| 6 | No cubre a los **clientes de pago** (facturación, contrato) | Añadir el tratamiento R-2: finalidad, base legal, conservación según la normativa fiscal y destinatarios (AEAT, banco, gestoría) |
| 7 | No cubre a los **usuarios del panel** | Añadir R-3, o crear una política específica para el panel |
| 8 | Conservación «orientativa» de 12 meses | Fijar el plazo y cumplirlo |

### 3.3. Código y web

- `app/privacidad/page.tsx`: según la documentación externa de la Fase 4, dice «servidores propios en la UE» y no menciona a Anthropic ni a OpenAI. Hay que cambiarlo igual que el punto 3.1.
- La web vende un **chat web** que no existe (Fase 4). Si se añade algún día, tendrá su propio aviso de IA y de cookies.
- Aviso legal: correcto en lo básico. Si se publica la lista de subencargados, enlazarla desde el pie de página.
- Cookies: la página dice que la web es estática y no usa cookies de seguimiento. **POR CONFIRMAR** técnicamente (fuentes de Google, mapas o vídeos incrustados también cuentan).
