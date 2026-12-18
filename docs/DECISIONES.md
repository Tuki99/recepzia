# Registro de decisiones

Formato: fecha · decisión · motivo · fuente. Las decisiones anteriores al 17-dic se han reconstruido a partir de documentos y commits; cuando la fecha no consta, se indica **POR CONFIRMAR**. Añade las nuevas arriba.

## Pendientes de decidir

| Id | Tema | Opciones | Recomendación |
|---|---|---|---|
| D-07 | **Desde dónde se despliega** | (a) Seguir con `~/ruby-dev` y que `~/recepzia` sea solo la copia organizada. (b) Sustituir el historial de `/srv/tenants/ruby` y `~/ruby-dev` por el de `~/recepzia`, con historial limpio, y desplegar desde `~/recepzia`. (c) GitHub como fuente y el servidor hace *pull* | (b) y después (c), con ventana de mantenimiento: un solo repositorio, sin datos de prospectos y con remoto |
| D-08 | Precios y oferta | Ver `PRECIOS-COMPETENCIA.md` (Esencial 39 €, Ruby 69 €, Clínica 99 €, fundadores 49 €) | Decidir junto con el repaso de la web |
| D-09 | Destino de las copias fuera del servidor | PC o servidor que aporte Alberto; nube gratuita cifrada | Esperar al equipo de Alberto |
| D-10 | Marca por sector | «Recepzia» con versiones por sector (Ruby = barberías) frente a un producto único con plantillas | Alberto se inclina por versiones por sector: POR CONFIRMAR los nombres |

## Decisiones tomadas

| Fecha | Decisión | Motivo | Fuente |
|---|---|---|---|
| 2026-12-18 | **Precios**: Solo 39 €, Equipo 69 €, Salud 89 € (+149 € de alta), Dental 119 € (+149 € de alta), al mes sin IVA; cupos de 150/500/800/800 conversaciones; exceso 0,15 €; 10 plazas de fundador a 49 € en Equipo; **prueba gratis de 14 días** (sin garantía de devolución); sin permanencia | Competir con Fresha y Booksy cubriendo el coste por mensaje de Meta y la IA; la prueba quita el miedo a contratar | `web/src/data/sitio.ts` (rama `web-astro`), `docs/PRECIOS-COMPETENCIA.md` |
| 2026-12-18 | Cobro por **factura manual** de Soluciones Internet S.L. tras una demo; sin pasarela de pago por ahora | Lo más rápido para los primeros clientes | — |
| 2026-12-18 | La app **cuenta** las conversaciones por plan y avisa al 80 % y al 100 %, sin cortar el servicio; el exceso se factura a mano | La web promete cupos que la app no medía | Rama `planes-cupos` |
| 2026-12-18 | La web nueva se publica en producción solo con el visto bueno expreso de Alberto, guardando la actual para volver atrás | No tocar producción sin permiso | — |
| 2026-12-17 | Copia organizada en `~/recepzia`; datos de prospectos **fuera de git** (`~/recepzia-privado`) y eliminados de todo el historial | Son datos de terceros y no deben llegar a un remoto | Alberto (Fase 2) |
| 2026-12-17 | El historial de julio (bundles) se conserva como ramas `archive/2026-07/*` | No perder historia; el hueco entre julio y noviembre no es recuperable | Alberto (Fase 2) |
| 2026-12-17 | Nueva clave de copias `22AD95B6…E0E2D8`; la privada, en el PC de Alberto y en KeePass, nunca en el servidor | Nadie tenía la privada anterior (`DE2DAC4D…`): las copias no se podían abrir | Fase 0 |
| 2026-12-17 | Parado el `next dev` de `~/ruby-test` (puerto 3005) | Instancia zombi abierta en la LAN y sin carpeta | Fase 0 |
| 2026-12-17 | Remoto futuro: GitHub, sin subir nada sin permiso | — | Alberto |
| 2026-12-17 | Prioridad a herramientas **autoalojadas** y presupuesto casi cero (20-30 € puntuales) | Recursos actuales | Alberto |
| 2026-12-17 | Recepzia irá a **todo tipo de negocios**, no solo a barberías | Objetivo de negocio | Alberto |
| 2026-12-17 | Los demás proyectos del servidor no son de Recepzia; de **Solunet no se borra nada** | — | Alberto |
| 2026-11-26 | Bot con Claude Haiku 5.5, tope de 200 respuestas al día por negocio; un recordatorio por defecto y reseña una sola vez por cliente | Coste por negocio de ~1,5 $/mes, con techo | `docs/COSTES.md`, commit «Costes» |
| 2026-11-2x | Precios propuestos: 49 € fundadores (10 primeros) y 79 € estándar | Primer planteamiento; **revisándose** (D-08) | Commit «Precios», `docs/ESTRATEGIA.md` |
| 2026-11 | No hacer mailing masivo con datos obtenidos por *scraping*; venta directa de proximidad | Legalidad (RGPD/LSSI) y eficacia | `docs/ESTRATEGIA.md` §4 |
| 2026-11-23 | Despliegue en un solo comando con tests, SQL versionado, salud y vuelta atrás automática | Despliegues repetibles y seguros | ROADMAP A2/A3, `scripts/deploy.sh` |
| 2026-11-23 | La imagen **no** aplica cambios de esquema al arrancar | Que un reinicio o una vuelta atrás nunca migre por sorpresa | `Dockerfile` |
| 2026-11-22 | Puerto 3032 publicado solo en el puente de Docker (`172.17.0.1`) | No exponer la app sin pasar por Caddy | Commit «Publicar el puerto 3032…» |
| 2026-11-22 | Git reiniciado desde el estado desplegado («imagen del 9-ago») | El historial anterior estaba fuera del servidor o se había perdido | Primer commit de `main` |
| 2026-07-22 | Copias cifradas con clave pública; la privada, solo en el PC de Alberto | Que el servidor no pueda descifrar sus propias copias si se compromete | `scripts/backup-db.sh` |
| 2026-07-20 | Despliegue con `SEED=none` por defecto | No resembrar demo sobre datos reales | `deploy/DEPLOY.md` |
| 2026-07-12 | Usar siempre `docker-compose.host.yml` | `prod.yml` creó por error una BD vacía | `deploy/DEPLOY.md` |
| 2026-07 (POR CONFIRMAR) | WhatsApp por la **API oficial de Meta**, configurada por negocio en BD; se descarta la vía no oficial (Baileys) | La no oficial es frágil y no vale para un producto de pago | `_estado.md` (red team), `deploy/DEPLOY.md` |
| 2026-07 (POR CONFIRMAR) | Sin Ollama en producción; IA en la nube (Anthropic) | Sin GPU; coste bajo de Haiku | `deploy/DEPLOY.md` |
| 2026-06-17 | Publicar con el Caddy compartido del host (`ruby-edge`) en `ruby.recepzia.com` | Un único proxy para el servidor | `deploy/DEPLOY.md` |
| 2026-06 (POR CONFIRMAR) | **Una BD para todos los negocios** con aislamiento por `tenantId`, en vez de una instancia por barbería | Más simple de operar; la idea original no se llegó a montar | `lib/tenant-db.ts` frente a `docs/ARCHITECTURE.md` |
| 2026-06-13 | Next.js + Prisma + autenticación propia | Arranque del proyecto | `docs/ARCHITECTURE.md` |

## Notas

- Al reescribir el historial en `~/recepzia` cambian los hashes: lo desplegado (`ruby-web:50c52d1`) es `350bf6c` en `~/recepzia`.
