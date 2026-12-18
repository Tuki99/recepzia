# Presentación de la cuenta de Recepzia

Decidido con Alberto el 18-dic: habla solo la marca (sin caras ni nombres) y apunta a todos los sectores con cita.

## Orden para dejar el perfil listo (domingo 20 o lunes 21 antes de las 10:00)

1. **Foto de perfil**: `perfil.png`. Es la campana sobre azul noche, centrada, con margen para el recorte en círculo.
2. **Nombre** (el campo «Nombre», que sale en el buscador): `Recepzia · Recepcionista por WhatsApp`
3. **Biografía** (unos 150 caracteres):
   > Tu recepcionista por WhatsApp 🛎️
   > Contesta a tus clientes en segundos y les da cita, a cualquier hora.
   > Barberías · estética · clínicas · talleres
   > 👇 Escríbenos y te la enseñamos
4. **Categoría**: «Software» o «Servicio empresarial». POR CONFIRMAR cuál ofrece Instagram al configurar la cuenta profesional.
5. **Enlace**: recepzia.com (ver la pregunta abierta al final).
6. **Post fijado «Qué es Recepzia»**: lunes 21 a las 10:00. Al publicarlo: «…» › «Fijar en el perfil».
7. **Historias de presentación**: las tres seguidas, el lunes 21 por la mañana (`historia-1/2/3.png`).
8. **Destacadas**: guarda las tres historias en una destacada «Qué es», con la portada `destacada-que-es.png`. Las otras tres portadas («Cómo funciona», «Consejos», «Preguntas») se usan cuando tengan historias que guardar.

Esa semana el reel del lunes 21 pasa a ser el segundo post de la cuenta y el post fijado queda arriba.

## Formatos y zonas seguras (comprobados con `contenido/motor/guias.mjs`)

| Formato | Tamaño | Lo que tapa Instagram | Cómo está hecho |
|---|---|---|---|
| Post y carrusel | 1080×1440 (3:4) | Nada en el feed. La cuadrícula del perfil lo enseña entero | Márgenes de 84 px a los lados; membrete arriba y pie abajo |
| Reel | 1080×1920 | Arriba 220 px, abajo 420 px, derecha 140 px (botones). La cuadrícula del perfil recorta 240 px arriba y abajo | Campana y reloj desde 236 px, subtítulos con 160 px libres a la derecha, móvil y agenda por encima de 1500 px, logotipo final reducido y desplazado a la izquierda |
| Historia | 1080×1920 | Arriba 250 px (barra y perfil), abajo 280 px (responder) | Texto desde 300 px, logotipo a 340 px del borde inferior; hueco libre en el centro para el sticker |
| Foto de perfil | 1080×1080 | Recorte en círculo | Campana centrada dentro del círculo |
| Portada de destacada | 1080×1920 | Recorte en círculo del centro | Icono de 480 px en el centro exacto |

POR CONFIRMAR: las medidas exactas cambian con la versión de la app. Están redondeadas hacia el lado seguro.

## Lo que dicen los textos, comprobado en el código de producción (18-dic)

| Lo que decimos | Estado |
|---|---|
| Ofrece horas libres y apunta la cita | Sí: busca huecos reales en la agenda y crea la cita, también con un profesional concreto |
| Recuerda la cita el día antes | Sí, 24 h antes por defecto (cada negocio lo puede cambiar). Fuera de la ventana de 24 h de WhatsApp necesita la plantilla «reminder» aprobada por Meta |
| Avisa a la lista de espera si alguien cancela | Sí, activada por defecto: ofrece el hueco y, si caduca la oferta, se lo ofrece al siguiente |
| Pide la reseña | Existe, pero viene apagada: cada negocio la activa y pone su enlace. Por eso los textos dicen «si quieres» o «puede» |
| Pasa la conversación a una persona | Sí: si el cliente lo pide, está molesto o no se resuelve en dos intentos |
| A cualquier hora | Sí, con un tope diario de respuestas con IA por negocio; pasado el tope contesta con respuestas básicas hasta el día siguiente |
| En segundos | POR CONFIRMAR: no está medido |
| **Contesta tu WhatsApp** | **Aún no con clientes reales**: sin cuenta de Meta, el bot solo funciona en el simulador (F2 de `docs/ESTADO.md`). Las demos se hacen con el simulador |

## Pregunta abierta: el enlace de la biografía

La web que está publicada hoy en recepzia.com promete cosas que no existen o no cuadran: llamadas, «24/7» sin cupo y precios «muy pronto» (punto F9 de `docs/ESTADO.md`). Mandar ahí a quien llega desde Instagram es un riesgo comercial y legal.

Opciones:
1. Publicar antes la web nueva (rama `web-astro`) y enlazarla. Es lo recomendado.
2. Mientras tanto, enlazar a un chat de WhatsApp para pedir la demo. POR CONFIRMAR: qué número.
3. No poner enlace y pedir que escriban por privado.
