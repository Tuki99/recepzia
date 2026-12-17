# Rediseño ligero de recepzia.com (diciembre de 2026)

> **Borrador para que lo revise Alberto. No está publicado.** Rama `rediseno-2026-12` de `~/recepzia-web`, clonada de `/srv/tenants/.git-web/recepzia.git`. No se ha tocado `/srv/tenants/recepzia` ni el repositorio bare.

Objetivo: que la web comparta identidad con los reels y el panel, que el estilo sea igual en todas las páginas y, sobre todo, que **no prometa lo que el producto no hace** (ver `~/recepzia/docs/externos/CONTRADICCIONES.md`).

---

## 1. Decisión: editar el HTML generado, sin reconstruir Astro

**Se edita el HTML generado y se añade una sola hoja común, `assets/marca.css`.**

Por qué:

- **El proyecto Astro original no existe.** Reconstruirlo supondría volver a escribir unos 15 componentes (cabecera, pie, teléfono, panel, rescate, FAQ, planes…) a partir de HTML minificado, con riesgo de cambiar el aspecto sin querer. Para un rediseño *ligero* es mucho trabajo para poco beneficio.
- **El estilo ya está casi unificado.** Todas las páginas cargan la misma hoja (`/_astro/barberia.B8MVf5ZC.css`), que ya trae los tokens de marca (colores, Bricolage Grotesque y Hanken Grotesk). Ninguna página usa otras fuentes ni otra paleta. Lo que faltaba era corregir contrastes, y eso cabe en una capa encima.
- **Lo simple se mantiene mejor.** Los cambios de texto viven en el propio HTML (se ven en `git diff`) y los de estilo en un único archivo legible, `assets/marca.css`, que copia los valores de `~/recepzia/brand/tokens.json`.
- **Coste de la decisión:** cabecera y pie están repetidos en las 17 páginas, así que un cambio en ellos toca todos los archivos. Se resuelve con un script (como el de esta rama), no a mano.

**Cuándo convendría reconstruir:** si la web va a crecer (más sectores, blog, idiomas) o se van a cambiar a menudo cabecera y pie. Entonces lo mejor sería un Astro mínimo (un layout más páginas en Markdown) que importe `brand/tokens.css`. Queda como opción, no se ha hecho.

Herramientas usadas (en `_rediseno/`, para poder repetir o ajustar los cambios):

| Archivo | Para qué |
|---|---|
| `_rediseno/editar.py` | Todos los cambios de texto, el enlace a `marca.css`, el aviso del pie, la FAQ nueva y las marcas `[PRECIO POR DECIDIR]` y `[POR CONFIRMAR]`. Si un texto original no aparece, falla y no escribe nada. |
| `_rediseno/editar2.py` | Segunda pasada con los restos que la primera no encontró. |
| `_rediseno/capturas.js` | Capturas de página completa (escritorio 1440 px y móvil 390 px) con el Chromium de Playwright, dentro del contenedor `recepzia-hyperframes:0.10.46`. |
| `_rediseno/extraer.py` | Saca el texto visible de cada página para revisarlo. |

Además se hizo a mano un arreglo en `precios.html`: tras quitar las ofertas del JSON-LD sobraba una coma. Ya está corregido y los JSON-LD de todas las páginas se han comprobado con `json.loads`.

---

## 2. Estilo (`assets/marca.css`)

La identidad base es la de la web: navy `#16324F`, tinta `#0F2233`, navy-mid `#2C5378`, oro `#E3B23E`, crema `#F5EDDD`, crema-hi `#FCF8F0`, crema-2 `#ECE1CB`, humo `#5A6674` y lino `#D9D2C4`, con Bricolage Grotesque en los títulos y Hanken Grotesk en el texto. Las fuentes ya se sirven desde `/fonts/` y son las mismas que hay en `~/recepzia/brand/fonts/`.

Cambios (todas las páginas):

