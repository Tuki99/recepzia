# Captación de clientes: canales, límites y decisión

Preparado el 17-dic-2026 para decidir cómo conseguir los primeros negocios de pago (objetivo: primeros clientes en 3 meses). Se apoya en `docs/ESTRATEGIA.md` y `docs/VENTAS.md`, en `docs/PRECIOS-COMPETENCIA.md` y en la investigación sobre Muse. **No es asesoramiento legal**: lo marcado ⚖️ hay que confirmarlo con un asesor.

## 1. Las reglas que mandan sobre todos los canales

| Regla | Qué implica |
|---|---|
| ⚖️ **LSSI art. 21**: comunicaciones comerciales electrónicas solo con **consentimiento previo**, también a empresas, salvo la excepción de relación contractual previa (soft opt-in) | Email en frío a una lista obtenida por *scraping* = riesgo de sanción de la AEPD. Algunas guías defienden el interés legítimo en B2B con direcciones profesionales, pero es una postura discutida. Probablemente afecta también a los DM y a WhatsApp (POR CONFIRMAR) |
| **Meta / WhatsApp**: el negocio solo puede escribir primero a quien dio su **opt-in**; los envíos masivos se denuncian y el número se bloquea | **Nunca** se capta en frío desde el número de WhatsApp que usará el producto |
| **Muse** (agente personal de Meta, en España desde el 7-dic-2026) pide aprobación antes de cada acción y **no tiene API** | Sirve como **asistente de Alberto**, no como motor de envíos desde Recepzia. Usar Muse **no cambia** las reglas de arriba |
| **Competidor nuevo: Meta Business Agent** (jun-2026). Responde a los clientes en WhatsApp, Instagram y Messenger; gratis hasta cierto uso en la app y ≈4-5 céntimos por mensaje por API | El argumento «contesta WhatsApp con IA» ya no basta. Hay que vender **agenda real + lista de espera que recupera huecos + recordatorios + panel** |

## 2. Canales posibles

Coste: € = 0 €, €€ = ≤ 30 € puntuales, €€€ = más. Riesgo legal: ✅ bajo · ⚠️ medio · ❌ alto.

| # | Canal | Cómo | Coste | Legal | Escala | Encaje ahora |
|---|---|---|---|---|---|---|
| 1 | **Visita en persona** a barberías cercanas | Guion de 5 min y demo en el móvil (`docs/VENTAS.md`), hoja de una página (`docs/folleto.html`), priorizar con Admin → Leads | € | ✅ | Baja (≈ 10-20 visitas/semana) | **Alto**: es lo que más convierte al principio |
| 2 | **Demo en tu WhatsApp por QR o enlace** | Un número de demo de Recepzia: el dueño escanea el QR o pulsa «Prueba Ruby» y es **él** quien escribe primero (opt-in de verdad). Ve el producto funcionando y deja su contacto | € (Meta: las conversaciones que inicia el usuario son casi gratis) | ✅ | Media/alta | **Alto**: muestra el producto y genera consentimiento. Necesita la cuenta de Meta |
| 3 | **Muse como asistente** | Cada mañana, Recepzia saca de Admin → Leads una lista corta con mensaje personalizado (`lib/leads/copy.ts`). Alberto se la pasa a Muse para: preparar las visitas (dirección, horario, reseñas), **seguimiento** de quien ya dio su contacto o consentimiento, agendar demos y recordatorios | € | ✅ si se usa con quien consintió · ⚠️/❌ en frío | Media | **Medio**: ahorra tiempo; no sustituye al canal 1 |
| 4 | **Instagram**: contenido y DMs manuales | 3 publicaciones a la semana (`docs/ESTRATEGIA.md` §3). DM uno a uno a quien interactúa | € | ⚠️ los DM en frío (POR CONFIRMAR) · ✅ las respuestas a quien interactúa | Media | Medio |
| 5 | **Anuncios que abren WhatsApp** (Click-to-WhatsApp, Meta Ads) | Anuncio local («¿Pierdes citas por no contestar?») que abre el chat de la demo; ventana gratis de 72 h tras el clic (POR CONFIRMAR con Meta) | €€ (se paga el anuncio) | ✅ (inicia el usuario) | Alta | Medio: probar con 20-30 € cuando exista la demo |
| 6 | **Google**: Perfil de Empresa de Recepzia + SEO local + páginas por sector y ciudad | Páginas «recepcionista WhatsApp para barberías en Zaragoza», etc. | € | ✅ | Media (lenta) | Medio: preparar ya, rinde en meses |
| 7 | **Fundadores y referidos** | 10 plazas de fundador a cambio de testimonio o caso; cada cliente que traiga otro, 1 mes gratis | € (descuento) | ✅ | Media | **Alto** en cuanto haya 1-2 clientes |
| 8 | **Socios del sector** | Distribuidores de productos de barbería, academias de barbería, gestorías, diseñadores web locales, proveedores de TPV: comisión por cliente o acuerdo | € | ✅ (B2B con acuerdo) | Media/alta | Medio: requiere contactos. POR CONFIRMAR quién hay en Zaragoza |
| 9 | **Directorios y comparadores** (Capterra, G2, comparadores españoles) | Ficha gratuita + reseñas de los primeros clientes | € | ✅ | Baja/media | Bajo ahora; útil con reseñas |
| 10 | **Ferias, eventos y gremios** del sector | Stand o charla; asociaciones de peluquería y barbería | €€-€€€ | ✅ | Media | Bajo por presupuesto |
| 11 | Email en frío a los leads del *scraping* | Envío desde el panel (Admin → Leads → email) | € | ❌ | Alta | **No recomendado** (`docs/ESTRATEGIA.md` §4) |
| 12 | WhatsApp en frío o masivo | — | € | ❌ y riesgo de bloqueo del número | — | **Descartado** |

