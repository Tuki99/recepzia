# Herramientas para Recepzia: informe de adopción

**Fecha de la investigación:** 17 de diciembre de 2026 (todas las fuentes se consultaron ese día salvo que se indique otra fecha).
**Alcance:** solo investigación web. No se ha tocado ningún servidor, no se ha instalado nada y no se han creado cuentas.

**Contexto con el que se ha evaluado todo:**
- Next.js 15 + Prisma + Postgres 16 en Docker, Caddy delante, Claude como modelo y WhatsApp con la API oficial de Meta (cuenta aún por crear).
- Un único servidor Ubuntu 24.04 (máquina virtual) compartido con otros proyectos. Disco de 63 GB al 74 % (16 GB libres). **La RAM no se conoce: POR CONFIRMAR**, y condiciona varias decisiones.
- No hay ninguna copia fuera del servidor y el git solo existe en local. Todos los clientes actuales son pruebas.
- Presupuesto casi nulo: como mucho 20-30 € puntuales. Preferencia por autoalojar. Más adelante habrá un PC o servidor propio para las copias.

**Cómo leer el informe:**
- Los precios llevan el IVA indicado; donde no se indica, son «sin IVA» (los proveedores extranjeros en B2B suelen facturar con inversión del sujeto pasivo).
- «RAM» y «disco» son cifras aproximadas de terceros, no medidas en vuestro servidor.
- **POR CONFIRMAR** = no se ha podido comprobar en una fuente fiable y actual. No se ha inventado ningún precio.
- La **esfuerzo** se mide en horas de una persona con Claude Code: **B** < 2 h · **M** 2-8 h · **A** > 8 h.

---

## 1. Tabla resumen

| # | Área | Problema | Recomendación | Precio | Docker / autoalojable | RAM aprox. | Esfuerzo | Lista |
|---|---|---|---|---|---|---|---|---|
| 1 | Copias | No hay copia fuera del servidor | **restic** + `pg_dump` diario hacia **Cloudflare R2** o **Backblaze B2** (los dos tienen 10 GB gratis). Cuando llegue el PC propio, segundo destino ahí | 0 € mientras quepa en 10 GB | Sí (restic es un binario o una imagen) | Decenas de MB, y solo mientras se ejecuta | M | **Hacer ya** |
| 2 | Copias | Nadie comprueba que las copias se restauran | Restauración automática semanal en un Postgres temporal y aviso a Healthchecks | 0 € | Sí | ~200-300 MB durante unos minutos (POR CONFIRMAR) | M | **Hacer ya** |
| 3 | Código | El git solo está en local | Repositorio privado en GitHub (es ya otra copia externa) | 0 € | n/a | 0 | B | **Hacer ya** |
| 4 | Vigilancia | Nadie se entera si cae la web o falla un cron | **Healthchecks.io** gratis (20 comprobaciones): crons, copias y «latido» del servidor | 0 € | El servicio es SaaS; también se puede autoalojar (BSD) | 0 en el servidor | B | **Hacer ya** |
| 5 | Vigilancia | Comprobar desde fuera la web y la API | **Uptime Kuma** en una máquina distinta del servidor (el PC futuro) o un monitor externo gratis | 0 € | Sí | Mejor ≥ 1-2 GB libres (anécdotas) | B | Probar |
| 6 | Vigilancia | Disco al 74 %, sin métricas | **Beszel** (agente ~23 MB) con alerta de disco > 85 % | 0 € | Sí | Agente ~23 MB | B | **Hacer ya** |
| 7 | Vigilancia | Errores de la aplicación invisibles | **GlitchTip** (compatible con el SDK de Sentry) | 0 € | Sí | ≥ 512 MB (2 GB recomendados) | M | Probar |
| 8 | Secretos | `.env` sueltos y claves que pueden acabar en git | **SOPS + age** (secretos cifrados en el repositorio) + **GitHub Actions Secrets** + **gitleaks** | 0 € | No necesita servicio | 0 | M | **Hacer ya** |
| 9 | Secretos | Contraseñas de personas (Meta, Anthropic, registrador, banco…) | **Vaultwarden** o Bitwarden en la nube | 0 € | Sí | ~50-60 MB | B | Probar |
| 10 | CI | Nada valida el código antes de desplegar | **GitHub Actions**: lint, tipos, `prisma validate`, tests y build. Acciones fijadas por SHA. **Dependabot** | 0 € dentro de los minutos incluidos (cifra exacta POR CONFIRMAR) | Runners de GitHub (no en producción) | 0 en el servidor | M | **Hacer ya** |
| 11 | SSH | El servidor está expuesto | Solo claves, sin root ni contraseña, **fail2ban**, **ufw** (ojo con Docker), **unattended-upgrades** | 0 € | Paquetes de Ubuntu | < 50 MB | B | **Hacer ya** |
| 12 | SSH | Puerto 22 abierto a Internet | VPN: **Tailscale** (el plan gratis es **solo no comercial**), **Headscale/NetBird** o WireGuard a mano | 0 € autoalojado | Sí | Bajo | M | Probar |
| 13 | Seguridad | Bloqueo colaborativo de IPs y protección de Caddy | **CrowdSec** | 0 € (versión comunitaria) | Sí | POR CONFIRMAR | M | Vigilar |
| 14 | Despliegue | Despliegues manuales | Workflow de GitHub Actions que entra por SSH con una clave limitada y hace `docker compose pull && up -d` | 0 € | Sí | 0 | M | Probar |
| 15 | Soporte | Pasar una conversación de WhatsApp a una persona | Hacerlo dentro del panel de Recepzia. **Chatwoot** pide 4 GB | 0 € | Sí | Chatwoot: 4 GB mínimo oficial | A | Vigilar |
| 16 | Alta de negocio | Dar de alta un negocio a mano | Lista de pasos + skill de Claude Code + alta guiada de WhatsApp (Embedded Signup, POR CONFIRMAR) | 0 € | n/a | 0 | M | Probar |
| 17 | Ventas/CRM | Seguir a los negocios interesados | Hoja de cálculo o GitHub Projects ahora; **Twenty** cuando haya volumen | 0 € | Twenty: sí | Twenty: 2-4 GB | B / M | Vigilar |
| 18 | Facturación | Facturar a los clientes cumpliendo VERI\*FACTU | **App gratuita VERI\*FACTU de la AEAT** con pocas facturas; **Quipu** u otro programa certificado cuando crezca | 0 € (Quipu desde 168 €/año sin IVA) | AEAT: no; FacturaScripts: sí | — | B | **Hacer ya** (decisión) |
| 19 | Facturación | Cobrar suscripciones | **Stripe** (1,5 % + 0,25 € con tarjeta del EEE; SEPA 0,35 €) | Por transacción | No (SaaS) | 0 | M | Probar |
| 20 | Legal/RGPD | Recepzia trata datos de clientes de terceros | Contrato de encargado (cláusulas de la AEPD), registro de actividades, lista de subencargados (Anthropic, Meta, alojamiento) | 0 € (sin abogado) | n/a | 0 | M | **Hacer ya** |
| 21 | Legal/Meta | Política de Meta sobre IA y precio de los mensajes de servicio | Revisar las condiciones antes de abrir la cuenta | — | — | — | B | Vigilar |
| 22 | Marketing | Captar negocios locales | **Perfil de Empresa de Google** + **Umami** (sin cookies) | 0 € | Umami: sí | ~512 MB | B | Probar |
| 23 | Marketing | Email y redes sociales | **Listmonk** (necesita SMTP); **Postiz** pesa demasiado | 0 € + envío SMTP POR CONFIRMAR | Sí | Listmonk ~512 MB; Postiz ≥ 2 GB | M | Vigilar |
| 24 | Contenido/vídeo | Demos y tutoriales | OBS Studio + Kdenlive o DaVinci Resolve (versión gratuita) | 0 € (POR CONFIRMAR) | Escritorio | — | B | Probar |
| 25 | Diseño | Interfaz y material gráfico | Penpot (autoalojable) o Figma/Canva gratis | 0 € (POR CONFIRMAR) | Penpot: sí | POR CONFIRMAR | B | Vigilar |
| 26 | Documentación | Conocimiento solo en la cabeza del dueño | `docs/` en Markdown dentro del repositorio + `CLAUDE.md`; **Docmost** más adelante | 0 € | Docmost: sí | POR CONFIRMAR | B | **Hacer ya** (Markdown) |
| 27 | Claude Code | Repetir instrucciones y riesgo en producción | `CLAUDE.md`, hooks que bloquean comandos peligrosos, skills (despliegue, restauración, alta) y MCP de GitHub | Incluido en Claude | n/a | 0 | M | **Hacer ya** |