1. **Contraste del oro.** El oro (#E3B23E) da unos 1,8:1 sobre crema y el oro-deep (#C8922A) unos 2,5:1: los dos quedan por debajo de 3:1. Por eso:
   - el punto final de los titulares (`.dot`) pasa a navy sobre crema y sigue en oro sobre fondo navy;
   - los textos en oro-deep sobre crema (enlace «Leer la guía» `.more`, «Rescatado» de la animación, menú móvil activo y canales de contacto al pasar el ratón) pasan a navy-mid o navy, con subrayado de oro;
   - los indicadores que comunican estado (flecha de la FAQ, marcas de lista de los planes) pasan a navy-mid.
   - Siguen en oro, porque son decoración, bordes o rellenos con texto navy encima: filetes, subrayados, el borde del plan recomendado, el botón dorado (texto tinta, 8:1), la cinta «Recomendado», los toldos de sector y la etiqueta «Puesta en marcha», que va sobre navy.
2. **Aviso de IA y RGPD en el pie** de todas las páginas (`.rz-aviso-ia`).
3. **Bloque navy de aviso de IA** en el inicio (`.rz-ia`), mismo lenguaje visual que la banda de puesta en marcha.
4. **Marcas de borrador** (`mark.rz-pendiente`): recuadro discontinuo para `[PRECIO POR DECIDIR]` y `[POR CONFIRMAR]`. Se ven a propósito y se quitan al cerrar cada decisión.

No se han tocado los colores propios de las maquetas (verdes de WhatsApp, rojo y verde del panel), porque imitan las pantallas reales.

---

## 3. Contradicciones: qué se ha hecho con cada una

| N.º | Tema | En la web ahora |
|---|---|---|
| 1 | Chat web | Quitado de todas las páginas, metadatos, JSON-LD y `llms.txt`. Solo WhatsApp. |
| 2 | Recordatorios | Ya no se promete «antes de cada cita». Ahora pone «Recordatorio por WhatsApp el día antes **[POR CONFIRMAR]**»: falta la cuenta de Meta con plantillas aprobadas. Quitado «confirma y recuerda». |
| 3 | Ruby Pro y llamadas | «Próximamente», «Sin precio todavía» y «Atención de llamadas (en desarrollo)». Sin precio en ninguna página. |
| 4 | Métricas como ventaja de Pro | Quitadas de Pro; «Panel con métricas e ingresos» pasa al plan Ruby. |
| 5 | Precios | Todos los importes son **[PRECIO POR DECIDIR]**: cuota, puesta en marcha y comparativa. Quitadas las ofertas con precio del JSON-LD de `/precios`. |
| 6 | «No es un menú de botones» / cuota fija | Ahora pone «entiende frases normales», menciona el cupo diario de IA y el modo básico **[POR CONFIRMAR]** (falta la cifra por plan) y habla de «cuota mensual» en vez de «cuota fija». |
| 7 | 24/7 | «24/7 si tú quieres». Si el negocio fija un horario, fuera de él contesta que está cerrado. |
| 8 | Lista de espera «por afinidad» | Misma frase en todas las páginas de producto: «por orden, servicio y profesional favorito, de una persona en una». En la guía de lista de espera se avisa de que, sin plantilla de Meta, solo llega a quien haya escrito en 24 h **[POR CONFIRMAR]**. La guía conserva «afinidad» como concepto general, no como promesa. |
| 9 | «No hace falta cambiar de agenda» | Ahora: «Ruby trae su propia agenda (no se conecta con Booksy ni con Google Calendar)». Quitado «integraciones a medida» de /precios. |
| 10 | Migración (249 €) | Quitada. En «¿Qué necesito para empezar?»: «vemos contigo cómo pasarlos **[POR CONFIRMAR]**». |
| 11 | «Funciona con mi WhatsApp» | Explicado: API oficial de Meta; el número deja de usarse en la app del móvil y se puede usar uno nuevo. |
| 12 | Sectores | Barbería es el único sector **disponible**. Dental, fisio y el resto van a **lista de espera** («Apuntarme a la lista de espera»). Quitados restaurantes y asesorías. En dental y fisio se dice que antes hay que cerrar la protección de los datos de salud (n.º 17). «En producción» pasa a «disponible», porque todos los negocios actuales son de prueba. |
| 13 | Prueba gratuita | Sin cambios en la web: es una decisión de Alberto (ver §5). |
| 14 | Pagos o señal | La web no lo promete: sin cambios. |
| 15 | Panel de ejemplo | Menú actualizado al real: Hoy · Agenda · Clientes · Ruby · Negocio · Equipo · Ajustes · Ayuda. |
| 16 | Proveedores de IA y transferencias | `privacidad.html` tiene un apartado nuevo, «Si escribes a un negocio que usa Recepzia»: el negocio es el responsable, Soluciones Internet el encargado, los mensajes van a Anthropic **[POR CONFIRMAR]**, con enlace a ruby.recepzia.com/privacidad. **La política completa sigue pendiente del asesor** (ver `AVISO-IA-Y-PRIVACIDAD.md` §3.2). |
| 17 | Datos de salud | Las páginas de dental y fisio dicen que no se abren hasta resolverlo. |
| 18 | Informar de que es una IA | Aviso en el pie de todas las páginas, bloque en el inicio, pregunta nueva en la FAQ y en barbería («¿Mis clientes sabrán que hablan con una IA?») y respuesta corregida en «¿Los clientes notan que no es una persona?». Las maquetas de WhatsApp muestran «Ruby · asistente con IA» y Ruby se presenta como asistente con IA. Coincide con el texto de `AVISO-IA-Y-PRIVACIDAD.md` §2 (aviso, quién trata los datos y PERSONA). |
| 19–24 | Documentación interna | No son de la web: siguen en `~/recepzia`. |

**Comprobado en el código** (`/srv/tenants/ruby`, solo lectura, commit `8b2b293`): el aviso de IA del primer mensaje, PERSONA y BAJA están en el commit `7c0427e`; `reminderHours` por defecto es `[24]`; la prueba por defecto dura 14 días. **POR CONFIRMAR:** si `7c0427e` está desplegado en producción. La web da por hecho que sí: hay que confirmarlo antes de publicar.

---

## 4. Cambios por página

| Página | Cambios |
|---|---|
| Todas (17) | Cargan `assets/marca.css`; aviso de IA y RGPD en el pie; contraste del oro corregido. |
| `index.html` | Entradilla sin chat web y con «si tú quieres»; rescate «por orden, servicio y profesional favorito»; bloque navy «Tus clientes saben que hablan con una IA»; maqueta con «Ruby · asistente con IA»; menú real del panel; paso 3 sin promesa de recordatorio; puesta en marcha y cuota [PRECIO POR DECIDIR], sin migración; sectores dental y fisio en «Lista de espera»; metadatos corregidos. |
| `barberia.html` | Sin chat web; lista de espera unificada; recordatorio [POR CONFIRMAR]; FAQ: WhatsApp oficial y número, pregunta nueva sobre IA, precio [PRECIO POR DECIDIR] y Ruby Pro sin precio; maqueta con Ruby como IA. |
| `precios.html` | Puesta en marcha y Ruby a [PRECIO POR DECIDIR]; sin migración; lista del plan Ruby rehecha; Ruby Pro «Sin precio todavía», solo con llamadas en desarrollo; «A medida» solo para varias sedes; JSON-LD sin ofertas; entradilla «Los importes están por decidir». |
| `faq.html` | Chat web, teléfono, precio, WhatsApp, sectores, agenda, 24/7 y chatbot corregidos; pregunta nueva sobre IA y RGPD (también en el JSON-LD). |
| `recepcionista-virtual.html` | Sin chat web; precios a [PRECIO POR DECIDIR]; tabla con «La de Ruby» en lugar de «Integrada»; sin migración; respuesta honesta sobre la IA; sectores en lista de espera. |
| `recepzia-vs-recepcia.html` | Precio [PRECIO POR DECIDIR]; «rescate desde la lista de espera» en lugar de «por afinidad»; sectores en lista de espera. |
| `clinica-dental.html`, `fisioterapia.html` | «Lista de espera» en lugar de «muy pronto»; sin chat web; sin precios; datos de salud; recordatorio [POR CONFIRMAR]; 24/7 «si tú quieres»; botón «Apuntarme a la lista de espera». |
| `contacto.html` | Entradilla: si no tienes barbería, te apuntamos a la lista de espera de tu sector. |
| `privacidad.html` | Apartado nuevo para quien escribe a un negocio que usa Recepzia. |
| `guias/*.html` | Sin chat web ni «Desde 49 €»; sin recordatorios prometidos; aviso de plantilla de Meta en la lista de espera. |
| `llms.txt` | Descripción, precios y sectores alineados. |
| `404`, `aviso-legal`, `cookies`, `guias.html` | Solo la capa común (marca.css y pie). |

---

## 5. Lo que decide Alberto

1. **Precios**: cuota de Ruby y puesta en marcha (sustituyen a cada `[PRECIO POR DECIDIR]`). ¿Se publican o se pone «precio según tu negocio · pide una demo»?
2. **«Sin permanencia»**: se ha mantenido, pero es una condición comercial. ¿Se confirma?
3. **Título de /precios** («Precios claros. Sin permanencia.»): con los importes sin decidir, ¿se cambia?
4. **Recordatorios**: ¿se anuncian ya o se esperan a tener cuenta de Meta y plantillas? Y ¿uno (24 h) o dos (24 h y 2 h)?
5. **Cupo diario de IA**: cifra por plan y si se publica.
6. **Prueba gratuita** (el sistema tiene 14 días): ¿se anuncia o se quita?
7. **Migración de clientes**: ¿se ofrece? ¿Desde qué orígenes y a qué precio?
8. **Aviso de IA**: confirmar que el commit `7c0427e` está en producción antes de publicar la web, porque la web lo da por hecho.
9. **Privacidad**: revisión del asesor y versión completa (subencargados, transferencias, plazos), según `AVISO-IA-Y-PRIVACIDAD.md` §3.2.
10. **Sectores**: ¿se mantienen las páginas de dental y fisio como lista de espera o se quitan del menú y del pie?
11. **Comparativa con RecepcIA**: sus precios se han dejado tal cual; conviene revisarlos antes de publicar.
12. **Marcas de borrador**: antes de publicar no debe quedar ningún `[PRECIO POR DECIDIR]` ni `[POR CONFIRMAR]` (`grep -rn "rz-pendiente" *.html guias/`).

---

## 6. Capturas

Hay 68 PNG en `web-capturas/` (en el PC): las 17 páginas en escritorio (1440 px) y móvil (390 px, a doble densidad), antes y después. Se nombran `<página>-<escritorio|movil>-<antes|despues>.png`. Las de «antes» corresponden a `main` (commit `e359846`), que puede no coincidir exactamente con lo publicado.

Las capturas son de página completa. La barra fija inferior del móvil (WhatsApp / Llamar) aparece en mitad de la imagen: es un efecto de la captura y también sale en las de «antes».

---

## 7. Cómo se publicaría (no se ha hecho)

1. Alberto revisa las capturas y el diff (`git diff main..rediseno-2026-12`) y cierra las decisiones del §5.
2. Se sustituyen las marcas pendientes y se vuelven a generar las capturas.
3. Se fusiona en `main` y se sube al bare: `git push origin rediseno-2026-12:main`.
4. Se copia al directorio servido **sin** `REDISENO.md`, `_rediseno/` ni `.git`, por ejemplo:
   ```
   rsync -a --exclude .git --exclude REDISENO.md --exclude _rediseno/ ~/recepzia-web/ /srv/tenants/recepzia/
   ```
   Antes conviene guardar una copia de `/srv/tenants/recepzia` para poder volver atrás. Caddy (`ruby-edge`) sirve archivos estáticos: no hace falta reiniciar nada.
5. Se comprueba en https://recepzia.com con el móvil y se valida el JSON-LD con la prueba de resultados enriquecidos de Google.