## 3. Propuesta para los 3 primeros meses (pendiente de decisión)

1. **Ya**: visitas en persona (canal 1) con la demo del simulador. Muse como asistente para preparar las rutas y hacer el seguimiento (canal 3). Abrir el Perfil de Empresa de Google (canal 6).
2. **En cuanto haya cuenta de Meta**: número de demo con QR y enlace (canal 2) en el folleto, la web e Instagram.
3. **Con 1-3 clientes**: fundadores y referidos (canal 7) y la primera prueba de anuncios Click-to-WhatsApp con 20-30 € (canal 5).
4. **En paralelo**: buscar 2-3 socios del sector en Zaragoza (canal 8).
5. **Medir** por canal: visitas, demos, pruebas y altas (ESTRATEGIA §4, embudo). Cada mes se mantiene lo que funciona y se descarta lo que no.

## 4. Flujo propuesto con Muse (asistente, no motor)

```mermaid
flowchart LR
  L[Admin → Leads<br/>puntuación y filtro] --> D[Lista del día<br/>5-10 negocios + mensaje]
  D --> M[Alberto se la pasa a Muse]
  M --> V[Prepara la visita<br/>ruta, horario, reseñas]
  M --> F[Seguimiento solo a quien<br/>dio contacto o consentimiento]
  V --> R[Visita + demo]
  R --> C[Registrar resultado<br/>en Admin → Leads]
  F --> C
```

Qué haría falta en Recepzia (sin construir todavía): un botón «Lista del día» en Admin → Leads que exporte o copie la lista con los mensajes, y un campo de **consentimiento** (fecha y canal) en cada lead para saber a quién se puede escribir.

## 5. Decisiones para Alberto

- ¿Ciudad y sector para empezar (¿Zaragoza?, ¿barberías?) y cuántas visitas a la semana?
- ¿Se crea un **número de demo** aparte del número del producto?
- ¿Presupuesto para la primera prueba de anuncios (20-30 €)?
- ¿Qué hacer con los 353 leads del *scraping*: solo para visitas en persona, o borrarlos? ⚖️

## Fuentes (consultadas el 17-dic-2026)

- LSSI y consentimiento en B2B: [Fieldfisher](https://www.fieldfisher.com/es-es/locations/spain/insights/bases-datos-empresariales), [Atico34](https://protecciondatos-lopd.com/empresas/lssi-comunicaciones-comerciales/), [iubenda, soft opt-in](https://www.iubenda.com/es/email-marketing-con-soft-opt-in/), [Overloop (postura permisiva)](https://overloop.com/blog/es/b2b-cold-email-espana-rgpd-aepd)
- Click-to-WhatsApp y precios: [Meta, pricing](https://developers.facebook.com/docs/whatsapp/pricing), [Twilio](https://www.twilio.com/en-us/blog/products/2026-guide-to-create-ads-that-click-to-whatsapp-with-twilio), [Gurusup](https://gurusup.com/blog/whatsapp-api-pricing)
- Muse y Meta Business Agent: [ChatMaxima](https://chatmaxima.com/blog/meta-muse-ai-agent-businesses-whatsapp-messenger/), [eesel](https://www.eesel.ai/blog/meta-muse-small-business-pricing), [498A, Muse en España](https://498advance.com/en/blog/muse-agente-ia-meta-espana.html), [AI Agent Index, Business Agent](https://theaiagentindex.com/agents/meta-business-agent)
- Mercado: [Yeasy](https://www.que.es/2025/09/23/yeasy-el-saas-100-espanol-que-lidera-la-gestion-para-barberias-y-se-consolida-entre-las-startups-tecnologicas-mas-prometedoras/), [Capterra, software para barberías](https://www.capterra.es/directory/31458/barbershop/software), [AgendaPro](https://agendapro.com/es-es/barberia/software-para-barberias)
