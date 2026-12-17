# Sistema de contenido para Instagram

Preparado el 17-dic-2026. Objetivo: publicaciones y reels de la **máxima calidad** posible con presupuesto casi cero. Claude hace el trabajo pesado, **Alberto decide en cada paso** y **nada se publica sin su visto bueno**. Se apoya en `docs/MARCA.md` (tono, colores, tipografías), `docs/marca/` (recursos) y `docs/CAPTACION.md` (para qué sirve Instagram en la captación).

## 1. Herramientas elegidas

| Para qué | Herramienta | Por qué | Coste | Dónde se ejecuta |
|---|---|---|---|---|
| Imágenes y fotos generadas | **Google Flow** con Nano Banana 2 | Muy alta calidad; en Flow, Nano Banana 2 no gasta créditos (según Google) | Suscripción Google AI Plus/Pro (POR CONFIRMAR si Alberto ya la tiene) | Navegador. **Flow no tiene API**: Claude escribe los prompts y Alberto genera y elige |
| Imágenes por API (opcional) | Nano Banana por API de Gemini o Vertex | Automatizable desde el servidor | ≈ 0,03-0,13 $ por imagen, según el modelo (fuentes no oficiales, POR CONFIRMAR) | Servidor |
| Vídeo generativo (planos de recurso) | Flow: Veo 3.1 y Gemini Omni | Planos cortos y realistas | Créditos de la suscripción | Navegador |
| **Montaje, reels con texto animado y carruseles de marca** | **HyperFrames** (código abierto, de HeyGen) | Las escenas se escriben en HTML y CSS con los colores y tipografías de `MARCA.md`; Claude lo maneja con sus *skills*; el render es determinista y sin marca de agua | 0 € | **Servidor**, en un contenedor (no en este PC) |
| Alternativa a HyperFrames | Remotion (React) | Más maduro | Gratis para empresas de hasta 3 empleados (POR CONFIRMAR si aplica a Soluciones Internet SL); si no, 25 $ al mes | Servidor |
| Demos del producto | Grabación real del simulador y del panel | Lo auténtico convierte más que lo generado | 0 € | Navegador del panel |
| Voz en off | **La voz de Alberto** (más confianza) o una voz sintética (ElevenLabs u otra, POR CONFIRMAR) | — | 0 € / según plan | Móvil o servidor |
| Programar y publicar (fase 1) | **Meta Business Suite** | Oficial, gratis, sin riesgo | 0 € | Navegador |
| Programar y publicar (fase 2) | **Postiz** autoalojado + su MCP | Código abierto; Claude puede dejar publicaciones programadas para que Alberto las apruebe | 0 € (servidor propio) | Servidor |

Descartadas por ahora: Canva Pro, CapCut Pro, Predis y similares de pago. Hacen lo mismo que lo anterior con menos control de la marca.

### Decisiones de Alberto (17-dic-2026)

- **Sin automatización total.** Alberto interviene en todo momento para que el resultado no sea genérico. Claude propone, prepara y ejecuta lo mecánico; el criterio y la selección son de Alberto.
- **Google Flow con Claude in Chrome:** en lugar de copiar prompts a mano, Claude maneja Flow en el Chrome de Alberto (con su sesión de Google) mientras él mira y corrige. Primero Alberto enseña cómo lo usa, en una sesión guiada en la que Claude ve la pantalla, o con capturas y pasos escritos. Claude no puede ver un vídeo grabado. Con eso se escribe una guía `flow-procedimiento.md` que Claude sigue. Hay que revisar si las condiciones de Google permiten usar Flow de forma automatizada (POR CONFIRMAR); en cualquier caso, siempre con Alberto presente, nunca desatendido.
- **Los mensajes privados los llevará Muse.** No está confirmado que Muse pueda gestionar la bandeja de una cuenta de Empresa de Instagram: es un agente personal y no hay pruebas de que envíe DM por terceros (POR CONFIRMAR al probarlo). Si no puede, el plan B es la bandeja de Meta Business Suite, con Muse como asistente para redactar.