> Presupuesto de RAM: no conviene meter al servidor compartido nada que pida más de 1 GB (Chatwoot, Twenty, Postiz, Plausible) hasta conocer la RAM libre real. Lo marcado «Hacer ya» suma menos de ~150 MB permanentes.

---

## 2. Detalle por área

### 2.1 Copias externas cifradas con prueba de restauración (PRIORIDAD ABSOLUTA)

**Problema.** Hoy un fallo del disco, un `docker volume rm` equivocado o un problema con el proveedor de la máquina virtual se llevaría la base de datos, la configuración y el código, porque el git también está en local. La copia tiene que salir del servidor, ir cifrada y probarse restaurándola, no solo comprobando que el archivo existe.

**Qué copiar:**
1. Postgres: `pg_dump -Fc` diario dentro del contenedor. Es una copia lógica y coherente. Copiar en caliente el directorio de datos no sirve.
2. `docker-compose.yml`, `Caddyfile` y los secretos ya cifrados con SOPS (ver 2.3).
3. Archivos subidos por los usuarios, si los hay (POR CONFIRMAR).
4. El código, empujándolo a GitHub (ver 2.4).

**Herramienta de copia (2-3 opciones):**

| Opción | Puntos fuertes | Riesgos | RAM / disco | Esfuerzo |
|---|---|---|---|---|
| **restic** (recomendada) | Cifra siempre por defecto, deduplica, admite S3/B2/R2/SFTP/rest-server, tiene imagen Docker y es la comunidad más grande. Versión estable 0.19.x a mediados de 2026 | Si se pierde la contraseña, la copia no sirve: guardarla fuera del servidor (Vaultwarden y papel) | Poca y solo mientras se ejecuta | M |
| **BorgBackup + borgmatic** | Repositorios un 10-30 % más pequeños según algunas fuentes; borgmatic integra Postgres y los avisos | Solo funciona bien por SSH (no habla S3); Borg 2.0 sigue en beta, no hay que usarlo | Baja | M |
| **Kopia** | Interfaz web y modo servidor | Comunidad más pequeña; formato incompatible con restic | Baja | M |

Opcional: **Backrest**, una interfaz web para restic (`garethgeorge/backrest`, puerto 9898, binario de unos 25 MB). **No trae autenticación propia**: si se instala, solo detrás de Caddy con autenticación o dentro de la VPN.

**Destino (2-3 opciones):**

| Destino | Precio | Notas | Riesgos |
|---|---|---|---|
| **Cloudflare R2** | 10 GB-mes gratis; después 0,015 $/GB-mes; salida de datos gratis | El volcado de una base de pruebas cabrá de sobra en 10 GB | Los datos están en EE. UU. o en la UE según la región que se elija (POR CONFIRMAR si se puede fijar la UE en el plan gratis); necesita cuenta de Cloudflare |
| **Backblaze B2** | Primeros 10 GB gratis; después 6,95 $/TB-mes | Las claves de aplicación pueden limitarse a un solo bucket y el bloqueo de objetos protege frente a borrados (detalle POR CONFIRMAR) | Hay fuentes con el precio antiguo de 6 $/TB: vale el de la web oficial |
| **Hetzner Storage Box BX11** | 1 TB por 3,20 €/mes sin IVA, sin permanencia | SFTP/borg/restic nativos; centro de datos en la UE | Hetzner subió precios el 1 de abril de 2026 y la cifra encontrada **no tiene fecha: POR CONFIRMAR**. Es un gasto mensual (unos 38-46 €/año), por encima del presupuesto puntual |
| **PC o servidor propio** (cuando llegue) | 0 € (electricidad) | `restic rest-server --append-only` impide que alguien que entre en el servidor borre las copias | Hay que vigilarlo como un servidor más; sin sitio físico distinto no cumple la regla 3-2-1 |

**Recomendación:** restic → R2 o B2 (gratis) ya mismo, y como segundo destino el PC propio cuando llegue. Con eso se tienen 3 copias en 2 soportes y 1 fuera del sitio.

**Prueba de restauración automática (semanal):** un script que
1. hace `restic restore latest` a un directorio temporal;
2. levanta un `postgres:16` desechable y ejecuta `pg_restore`;
3. lanza consultas de control (número de negocios, de citas y la fecha de la última cita);
4. envía el resultado a Healthchecks (`/start`, éxito o `/fail`) y destruye el contenedor.

Además, una vez al trimestre, una restauración manual completa en otra máquina, cronometrada y anotada en `docs/restauracion.md`.

