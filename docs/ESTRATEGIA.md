# Recepzia · Precio, contenido y ventas (plan con datos, noviembre 2026)

> Cómo leer esto: cada recomendación lleva su fuente. Donde los datos son de un proveedor
> (que tiene interés en sus cifras) o no hay estudio fiable, lo digo. Lo que no se puede
> demostrar con datos ajenos se decide con **una prueba propia medida** (sección 5).

---

## 1. Precio: ¿es justo y alguien lo pagaría?

### Qué paga hoy una barbería en España
| Producto | Qué hace | Precio | Fuente |
|---|---|---|---|
| **Booksy** | Agenda + reservas por app | **34,99 € + IVA/mes** y **8 €/mes por empleado extra** (3 barberos ≈ **51 €**). Sin permanencia. Comisión del 30 % en la primera visita de clientes «Boost». | [Booksy (barberías)](https://biz.booksy.com/es-es/quien-nos-ama/barberias), [Pabau](https://pabau.com/es/blog/booksy-precio/) |
| **Treatwell** | Agenda + marketplace | Desde **29 €/mes** (Capterra) **+ 25 % de comisión** en las primeras reservas de clientes nuevos | [Treatwell partners](https://www.treatwell.es/partners/precios/), [Capterra](https://www.capterra.es/software/181827/treatwell-connect) |
| **Fresha** | Agenda | Según una fuente europea, **14,95 €/mes** autónomo o **9,95 € por profesional**. No pude confirmar el precio oficial en España. | [Fresha pricing](https://fresha.com/pricing), [GlossGenius](https://glossgenius.com/blog/fresha-pricing) |
| **Chatbots de WhatsApp genéricos** | Responden, no gestionan la agenda | **15–50 €/mes** (Manychat 15, Tidio 29, Landbot 40–200). Agencia local: **149 € de alta + 49 €/mes**. | [Guía Upliora 2026](https://www.upliora.es/blog/ia-para-peluquerias-centros-estetica-belleza-2026), [Techconcepts](https://techconcepts.org/es/local/whatsapp-instagram-chatbot) |
| **Recepcionistas IA de voz** | Atienden llamadas | Presupuesto a medida o **0,75–1,50 $/minuto + cuota** | [AInora](https://ainora.lt/es/recepcionista-ia-salones-belleza), [Zenoti](https://www.zenoti.com/es/thecheckin/ai-receptionist-vs-call-bot) |

**Conclusión:** la barbería ya está acostumbrada a pagar **35–65 € al mes** solo por la agenda.
Recepzia hace lo de Booksy (agenda), lo de un chatbot (WhatsApp) y además rellena huecos.
Para tener lo mismo hoy tendría que juntar **Booksy (~51 €) + un chatbot (~49 €) ≈ 100 €/mes**, y aun así
los dos no se hablan entre ellos.

### Cuánto vale lo que resuelve
- Plantones: los datos varían mucho según quién mida. **4 % de plantones y 4 % de cancelaciones**
  en barberías (datos de plataforma de [Zenoti 2026](https://www.zenoti.com/thecheckin/barbershop-trends-2026)),
  y **8–20 %** en barberías de varias sillas según [Vagaro](https://www.vagaro.com/learn/how-to-reduce-no-shows-in-a-barber-shop).
  Uso la cifra **más prudente (Zenoti)**.
- Ejemplo con una barbería de 3 sillas como la Demo (~450 citas/mes, ticket medio 16 €):
  un 8 % que se cae son **36 citas, unos 575 €/mes**. Si Ruby recupera **1 de cada 4**, son **~145 €/mes**,
  sin contar las horas de contestar WhatsApp.
  → Con un precio de 49–79 € **se paga solo con 4–5 huecos recuperados al mes**.

### Lo que te cuesta a ti cada barbería (y por qué 39 € es demasiado barato)
- **Meta cobra cada recordatorio** enviado fuera de la ventana de 24 h: **~0,02 $ por mensaje
  «utility» en España** ([tablas 2026 de SleekFlow con precios de Meta](https://sleekflow.io/blog/whatsapp-business-price),
  [Meta](https://developers.facebook.com/docs/whatsapp/pricing)).
  450 citas × 2 recordatorios ≈ **900 mensajes ≈ 18 $/mes** por barbería de 3 sillas.
- A eso hay que sumar la IA (Haiku, pocos euros al mes por barbería) y el servidor.
- A **39 €** te quedarían unos **15–20 € por barbería**: no da para dedicarle tiempo de soporte.

### Recomendación de precio
| Plan | Precio | Para quién |
|---|---|---|
| **Fundadores** (solo los 10 primeros) | **49 €/mes + IVA, fijo para siempre**, hasta 3 profesionales | Los que se arriesgan contigo. Se ofrece cara a cara, no se publica. |
| **Estándar** | **79 €/mes + IVA** hasta 3 profesionales, **+10 € por profesional extra** | Tras los fundadores o en cuanto haya casos reales |
| **Anual** | 2 meses gratis | Mejora tu caja y reduce bajas |

Condiciones:
- **30 días gratis** y alta hecha por ti.
- Sin permanencia.
- **Garantía:** «si en 30 días no recupera lo que cuesta, no pagas». Sale barato, porque Ruby ya
  muestra lo recuperado en euros.

Ajuste técnico recomendado: dejar **un solo recordatorio** por defecto (24 h). Así el gasto en Meta
baja a la mitad; el segundo (2 h antes) queda como opción.

**¿Alguien lo pagaría?** Sabemos que **ya pagan 35–65 € por menos** (Booksy y Treatwell). Pero no hay
ningún dato que demuestre que pagarán **por Recepzia** hasta que alguien lo haga.
Por eso el precio se valida en la calle (sección 5).
La forma: en cada visita, preguntar «¿cuánto te parece caro? ¿y barato?» antes de decir el precio,
y apuntarlo en Leads.

---

## 2. Contenido: herramientas

| Necesidad | Herramienta | Por qué |
|---|---|---|
| **Vídeos con motion** (animaciones de marca, «así funciona», cifras) | **HyperFrames** (HeyGen) | Código abierto con licencia **Apache 2.0**: uso comercial gratis, sin límites de equipo ni de renders ([GitHub](https://github.com/heygen-com/hyperframes), [reseña DEV](https://dev.to/andrew-ooo/hyperframes-review-heygens-html-to-video-for-ai-agents-170i)). Hace vídeo a partir de HTML, así que **lo puedo producir yo** con los colores, tipografías y pantallas de Recepzia. |
| (alternativa) | Remotion | Gratis **solo hasta 3 personas**; después, licencia de empresa desde 100 $/mes ([Remotion](https://www.remotion.dev/docs/license/pricing)). Hace lo mismo, pero con más ataduras. |
| **Grabaciones reales del móvil** | Grabación de pantalla + **CapCut** solo para cortar y subtitular | **No uses la música de CapCut en Instagram**: los «Commercial Sounds» solo están autorizados en CapCut y TikTok, y un elemento de uso personal convierte todo el vídeo en no comercial ([licencia de materiales de CapCut](https://www.capcut.com/clause/material-license-agreement), [análisis](https://autoae.online/blog/is-capcut-free-for-commercial-use)). Música: la biblioteca de audio de Instagram o pistas libres. |
| **Posts y carruseles** | **Plantillas HTML de marca convertidas a PNG** (las hago yo y las renderizo con Edge, como la hoja) | Gratis y con marca exacta (beige, tinta, latón, Fraunces y Manrope). Así no dependes de las licencias de plantillas de Canva. |

---

## 3. Estrategia en redes

### Qué papel tienen
Para vender a barberías **las redes no son el canal principal de captación**. Sirven para dar
**credibilidad** cuando el barbero te busca después de la visita, y para el **retargeting**.
La venta viene del contacto directo (sección 4). Por eso el objetivo es tener poco contenido,
constante y muy bueno, no volumen.

### Dónde
- **Instagram, la red principal.** Es donde están los barberos y donde enseñan su trabajo.
  - En el *Estudio Social Media 2026* (≈150 profesionales, entre ellos pymes y autónomos), Instagram es la red
    que mejor funciona para el **33 %**, frente al **12 %** de TikTok ([wwwhatsnew](https://wwwhatsnew.com/2026/01/22/redes-sociales-en-2026-del-estar-al-rendir-en-un-ecosistema-saturado/)).
  - Según IAB Spain 2026, el **86 %** de los internautas usa redes y el **54 %** busca información en ellas
    antes de comprar ([ppc.land sobre IAB Spain](https://ppc.land/spains-social-media-users-jump-to-7-2-platforms-but-42-quit-at-least-one/)).
- **TikTok, secundaria:** se republican los mismos Reels sin trabajo extra. En ese mismo estudio es la
  apuesta que más crece (67 %).
- **LinkedIn y Facebook, no:** tu cliente no está ahí.

### Qué formato
- **Reels para que te encuentren.** En cuentas pequeñas (1.000–5.000 seguidores), los Reels de empresa
  alcanzan un **9,78 %** de los seguidores, frente al **8,80 %** de los carruseles y el **7 %** de las imágenes
  ([Socialinsider, enero–junio 2026](https://www.socialinsider.io/blog/instagram-reels-engagement/)).
  Según [Buffer](https://buffer.com/resources/data-best-content-format-social-media/), los Reels llegan a
  **2,25 veces** más gente que una imagen.
- **Carruseles para convencer.** Consiguen **109 % más interacción por persona alcanzada** que los Reels
  ([Buffer](https://buffer.com/resources/data-best-content-format-social-media/)) y se guardan. Son ideales para
  «cuánto pierdes con los plantones».
- (Los porcentajes de interacción están todos entre el 0,4 % y el 0,6 % y cambian de un trimestre a otro.
  Lo que es estable es la tendencia: Reels para llegar, carruseles para convencer.)

### Calendario (3 publicaciones a la semana, sostenible para una persona)
| Día | Formato | Ejemplos |
|---|---|---|
| Lunes | **Reel de producto** (HyperFrames o grabación del móvil) | «Un cliente escribe a las 23:47… y Ruby le da cita», «Se cae una cita: mira qué pasa» |
| Miércoles | **Carrusel educativo** | «Cuánto te cuestan los plantones al año», «5 mensajes de WhatsApp que te quitan 1 hora al día» |
| Viernes | **Prueba social / detrás de escena** | Wolf con datos reales (en cuanto los haya), visitas a barberías, el barbero usando el panel |
| A diario | Stories | Encuestas («¿cuántos WhatsApp contestas al día?»): las respuestas son leads |

Reglas:
- Subtítulos siempre (casi todo se ve sin sonido).
- La primera frase en pantalla resume el problema.
- Mostrar siempre la pantalla real.
- Si usas IA en el contenido, dilo: el **87 %** de los usuarios pide que se etiquete
  ([IAB Spain 2026](https://ppc.land/spains-social-media-users-jump-to-7-2-platforms-but-42-quit-at-least-one/)).

---

## 4. Cómo vender: qué funciona y qué es legal

### Lo que NO recomiendo: mailing masivo con datos obtenidos por scraping
- **Es ilegal en España, también entre empresas.** La LSSI (art. 21) exige consentimiento previo para
  enviar comunicaciones comerciales por correo.
  - La AEPD lo sanciona ([resolución AEPD](https://www.aepd.es/documento/a-00251-2018.pdf)).
  - El art. 19 de la LOPDGDD **no** cubre el marketing en B2B ([Fieldfisher](https://www.fieldfisher.com/es-es/locations/spain/insights/bases-datos-empresariales)).
  - Solo se puede escribir sin consentimiento a quien ya es cliente y sobre servicios parecidos (art. 21.2).
- **Tampoco funciona.** Las cifras de respuesta van del **0,45 %** ([Belkins](https://belkins.io/blog/cold-email-response-rates))
  al **3–5 %** ([Apollo](https://www.apollo.io/insights/what-is-a-good-benchmark-for-reply-rates-in-cold-outreach)).
  Con 300 barberías saldrían entre 1 y 15 respuestas, y además te arriesgas a una sanción y a que tu dominio
  acabe en listas de spam.
- **WhatsApp masivo en frío: no.** La política de Meta exige consentimiento, y los bloqueos y denuncias acaban
  en suspensión de la cuenta ([Política de WhatsApp Business](https://whatsappbusiness.com/es-la/policy/)).
  Esa cuenta es tu producto.

### Lo que SÍ recomiendo: venta directa de proximidad, en una secuencia
1. **Visita presencial con la demo en la mano (el canal principal).**
   - No hay un estudio fiable que compare la visita con la llamada en pequeño comercio ([HubSpot](https://blog.hubspot.es/sales/que-es-cambaceo)
     lo trata solo de forma cualitativa).
   - Pero tu producto se entiende **viéndolo**: el barbero escribe a Ruby y ve cómo le da cita.
     Eso no se puede hacer por correo.
   - Ventaja de Zaragoza: puedes hacer 8–10 visitas en una mañana por zonas.
2. **Llamada de seguimiento** a los 3–4 días a quien ya visitaste. También vale como primer contacto
   con barberías lejanas.
   - Es legal si te basas en el **interés legítimo**, con una **evaluación de proporcionalidad documentada**
     y ofreciendo siempre la opción de no volver a llamar.
   - **Nunca a números aleatorios.** Las llamadas a **autónomos** también están dentro de la norma.
   - Base legal: art. 66.1.b de la Ley General de Telecomunicaciones y Circular 1/2023 de la AEPD
     ([AEPD](https://www.aepd.es/es/prensa-y-comunicacion/notas-de-prensa/la-aepd-publica-la-circular-sobre-el-derecho-de-los-usuarios),
     [BOE](https://www.boe.es/eli/es/cir/2023/06/26/1)).
   - Rendimiento orientativo: una media del **2,7 %** de llamadas en frío acaban en reunión
     ([Cognism 2026](https://www.cognism.com/reports/cold-calling-report-2026)).
     En seguimiento de una visita debería ser bastante más alto, pero eso lo mediremos.
3. **Instagram 1 a 1, a mano (nunca masivo).** Primero sigues la cuenta y comentas su trabajo;
   después le escribes un mensaje personalizado con un vídeo de 30 s. Sirve sobre todo para abrir la puerta de la visita.
4. **Correo o WhatsApp solo después de hablar** y con su permiso («¿te mando el vídeo?»).
   Así es legal y mucho más eficaz.
5. **Referidos y aliados:** un mes gratis por cada barbería que traiga y que se quede. Además, comisión a
   distribuidores de producto y academias, que visitan barberías a diario.

### Números del embudo (hipótesis que hay que medir, no datos)
Objetivo: **10 barberías de pago en 60 días**.
- Visita → demo: 50 %
- Demo → prueba: 30 %
- Prueba → pago: 60 %

Eso da un **9 % de visita a cliente**: harían falta **~110 visitas**, es decir, **11 mañanas de 10 visitas**
(unas 2 mañanas por semana durante 6 semanas). Si en las 30 primeras visitas los porcentajes reales salen
peores, se cambia el guion o el precio, no el canal.

---

## 5. Plan de las próximas 6 semanas

| Semana | Ventas | Contenido | Producto |
|---|---|---|---|
| 1 | Seleccionar 60 barberías en Leads (nivel A/B, sin reservas online) y agruparlas por zona. 2 mañanas de visitas. | Optimizar el perfil de Instagram + 3 publicaciones iniciales (Reel de producto, carrusel de plantones, quién soy). | 1 recordatorio por defecto; precios 49/79 en la web y la hoja. |
| 2–3 | 2 mañanas/semana + llamadas de seguimiento. Apuntar en Leads qué precio les parece caro o barato. | 3 publicaciones/semana. | Meta: plantillas y número (en cuanto tengas acceso). |
| 4 | Revisar los números del embudo con ~40 visitas y ajustar guion y precio. | Primer caso con datos de Wolf (si ya lleva 2 semanas con WhatsApp). | Arreglar lo que salga del piloto. |
| 5–6 | 2–3 mañanas/semana. Activar referidos. Contactar 2 distribuidores. | Testimonio en vídeo de Wolf. | — |

**Qué mido cada semana:** visitas, demos, pruebas, clientes, el precio que dicen «caro» y «barato»,
y lo que Ruby recupera en cada cliente.

---

## Lo que necesito de ti para empezar
1. **Decidir los precios** (mi propuesta: 49 € para fundadores y 79 € el estándar).
2. **Abrir o recuperar la cuenta de Instagram** de Recepzia. Yo preparo la bio, los destacados
   y las 3 primeras publicaciones.
3. **Visto bueno a HyperFrames**: instalo la herramienta en el servidor de desarrollo y te hago
   el primer Reel de 15 s.
4. **Antes de llamar:** que un abogado revise en una hora la evaluación de interés legítimo
   (puedo prepararte el borrador). Esto es un resumen, no asesoramiento jurídico.