## 2. Flujo de trabajo (con los puntos de decisión de Alberto)

```mermaid
flowchart TD
  P[1. Plan del mes<br/>Claude propone 12-16 piezas] -->|✋ Alberto aprueba| G[2. Guion y textos<br/>por pieza]
  G -->|✋ Alberto corrige| V[3. Visuales<br/>prompts de Flow, grabaciones, HyperFrames]
  V -->|✋ Alberto elige variantes| M[4. Montaje y render<br/>en el servidor]
  M -->|✋ Alberto revisa el vídeo o carrusel final| S[5. Programar<br/>Business Suite o Postiz]
  S -->|✋ Alberto da el OK final| PUB[Publicado]
  PUB --> D[6. Métricas semanales<br/>Claude resume y propone ajustes]
  D --> P
```

Formatos base (plantillas HyperFrames con la marca, se hacen una vez):
- **Reel** 1080×1920, 15-30 s: problema → demo real → resultado → llamada a la acción («Prueba Ruby en tu WhatsApp»).
- **Carrusel** 1080×1350, 5-8 diapositivas: consejos para barberías, «cuánto cuesta un no-show», antes y después de la agenda.
- **Historias**: encuestas y cajas de preguntas para generar conversación (permitido escribir después a quien interactúa).

Pilares de contenido (propuesta): 40 % educación para el dueño del negocio, 30 % demo del producto, 20 % casos y testimonios (cuando existan), 10 % detrás de las cámaras.

## 3. Conectar las cuentas de Instagram

Requisitos (se comparte trabajo con `docs/META-WHATSAPP.md`: **la misma cuenta nueva de Meta Business sirve para las dos cosas**):
1. Cuenta de Instagram de Recepzia en modo **profesional (Empresa)**.
2. **Página de Facebook** de Recepzia vinculada a esa cuenta.
3. Las dos dentro del **portfolio de Meta Business** nuevo.
4. Una **app de Meta** (puede ser la misma de WhatsApp) con el producto Instagram y el permiso de publicación de contenido (nombre exacto POR CONFIRMAR: `instagram_business_content_publish` o `instagram_content_publish`). Para publicar solo en la cuenta propia, la app en **modo desarrollo** con Alberto como administrador podría bastar sin revisión de Meta (POR CONFIRMAR).
5. El token se guarda **en el servidor** (Postiz) y en KeePass, nunca en el chat.

Límites que hay que conocer: hasta 100 publicaciones por API cada 24 h (un carrusel cuenta como una); los carruseles admiten hasta 10 elementos; por API las imágenes van en JPEG; las historias por API solo con cuentas de Empresa (POR CONFIRMAR).

Cómo actuará Claude:
- **Fase 1:** prepara los archivos y textos finales; Alberto los programa en Business Suite.
- **Fase 2:** con Postiz y su MCP, Claude deja las publicaciones **programadas en borrador**; Alberto las aprueba. **Cada publicación necesita su OK explícito.**
- Mensajes directos: los lleva **Muse** (ver arriba), solo para responder a quien escribe o interactúa (ventana de 24 h de Meta). Nada de DM masivos en frío (ver `CAPTACION.md`).
- Para los anuncios hay un MCP oficial, Meta Ads MCP (beta). Meta menciona también un «Instagram Business MCP», pero falta confirmar su alcance.

## 4. Cosas que no hay que olvidar