**Riesgos comunes:**
- Quedarse sin disco por los volcados locales (hoy quedan 16 GB libres): rotar y borrar después de subir.
- Contraseña de restic perdida.
- Claves del destino con permiso de borrado guardadas en el mismo servidor: usar claves que solo puedan escribir o un repositorio en modo solo añadir.

**Fuentes:**
- [Comparativa restic, Borg y Kopia (selfhosting.sh)](https://selfhosting.sh/compare/restic-vs-kopia-vs-borgbackup/)
- [Restic vs Borg vs Kopia 2026 (techfuelhq)](https://techfuelhq.com/homelab/restic-vs-borg-vs-kopia-2026/)
- [Guía de beancount.io, nov. 2026](https://beancount.io/blog/2026/11/28/restic-vs-borg-vs-kopia-open-source-backup-small-business-guide)
- [Backrest en GitHub](https://www.github.com/garethgeorge/backrest)
- [Backrest en Docker Hub](https://hub.docker.com/r/garethgeorge/backrest)
- [Precios de Cloudflare R2](https://developers.cloudflare.com/r2/pricing)
- [Calculadora de R2](https://r2-calculator.cloudflare.com/)
- [Precios de Backblaze B2](https://www.backblaze.com/cloud-storage/pricing)
- [Hetzner BX11](https://www.hetzner.com/storage/storage-box/bx11?country=es)
- [Anuncio de la subida de precios de Hetzner](https://www.hetzner.com/pressroom/statement-price-adjustment)
- [Subida de precios de Hetzner (Tom's Hardware)](https://www.tomshardware.com/tech-industry/hetzner-to-raise-prices-by-up-to-37-percent-from-april-1)
- [Página de ajustes de precio de Hetzner](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/)

---

### 2.2 Vigilancia: avisos de caída, de cron, métricas y errores (PRIORIDAD ABSOLUTA)

**Problema.** Si el servidor, Caddy, la app o el webhook de WhatsApp caen, o una copia deja de ejecutarse, hoy nadie se entera. Un vigilante instalado en el mismo servidor no avisa si se cae el servidor entero: hace falta al menos una pieza **fuera**.

**a) Cron y copias (patrón de «interruptor de hombre muerto»)**

| Opción | Precio | Notas |
|---|---|---|
| **Healthchecks.io** (recomendada) | Plan Hobbyist gratis: 20 comprobaciones, 3 miembros de equipo y 100 entradas de registro por comprobación. Supporter 5 $/mes (mismas funciones); Business 20 $/mes (100 comprobaciones) | Es externo, así que avisa también si el servidor muere. Un cron que hace ping cada 5 minutos sirve de «latido». Avisa por email, Telegram, ntfy y otros canales |
| Healthchecks autoalojado | 0 € | Código BSD. Solo tiene sentido en una máquina distinta (el PC futuro) |
| Monitores «push» de Uptime Kuma | 0 € | Igual: no sirve si está en el mismo servidor |

**b) Disponibilidad HTTP (web, API y webhook)**

| Opción | Notas | RAM |
|---|---|---|
| **Uptime Kuma 2.x** | Interfaz web, página de estado pública, avisos a ntfy, Telegram y email. Versión 2.0 con MariaDB opcional e imagen `-slim` (~177 MB). Hubo problemas de memoria en 2.0.0 que se corrigieron en 2.0.2 | No hay mínimo oficial; anécdotas de falta de memoria con 1 GB y con 2 GB y unos 50 monitores |
| **Gatus** | Configuración en YAML dentro de git, un solo binario en Go, página de estado | ~30-40 MB |
| Monitor externo gratuito (Better Stack, UptimeRobot…) | Precios y límites gratis **POR CONFIRMAR** | 0 |

Recomendación: mientras no exista el PC, un monitor HTTP externo gratis o el propio Healthchecks (latido). Después, Uptime Kuma o Gatus **en el PC**, que vigile el servidor desde fuera.

**c) Métricas del servidor (disco al 74 %)**
- **Beszel:** un panel (PocketBase) y un agente de unos 23 MB que lee las estadísticas por contenedor desde el socket de Docker, con alertas de disco, CPU y RAM. Riesgo: montar el socket de Docker equivale a dar acceso de root; montarlo en solo lectura y no exponer el panel a Internet.
- Alternativa mínima: un script de cron con `df` que haga ping a Healthchecks `/fail` si se pasa del 85 %. Coste cero y RAM cero.

**d) Errores de la aplicación**
- **GlitchTip:** compatible con el SDK de Sentry, así que Next.js funciona con `@sentry/nextjs`. Pide unos 512 MB (2 GB recomendados) y hay quejas de un worker que gasta mucha RAM.
- **Sentry autoalojado:** pide 16 GB de RAM más 16 GB de swap, **descartado**.
- **Sentry SaaS gratis:** límites **POR CONFIRMAR**. Además envía datos de clientes a terceros (RGPD).
- Mientras tanto basta con registros estructurados (`pino`) y la rotación de logs de Docker (`max-size`), para que los logs no llenen el disco.

**e) Canal de avisos**
- **ntfy:** notificaciones push, autoalojable o en ntfy.sh, compatible con Uptime Kuma y con Healthchecks. En iOS depende del relé de ntfy.sh y hay informes de avisos sin sonido en iOS 26.2+.
- Telegram o email: 0 €, sin nada que mantener.

**Fuentes:**
- [Precios de Healthchecks.io](https://healthchecks.io/pricing)
- [Healthchecks.io en Capterra](https://www.capterra.com/p/249957/Healthchecksio/pricing/)
- [Uptime Kuma 2.0 (linuxiac)](https://linuxiac.com/uptime-kuma-2-0-arrives-with-mariadb-support-modern-ui-refresh/)
- [Hilo sobre memoria de Uptime Kuma 2.0 (Cloudron)](https://forum.cloudron.io/topic/14443/uptime-kuma-2.0.0-package/12)
- [Requisitos de hardware de Uptime Kuma (ZimaSpace)](https://shop.zimaspace.com/ko/pages/uptime-kuma-hardware-requirements)
- [Uptime Kuma vs Gatus (Bitdoze)](https://www.bitdoze.com/uptime-kuma-vs-gatus/)
- [Gatus con 50 endpoints en 40 MB (botmonster)](https://botmonster.com/posts/build-status-page-self-hosted-services-gatus/)
- [Beszel en GitHub](https://github.com/henrygd/beszel)
- [Guía de Beszel (RamNode)](https://ramnode.com/guides/series/monitoring/beszel)
- [Alternativas a Sentry autoalojadas (SSD Nodes)](https://www.ssdnodes.com/learn/self-hosted-error-tracking-sentry-alternatives)
- [Incidencia de RAM del worker de GlitchTip](https://gitlab.com/glitchtip/glitchtip-backend/-/issues/278)
- [Integraciones de ntfy](https://docs.ntfy.sh/integrations/)
- [Comparativa de pasarelas de notificaciones, jun. 2026](https://laoujin.github.io/Atlas/research/2026-06-09-self-hosted-vs-cloud-push-notification-gateways-for-docker-home-labs-2026/self-hosted-gateways-ntfy-gotify-apprise/)

---

### 2.3 Gestión de secretos (PRIORIDAD ABSOLUTA)

**Problema.** La clave de Anthropic, el token permanente de Meta, el secreto del webhook, la URL de Postgres y el secreto de sesión viven seguramente en `.env` sin cifrar, sin copia y sin control de quién los tiene. En cuanto el repositorio vaya a GitHub, un `.env` subido por error es una filtración.

| Opción | Para qué | Precio | RAM | Esfuerzo | Riesgos |
|---|---|---|---|---|---|
| **SOPS + age** (recomendada) | Secretos de la app cifrados dentro del repositorio; se descifran al desplegar y se entregan como archivo o `env_file` | 0 € | 0 (no es un servicio) | M | La clave privada de age es la «llave maestra»: guardarla en Vaultwarden y en papel. La rotación es manual. Ubuntu 24.04 trae `age` pero no SOPS (se instala desde las releases; versión 3.13.x a ago. 2026) |
| **GitHub Actions Secrets** | Claves que usa la CI (clave SSH de despliegue, clave de age) | 0 € | 0 | B | Con acciones de terceros sin fijar, un ataque a la cadena de suministro puede robarlos (caso Trivy, ver 2.4) |
| **Infisical autoalojado** | Interfaz, identidad por servicio, rotación | 0 € (edición comunitaria; funciones de pago POR CONFIRMAR) | Servicio con base de datos y Redis (cifra POR CONFIRMAR) | A | Un servicio más que mantener y copiar. Excesivo para una persona: **vigilar** |
| **Vaultwarden** | Contraseñas humanas y recuperación (cuentas de Meta, Anthropic, GitHub, dominio, banco, clave de age y contraseña de restic) | 0 € | ~50-60 MB (medido con `docker stats` por un tercero) | B | Si solo está en el servidor y el servidor cae, no hay contraseñas: exportarlo cifrado o usar Bitwarden en la nube (plan gratis POR CONFIRMAR) |

**Complementos gratuitos:**
- **gitleaks** como hook de pre-commit y en la CI, para detectar secretos antes del push.
- El escaneo de secretos de GitHub (disponibilidad en repositorios privados con plan Free **POR CONFIRMAR**).
- `.env*` en `.gitignore` desde el primer commit.
- Cambiar las claves de Anthropic y Meta antes del primer push si alguna vez estuvieron en un commit local.

**Fuentes:**
- [Infisical vs SOPS (página del fabricante, sesgada)](https://infisical.com/compare/infisical-vs-sops)
- [Gestor de secretos autoalojado (SSD Nodes)](https://www.ssdnodes.com/learn/self-hosted-secrets-manager)
- [Herramientas de secretos 2026 (DEV)](https://dev.to/_6638a39c349d7e9c85ee20/best-secrets-management-tools-2026-infisical-vs-doppler-vs-vault-vs-sops-vs-1password-2g39)
- [Vaultwarden vs Bitwarden (SSD Nodes)](https://www.ssdnodes.com/learn/vaultwarden-vs-bitwarden-self-hosted)
- [Bitwarden vs Vaultwarden (DEV)](https://dev.to/selfhostingsh/bitwarden-vs-vaultwarden-which-to-self-host-3ikn)

---

### 2.4 Desarrollo y CI con GitHub (PRIORIDAD ABSOLUTA)

**Problema.** El código solo está en un disco local y nada comprueba que compila antes de llegar a producción.

**Recomendación:**
1. **Repositorio privado en GitHub** y empujar todo. Es gratis y es ya una copia externa del código.
2. **GitHub Actions** en cada push o pull request:
   - `npm ci`, `next lint`, `tsc --noEmit`;
   - `prisma validate` y `prisma migrate diff`, para detectar migraciones que faltan;
   - los tests que existan;
   - `next build` y construcción de la imagen Docker, publicándola en GHCR (límites de almacenamiento de paquetes privados **POR CONFIRMAR**).
3. **Fijar todas las acciones de terceros por SHA completo**, no por etiqueta. En marzo de 2026 se reescribieron 75-76 etiquetas de `aquasecurity/trivy-action` con un ladrón de credenciales (CVE-2026-33634). Quien usaba etiquetas pudo perder sus secretos.
4. **Dependabot**, integrado y gratis, para npm, las imágenes Docker y las propias acciones. **Renovate** es más potente, pero la versión alojada podría ser de pago en repositorios privados por encima de cierto límite (**POR CONFIRMAR**); para un solo repositorio basta Dependabot.
5. Escaneo de imágenes: **Trivy**, solo fijado por SHA y tras revisar el aviso GHSA-69fq-xp46-6x23. La otra opción es Docker Scout (precio POR CONFIRMAR). Prioridad: probar.

**Precio.** Los repositorios privados consumen minutos incluidos en el plan; la cifra exacta del plan Free para 2026 está **POR CONFIRMAR** (históricamente eran 2.000 min/mes). GitHub bajó el precio de los runners alojados hasta un 39 % el 1 de enero de 2026. El cargo anunciado de 0,002 $/min para runners propios **se aplazó**: estado actual POR CONFIRMAR.

**Riesgo importante.** **No instalar un runner propio de GitHub en el servidor de producción**, que además es compartido: cualquier workflow (o una dependencia comprometida) ejecutaría código con acceso a producción. Usar los runners de GitHub y desplegar por SSH (ver 2.6).

**Fuentes:**
- [Novedad de precios de GitHub Actions (dic. 2025)](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/)
- [Cambios de precio 2026](https://resources.github.com/actions/2026-pricing-changes-for-github-actions/)
- [Documentación de facturación de Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- [Aviso de seguridad de Trivy](https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23)
- [Ataque a Trivy (Wiz)](https://wiz.io/blog/trivy-compromised-teampcp-supply-chain-attack)
- [Comparativa de bots de dependencias (Renovate)](https://docs.renovatebot.com/bot-comparison/)
- [Dependabot vs Renovate (appsecsanta)](https://appsecsanta.com/dependabot-vs-renovate)

---

### 2.5 Seguridad y protección SSH (PRIORIDAD ABSOLUTA)

**Problema.** Un servidor compartido y expuesto, con datos personales de clientes de los negocios.

**Base (todo con paquetes de Ubuntu, 0 €, esfuerzo B):**
- `sshd`: `PasswordAuthentication no`, `PermitRootLogin no`, `AllowUsers <usuario>` y claves ed25519 con frase de paso.
- **fail2ban:** el paquete de Ubuntu activa la jaula de `sshd` al instalarlo (versión 1.0.2 en 24.04). Muy eficaz para un único servidor con SSH.
- **ufw:** solo 22 (o el de la VPN), 80 y 443. **Riesgo:** los puertos que publica Docker (`ports:`) se saltan ufw porque Docker escribe sus propias reglas de iptables. Hay que publicar Postgres y los paneles solo en `127.0.0.1:` o no publicarlos (pendiente de revisar en el compose real, POR CONFIRMAR).
- **unattended-upgrades** para los parches de seguridad.
- Caddy ya renueva TLS. Añadir cabeceras de seguridad y limitar el tamaño de las peticiones al webhook.

**Quitar el SSH de Internet (probar):**

| Opción | Precio | Notas / riesgos |
|---|---|---|
| **Tailscale** | Plan Personal gratis: 6 usuarios, dispositivos ilimitados, 50 recursos etiquetados | **Solo para uso no comercial**: Recepzia es un negocio, así que haría falta un plan de pago (precio POR CONFIRMAR). Cambió de planes en abril de 2026 |
| **Headscale** (servidor de control compatible con los clientes de Tailscale) o **NetBird** autoalojado | 0 € | Hay que alojar el servidor de control fuera del servidor que protege, o en el mismo con cuidado de no quedarse fuera. RAM POR CONFIRMAR |
| **WireGuard** a mano | 0 € | Sin piezas extra; la gestión de claves es manual |

**CrowdSec (vigilar).** Comparte listas de bloqueo con la comunidad y tiene un bouncer para Caddy. A cambio, envía datos de los ataques a su API central. El paquete de Ubuntu universe (1.4.6) está muy anticuado: si se usa, desde su repositorio oficial y en versión 1.8.1 o posterior. Lo razonable es fail2ban ahora y probar CrowdSec en modo solo detección más adelante.

**Fuentes:**
- [CrowdSec vs fail2ban (SSD Nodes)](https://www.ssdnodes.com/learn/crowdsec-vs-fail2ban)
- [CrowdSec vs fail2ban (LumaDock)](https://lumadock.com/tutorials/crowdsec-vs-fail2ban?currency=1)
- [Precios de Tailscale](https://tailscale.com/pricing?plan=personal)
- [Preguntas frecuentes sobre precios de Tailscale](https://tailscale.com/docs/reference/faq/pricing)
- [Nuevos precios de Tailscale (abr. 2026)](https://tailscale.com/blog/pricing-v4)
- [Planes gratuitos de Tailscale](https://tailscale.com/docs/account/manage-plans/free-plans-discounts.md)

---

### 2.6 Despliegue

**Problema.** Desplegar a mano es lento y fácil de equivocar, y no queda registro de qué versión está en producción.

| Opción | Precio | RAM | Esfuerzo | Notas |
|---|---|---|---|---|
| **GitHub Actions → SSH → `docker compose pull && up -d`** (recomendada) | 0 € | 0 | M | Usuario `deploy` con una clave restringida (`command=` en `authorized_keys`), imagen etiquetada con el SHA del commit, `prisma migrate deploy` antes de arrancar y vuelta atrás cambiando la etiqueta |
| Kamal | 0 € | Bajo | M | Despliegues sin cortes; versión y encaje con Compose **POR CONFIRMAR** |
| Coolify / Dokploy (PaaS autoalojado) | 0 € | Relevante, POR CONFIRMAR | M | Otra capa más en un servidor compartido: **vigilar** |

Regla: **copia (`pg_dump`) antes de cada migración** en producción, dentro del propio workflow.

*No se ha consultado ninguna fuente actual de Kamal, Coolify ni Dokploy: todo lo relativo a ellos está POR CONFIRMAR.*

---

### 2.7 Soporte a los negocios (y a sus clientes)

**Problema.** Cuando la IA no sabe responder o el cliente pide hablar con una persona, el negocio necesita ver la conversación y contestar. Además, los negocios necesitan un canal para pedir ayuda a Recepzia.

- **Chatwoot:** bandeja multicanal con la API Cloud de WhatsApp. Mínimo oficial de 4 GB de RAM y 4 núcleos (hay páginas antiguas que dicen 8 GB). Es demasiado para el servidor compartido y duplica lo que el panel de Recepzia ya debería hacer. **Vigilar.**
- **Recomendado:** «pasar a humano» y «responder desde el panel» dentro de Recepzia. Es también una ventaja frente a Booksy y Treatwell (POR CONFIRMAR qué ofrecen ellos).
- Ayuda a los negocios: un número de WhatsApp de soporte atendido por la propia Recepzia (se usa el producto) y una página de preguntas frecuentes en Markdown.

**Fuentes:**
- [Requisitos de Chatwoot](https://developers.chatwoot.com/self-hosted/deployment/requirements)
- [Página de despliegue de Chatwoot (cifra antigua de 8 GB)](https://chatwoot.com/deploy)

---

### 2.8 Alta de un negocio nuevo

**Problema.** Para pasar de barberías a «todo tipo de negocios», el alta tiene que ser repetible: datos del negocio, servicios y duraciones, horarios, número de WhatsApp, tono del asistente y aceptación del contrato de encargado.

- **Lista de pasos en `docs/alta-negocio.md` + skill de Claude Code `alta-negocio`** que genere los datos iniciales (plantillas por sector: peluquería, estética, fisioterapia, taller…) y compruebe que no falte nada. Coste 0 €, esfuerzo M.
- **WhatsApp:** cada negocio necesita su número dado de alta en la plataforma de Meta. Hacerlo con la alta guiada de Meta (Embedded Signup) exige probablemente registrarse como *Tech Provider* o socio (**POR CONFIRMAR**). Mientras tanto, el alta será manual con cada negocio.
- **Plantillas de mensajes** (recordatorios de cita = categoría *utility*): las aprueba Meta, así que hay que prepararlas por idioma antes del alta.

---

### 2.9 Ventas y CRM

**Problema.** Seguir a los negocios interesados (contactado, demo, prueba, cliente), sobre todo cuando se busquen sectores nuevos.

| Opción | Precio | RAM | Cuándo |
|---|---|---|---|
| Hoja de cálculo o **GitHub Projects** | 0 € | 0 | Ahora (decenas de contactos) |
| **Twenty** (CRM libre) | 0 € autoalojado | Mínimo 2 GB, recomendados 4 GB (servidor, worker, Postgres y Redis) | Con más de ~100 contactos y otra máquina. Ojo: la imagen antigua `twenty-front` está obsoleta |
| Panel propio de Recepzia (tabla de «interesados») | 0 € | 0 | Si ya se registran altas y pruebas en la base de datos |

**Fuentes:**
- [Twenty con Docker Compose (documentación oficial)](https://docs.twenty.com/developers/self-hosting/docker-compose)
- [Guía de Twenty (RamNode)](https://ramnode.com/guides/twenty-crm)
- [Stack de Twenty (use-apify)](https://use-apify.com/docs/self-hosted/crm-and-gtm/twenty-crm)

---

### 2.10 Facturación (normativa VERI\*FACTU) y cobros

**Dos preguntas distintas:**

**a) ¿Cómo factura Recepzia a sus clientes?**
- Calendario según el RDL 15/2025, convalidado el 11/12/2025: sistemas adaptados **obligatorios el 1/1/2027 para sociedades y el 1/7/2027 para el resto (autónomos)**.
- El 5/10/2026 Hacienda anunció su intención de aplazarlo a **octubre de 2028**, para que coincida con la factura electrónica obligatoria. **A la fecha de este informe no consta publicado en el BOE: POR CONFIRMAR** antes de decidir.

| Opción | Precio | Notas |
|---|---|---|
| **App gratuita VERI\*FACTU de la AEAT** (recomendada mientras haya pocas facturas) | 0 € | Disponible en la Sede electrónica desde oct. 2025, con código QR y envío de registros. Pensada para pocas facturas y procesos sencillos. Sin API ni automatización |
| **Quipu** (u otro programa comercial adaptado) | Desde 168 €/año sin IVA (plan Starter, jul. 2026) | Supera el presupuesto; tiene sentido cuando haya ingresos |
| **FacturaScripts** (libre, PHP, autoalojable) | Núcleo gratis; precio del plugin VERI\*FACTU **POR CONFIRMAR** | Autoalojable en Docker. Comprobar que el plugin tiene la declaración responsable |
| ~~Invoice Ninja autoalojado~~ | — | Su equipo dijo que VERI\*FACTU llegaría primero a la versión alojada; en la autoalojada no está confirmado. **No usar en España por ahora** |

**b) ¿Recepzia se convierte en «software de facturación»?** Si el panel llega a emitir tickets o facturas para los negocios (por ejemplo, cobrar un corte), Recepzia pasa a ser **productor de un sistema informático de facturación**. Para los productores la obligación se mantuvo en el **29/07/2025** (no se aplazó): declaración responsable, registros encadenados, QR, etc.
**Recomendación:** no emitir facturas desde Recepzia; solo gestionar la agenda y, como mucho, exportar datos al programa de facturación del negocio. Revisar esto antes de añadir cualquier función de cobro.

**c) Cobro de suscripciones**

| Opción | Comisión | Notas |
|---|---|---|
| **Stripe** | Tarjeta estándar del EEE: 1,5 % + 0,25 €; SEPA: 0,35 €; tarjeta no europea entre 2,5 % y 3,25 % + 0,25 € según la fuente | La comisión de Stripe Billing (suscripciones) está **POR CONFIRMAR**. Stripe publica una guía de VERI\*FACTU, pero no sustituye al programa de facturación |
| Domiciliación SEPA del banco | POR CONFIRMAR (depende del banco) | Más barata con cuotas pequeñas; más trabajo manual |
| MONEI (Bizum) | POR CONFIRMAR | Interesante para negocios pequeños en España |

**Fuentes:**
- [Aplazamiento de VERI\*FACTU (asesolab)](https://asesolab.com/verifactu-2027-fechas-obligaciones/)
- [Calendario de VERI\*FACTU (webpsilon)](https://www.webpsilon.com/blog/verifactu-que-es-cuando-entra-en-vigor-y-a-quien-afecta/)
- [Nota sobre el aplazamiento (asesores-consultores)](https://asesores-consultores.com/nuevo-aplazamiento-de-verifactu-con-la-vista-puesta-en-2028/)
- [Alerta fiscal de KPMG sobre el calendario](https://assets.kpmg.com/content/dam/kpmgsites/es/pdf/2025/09/tax-alert-verifactu-calendario-adaptacion-sistemas-facturacion-23580700-4.pdf.coredownload.inline.pdf)
- [App gratuita VERI\*FACTU de la AEAT](https://sede.agenciatributaria.gob.es/Sede/ayuda/consultas-informaticas/presentacion-declaraciones-ayuda-tecnica/aplicacion-gratuita-verifactu-aeat.html)
- [Guía de la app de la AEAT (Billin)](https://www.billin.net/blog/aplicacion-gratuita-facturacion-verifactu/)
- [Mejor programa de facturación VERI\*FACTU (softabase, precio de Quipu)](https://softabase.com/es/guides/mejor-programa-facturacion-verifactu)
- [Foro de Invoice Ninja sobre VERI\*FACTU](https://forum.invoiceninja.com/t/request-for-verifactu-spain-implementation-in-self-hosted-versions-invoiceninja/22689)
- [Precios de Stripe en España](https://stripe.com/es/pricing)
- [Comisiones de Stripe (Quipu)](https://getquipu.com/blog/comisiones-stripe/)
- [MONEI o Stripe en España (quasa)](https://quasa.io/es/media/monei-o-stripe-en-espana-bizum-y-el-volumen-alteran-la-comision)

---

### 2.11 Legal, RGPD y condiciones de Meta

**Problema.** Recepzia guarda nombres, teléfonos, citas y conversaciones de los clientes de cada negocio. El negocio es **responsable del tratamiento** y Recepzia es **encargado**; Anthropic, Meta y el proveedor del servidor son **subencargados**.

**Qué hace falta (coste 0 € si se redacta con las guías oficiales; una revisión de abogado puntual entraría en el presupuesto, precio POR CONFIRMAR):**
1. **Contrato de encargado del tratamiento** con cada negocio, a partir de las cláusulas modelo de la AEPD y las directrices del CEPD: forma escrita (vale la electrónica), objeto, duración, instrucciones, seguridad, subencargados y devolución o borrado al terminar.
2. **Lista de subencargados**, con la transferencia internacional de cada uno (Anthropic y Meta están en EE. UU.; condiciones y DPA de Anthropic **POR CONFIRMAR**).
3. **Registro de actividades** y política de privacidad propia. La herramienta gratuita **Facilita** de la AEPD sirve para tratamientos de bajo riesgo de Recepzia como responsable, no para el contrato con los negocios. La AEPD no revisa contratos concretos.
4. **Plazos de conservación** de las conversaciones y borrado automático: se puede implementar con un cron que se vigile con Healthchecks.
5. **Transparencia de la IA:** avisar al cliente final de que habla con un asistente de IA. Fecha de aplicación del art. 50 del Reglamento de IA de la UE y posibles cambios de 2026 **POR CONFIRMAR**.

**Meta / WhatsApp (vigilar antes de crear la cuenta):**
- Meta cobra **por mensaje** desde el 1/7/2025. En España las estimaciones de terceros son: *utility* y autenticación unos **0,0166 €**; *marketing* entre **0,05 y 0,06 €**.
- **Mensajes de servicio dentro de la ventana de 24 h:** varias fuentes dicen que son gratis, pero la página de Meta sobre *proveedores de IA* indica que Meta **vuelve a cobrarlos desde el 1/10/2026**. Esto afecta directamente al coste por cliente de Recepzia: **POR CONFIRMAR en la tarifa oficial de Meta** antes de fijar precios.
- La política de Meta sobre chatbots de IA en la plataforma también requiere confirmación (**POR CONFIRMAR**): un asistente de un negocio concreto es un caso de uso distinto al de un asistente general.

**Fuentes:**
- [Cláusulas de contratos de encargado (AEPD)](https://www.aepd.es/documento/clausulas-contratos-encargado-tratamiento.pdf)
- [Guía de directrices de contratos (AEPD)](https://aepd.es/guias/guia-directrices-contratos.pdf)
- [Directrices 07/2020 del CEPD](https://www.edpb.europa.eu/system/files/2023-10/edpb_guidelines_202007_controllerprocessor_final_es.pdf)
- [Qué incluir en un contrato de encargado (CEPD)](https://www.edpb.europa.eu/sme-data-protection-guide/faq-frequently-asked-questions/answer/what-should-be-included-controller_es)
- [Decálogo de políticas de privacidad (AEPD)](https://WWW.AEPD.ES/documento/decalogo-politicas-de-privacidad-adaptacion-RGPD.pdf)
- [Contrato de tratamiento de datos (INCIBE)](https://www.incibe.es/empresas/blog/debe-contener-contrato-tratamiento-datos-personales)
- [Precios de WhatsApp Business Platform (Meta)](https://developers.facebook.com/docs/whatsapp/pricing)
- [Proveedores de IA en WhatsApp (Meta)](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/ai-providers)
- [Precios de WhatsApp en España (chatmaxima)](https://chatmaxima.com/whatsapp-api-pricing/spain/)
- [Precios de WhatsApp en España (whautomate)](https://whautomate.com/whatsapp-business-api-pricing-spain)

---

### 2.12 Marketing y SEO local

**Problema.** Captar negocios locales (barberías y otros sectores) sin presupuesto, compitiendo con Booksy y Treatwell.

| Herramienta | Precio | RAM | Notas |
|---|---|---|---|
| **Perfil de Empresa de Google** de Recepzia | 0 € (POR CONFIRMAR) | — | Base del SEO local, con reseñas de los primeros negocios |
| **Umami** (analítica sin cookies) | 0 € autoalojado (MIT) | ~512 MB, solo Postgres | Puede usar el Postgres existente en otra base de datos. Sin cookies no hace falta banner de consentimiento (revisar el caso concreto) |
| Plausible CE | 0 € (AGPL) | 1-2 GB (usa ClickHouse) | Demasiado pesado para el servidor compartido |
| **Listmonk** (boletines) | 0 € + proveedor SMTP (precio POR CONFIRMAR) | 128-512 MB | Prospección en frío por email: cuidado con el RGPD y la LSSI |
| Postiz (programar redes sociales) | 0 € | ≥ 2 GB, 6-9 contenedores | Excesivo: mejor la programación nativa de Meta Business Suite (gratis, POR CONFIRMAR) |
| Páginas por sector y ciudad («recepcionista IA para peluquerías en …») | 0 € | — | Con Next.js ya existente; Claude redacta y una persona revisa |

**Fuentes:**
- [Plausible vs Umami 2026 (canadianwebhosting)](https://blog.canadianwebhosting.com/plausible-vs-umami-self-hosted-analytics-2026/)
- [Plausible vs Umami (selfhosting.sh)](https://selfhosting.sh/compare/plausible-vs-umami/)
- [Requisitos de hardware de Listmonk (ZimaSpace)](https://shop.zimaspace.com/pages/listmonk-hardware-requirements)
- [Requisitos de sistema de Postiz](https://docs.postiz.com/installation/system-requirements)
- [Postiz autoalojado barato (DEV)](https://dev.to/pratikpathak/the-cheapest-and-safest-way-to-host-postiz-self-hosted-tutorial-4n3g)

---

### 2.13 Contenido y vídeo

**Problema.** Demos de 60-90 s para enseñar el producto a los negocios, tutoriales de alta y piezas para redes.

- Grabación: **OBS Studio** (libre).
- Edición: **Kdenlive** (libre) o **DaVinci Resolve** (versión gratuita).
- Guiones, subtítulos y textos: Claude, ya pagado.
- Demo en vídeo sin datos reales: usar un negocio ficticio de pruebas (por RGPD).

Precios, licencias y versiones: **POR CONFIRMAR**. No se ha consultado ninguna fuente actual para esta área.

---

### 2.14 Diseño

- **Penpot:** libre y autoalojable; requisitos de RAM **POR CONFIRMAR** (no apareció en la búsqueda).
- Alternativas: **Figma** gratis o **Canva** gratis para material de marketing (límites **POR CONFIRMAR**).
- Para la interfaz del panel conviene más una biblioteca de componentes en el código que una herramienta de diseño aparte.

**Prioridad:** vigilar.

---

### 2.15 Documentación

**Problema.** Todo el conocimiento operativo (cómo desplegar, restaurar, dar de alta un negocio o rotar una clave) está en la cabeza del dueño.

- **Ahora:** carpeta `docs/` en Markdown dentro del repositorio:
  - `restauracion.md`
  - `despliegue.md`
  - `alta-negocio.md`
  - `secretos.md` (dónde está cada secreto, nunca su valor)
  - `incidentes.md`

  Es gratis, tiene versiones, se copia con el código y Claude Code la lee.
- **Más adelante:** **Docmost** (AGPL, con autenticación propia) mejor que Outline, que exige un proveedor de SSO externo y usa licencia BSL. RAM POR CONFIRMAR. **Vigilar.**

**Fuentes:**
- [Docmost vs Outline (DEV)](https://dev.to/selfhostingsh/docmost-vs-outline-which-wiki-to-self-host-2j7)
- [Docmost vs Outline 2026 (Elestio)](https://blog.elest.io/docmost-vs-outline-which-self-hosted-notion-alternative-in-2026/)

---

### 2.16 Trabajo con Claude Code

Según la documentación oficial, cada pieza tiene un papel:
- **CLAUDE.md:** contexto que siempre está presente.
- **Skills:** flujos que se cargan solo cuando se piden.
- **MCP:** conexiones con sistemas externos.
- **Subagentes:** trabajo aislado.
- **Hooks:** automatización que se ejecuta fuera del modelo.
- **Tareas programadas** (antes «routines»): en la nube por horario o eventos de GitHub, y también en Claude Code Desktop.

| Pieza | Propuesta concreta para Recepzia | Esfuerzo |
|---|---|---|
| `CLAUDE.md` | Arquitectura, comandos (dev, test, migrate), reglas: «nunca tocar producción sin confirmación», «toda migración con copia previa», «sin secretos en el código», convenciones en español | B |
| **Hooks** | `PreToolUse` que bloquee `docker volume rm`, `DROP`, `prisma migrate reset` y `ssh <producción>` sin aprobación; `PostToolUse` que pase el formateador y `tsc`; hook de gitleaks | M |
| **Skills** | `desplegar`, `probar-restauracion`, `alta-negocio`, `rotar-secreto`, `informe-incidente` | M |
| **MCP** | GitHub (incidencias y pull requests); Postgres **solo lectura y solo en local o pruebas**, nunca producción | B |
| **Tareas programadas** | Revisión semanal: pull requests de Dependabot, estado de Healthchecks, espacio en disco. **No dar a una tarea en la nube credenciales de producción** | B |

Riesgo: cualquier pieza que dé a Claude acceso a producción (clave SSH, URL de la base de datos) amplía el daño posible de un error. Mantenerlo en local o en pruebas y desplegar solo mediante la CI.

**Fuentes:**
- [Resumen de funciones de Claude Code](https://code.claude.com/docs/en/features-overview)
- [Índice de la documentación de Claude Code](https://code.claude.com/docs/llms.txt)

---

## 3. Listas priorizadas

### 3.1 Hacer ya (0 €, en este orden)

1. **Repositorio privado en GitHub** + `.gitignore` de secretos + gitleaks. Rotar las claves que hayan estado alguna vez en un commit. *(B)*
2. **Copia externa cifrada:** restic + `pg_dump -Fc` diario → R2 o B2 (10 GB gratis), con la contraseña de restic y la clave de age guardadas fuera del servidor (Vaultwarden y papel). *(M)*
3. **Prueba de restauración automática semanal** en un Postgres desechable, con aviso a Healthchecks, y un primer simulacro manual documentado. *(M)*
4. **Healthchecks.io gratis:** comprobaciones de copia, de restauración, de borrado RGPD, de disco > 85 % y del latido del servidor cada 5 min, con avisos por Telegram o email. *(B)*
5. **Endurecer SSH:** solo claves, sin root, fail2ban, ufw, unattended-upgrades; revisar que Postgres y los paneles no estén publicados en `0.0.0.0` por Docker. *(B)*
6. **Secretos con SOPS + age** y GitHub Actions Secrets. *(M)*
7. **CI con GitHub Actions** (lint, tipos, Prisma, build) con acciones fijadas por SHA + **Dependabot**. *(M)*
8. **Beszel** o un script de disco: con el 74 % ocupado y volcados locales, el disco es el riesgo más cercano. Añadir la rotación de logs de Docker. *(B)*
9. **Decisión de facturación:** app gratuita de la AEAT para las facturas de Recepzia y **no emitir facturas desde Recepzia**. *(B)*
10. **RGPD mínimo:** contrato de encargado basado en las cláusulas de la AEPD, lista de subencargados y aviso de «asistente de IA». *(M)*
11. **`docs/` + `CLAUDE.md` + hooks de seguridad** en Claude Code. *(M)*

### 3.2 Probar (cuando lo anterior esté en marcha)

- **Despliegue automático** por SSH desde Actions con un usuario `deploy` restringido.
- **Uptime Kuma o Gatus en el PC propio** (vigilancia desde fuera) y **segundo destino de restic** con `rest-server --append-only` en ese PC.
- **VPN para SSH:** Headscale, NetBird o WireGuard, ya que el Tailscale gratuito no admite uso comercial.
- **GlitchTip** si hay RAM libre (≥ 1-2 GB).
- **Vaultwarden** (o Bitwarden en la nube) para las contraseñas humanas.
- **Stripe** para cobrar suscripciones, después de confirmar la comisión de Billing.
- **Umami** y el **Perfil de Empresa de Google**; páginas por sector.
- **Skill `alta-negocio`** y plantillas por sector; investigar el registro como *Tech Provider* de Meta.
- **OBS + Kdenlive o Resolve** para las demos.
- **Trivy fijado por SHA** para escanear la imagen.

### 3.3 Vigilar (no adoptar todavía)

- **Aplazamiento de VERI\*FACTU a oct. 2028:** esperar al BOE.
- **Precios de Meta:** cobro de los mensajes de servicio desde el 1/10/2026 y política sobre bots de IA. Es lo que más afecta al margen por cliente.
- **Precios de Hetzner** tras las subidas de abril y junio de 2026, si se quiere un Storage Box o mover el servidor.
- **Cargo de GitHub por runners propios:** aplazado, puede volver.
- **CrowdSec** en modo solo detección.
- **Chatwoot, Twenty, Postiz y Plausible:** útiles, pero cada uno pide entre 2 y 4 GB; esperar a tener otra máquina o más RAM.
- **Infisical:** solo si entra más gente al equipo.
- **Docmost y Penpot.**
- **Coolify, Dokploy y Kamal.**
- **Borg 2.0:** sigue en beta.

---

## 4. Pendientes POR CONFIRMAR más importantes

1. RAM total y libre del servidor; puertos publicados por Docker en el compose real.
2. Precio actual de Hetzner BX11 tras abril de 2026.
3. Minutos de Actions incluidos en el plan Free de GitHub para repositorios privados en 2026 y límites de GHCR.
4. Tarifa oficial de Meta para España y si los mensajes de servicio se cobran a Recepzia.
5. Publicación en el BOE del aplazamiento de VERI\*FACTU.
6. Comisión de Stripe Billing; precio del plugin VERI\*FACTU de FacturaScripts.
7. DPA de Anthropic y regiones de datos; región UE en el plan gratis de R2.
8. Precio del Tailscale comercial; requisitos de Penpot y Docmost; límites gratis de Sentry SaaS y de los monitores externos.