- **Etiqueta de contenido IA:** Meta pide marcar como «Info de IA» el vídeo y el audio fotorrealistas generados. El Reglamento de IA (art. 50) obliga a señalar los *deepfakes* (POR CONFIRMAR el alcance). Regla propia: nunca hacer pasar por real a una persona o un negocio generado por IA.
- **Música:** la biblioteca de Instagram solo se puede usar desde la app. Para lo que se sube montado hace falta música libre de derechos.
- **Derechos de imagen:** las fotos de barberías clientes y de sus clientes necesitan permiso por escrito.
- **Seguridad:** verificación en dos pasos en Instagram, Facebook y Meta Business, con las credenciales en KeePass.
- **Dónde se trabaja:** nada instalado en este PC. El render se hace en el servidor (contenedor), y Flow y Business Suite van en el navegador de cualquier equipo.
- **Medición:** Insights cada semana (alcance, guardados, compartidos, clics en el enlace o en WhatsApp, mensajes). Se mantiene lo que funciona.
- **Banco de estilo para no ser genérico:** 15-20 publicaciones de referencia que a Alberto le gusten, y otras tantas que no, con una línea de por qué. Es lo que más mejora el resultado.
- **Cara visible:** en un producto para negocios locales, que salga el fundador (Alberto) suele funcionar mejor que el contenido sin rostro. Decisión de Alberto.
- **Comentarios públicos:** hay que decidir quién los contesta (¿Muse? ¿Alberto?). No son lo mismo que los DM.
- **Perfil:** nombre de usuario, biografía, foto con el logotipo y un enlace único (web o demo por WhatsApp cuando exista). Destacados: «Cómo funciona», «Precios» (cuando estén decididos) y «Preguntas».
- **Dónde se guardan los originales:** una carpeta en el servidor (fuera de git, porque son archivos grandes) con copia en la nube personal de Alberto.
- **Datos de los DM:** los mensajes con posibles clientes son datos personales. Si los gestiona Muse, Meta es quien los trata; hay que mencionarlo en la política de privacidad (ver `docs/legal/`).
- **Coherencia con la web:** no prometer en Instagram nada que el producto no haga (ver `docs/externos/CONTRADICCIONES.md`); precios solo cuando estén decididos (D-08).

## 5. Primeros pasos propuestos

1. Alberto: ¿hay ya cuenta de Instagram de Recepzia? ¿Tiene suscripción de Google AI (para Flow)?
2. Claude: plantillas HyperFrames con la marca (1 reel y 1 carrusel) renderizadas en el servidor, para que Alberto juzgue la calidad.
3. Claude: plan de contenido del primer mes con 12 piezas y sus prompts de Flow.
4. Cuando exista la cuenta de Meta nueva: conectar Instagram y valorar Postiz.

## Fuentes (consultadas el 17-dic-2026)

- Google Flow y Nano Banana: [aireiter](https://aireiter.com/blog/google-flow-overview), [futureaitechx](https://futureaitechx.com/tools/google-flow), [virse, precios](https://www.virse.ai/blog/nano-banana-pricing), [veonano, precios](https://veonano.com/blog/posts/nano-banana-pricing)
- HyperFrames: [documentación de HeyGen](https://hyperframes.heygen.com/introduction), [GitHub](https://github.com/Hyperframes/Hyperframes), [reseña de andrew.ooo](https://andrew.ooo/posts/hyperframes-heygen-html-video-agents-review/)
- Remotion: [licencia y FAQ](https://www.remotion.dev/docs/license/faq), [precios](https://remotion.dev/pricing)
- API de Instagram: [lots.social, límites](https://blog.lots.social/instagram-api-publishing-limits-and-requirements), [postzen](https://www.postzen.dev/blog/instagram-api-integration-guide), [outstand](https://www.outstand.so/blog/instagram-graph-api)
- Postiz: [README](https://raw.githubusercontent.com/gitroomhq/postiz-app/HEAD/README.md), [Postiz MCP](https://mcpservers.org/servers/postiz-mcp)
- MCP de Meta: [documentación](https://developers.facebook.com/documentation/mcp), [novedades de oct-2026](https://developers.facebook.com/blog/post/2026/10/26/new-on-social-technologies-mcp/), [Meta Ads MCP](https://developers.facebook.com/blog/post/2026/07/16/meta-ads-mcp-server/)
