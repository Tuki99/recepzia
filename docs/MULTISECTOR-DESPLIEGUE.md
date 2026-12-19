# Multisector: un subdominio por sector (rama `multisector-subdominios`)

Una sola app. Cada sector tiene su asistente y su subdominio, y todos apuntan al mismo contenedor.

Los 14 nombres son definitivos: Alberto los aprobó todos, también Lara, Pilar, Luna y Bimba (19/12/2026).

| Sector | Asistente | Subdominio |
|---|---|---|
| Barbería | Ruby | ruby.recepzia.com |
| Peluquería | Gala | gala.recepzia.com |
| Estética | Vera | vera.recepzia.com |
| Uñas | Mila | mila.recepzia.com |
| Cejas y pestañas | Lara | lara.recepzia.com |
| Dental | Dana | dana.recepzia.com |
| Fisioterapia | Nora | nora.recepzia.com |
| Podología | Pilar | pilar.recepzia.com |
| Tatuaje | Kira | kira.recepzia.com |
| Taller | Toni | toni.recepzia.com |
| Veterinaria | Luna | luna.recepzia.com |
| Peluquería canina | Bimba | bimba.recepzia.com |
| Clínica | Iris | iris.recepzia.com |
| Otro | Noa | noa.recepzia.com |

La fuente única es `ASSISTANT_NAMES` en `lib/vertical.ts`. El subdominio es el nombre en minúsculas.

## Qué hace el código

- **Login:** `app/login/page.tsx` lee el `Host` y lo compara con la lista cerrada (`lib/host-brand.ts`). Si coincide, muestra «Dana» y «Recepcionista de clínica dental», y el título de la pestaña es «Dana · Recepzia». Con un host desconocido muestra «Recepzia».
- **Panel:** la marca sale del negocio del usuario (`botName`), no del host. El menú, el estado «Dana atendiendo» y la insignia de Actividad usan ese nombre.
- **Alta de negocio:** `botName` toma el nombre del sector. El dueño lo puede cambiar en Ajustes. Si lo deja vacío, vuelve el del sector.
- **Bot:** el saludo, el aviso de IA, el mensaje de cerrado y el prompt usan el nombre y el emoji del sector (🦷, 🐾…), no 💈.
- **Recuperar contraseña:** el enlace va al subdominio del sector del usuario y nunca al `Host` de la petición. Si `PUBLIC_BASE_URL` no es de recepzia.com (desarrollo), se usa esa dirección.
- **Avisos internos** (salud del sistema): «⚠️ Recepzia —…».
- **Cookies:** siguen ligadas a cada host (sin `Domain`). Iniciar sesión en gala. no da sesión en dana. Es lo previsto: cada negocio entra por su subdominio.
- **Registro de actividad:** el actor interno del bot sigue siendo `"Ruby"` en la base de datos para no romper el historial, y se muestra con el nombre del negocio.

## Orden de despliegue (cada paso con el OK de Alberto)

1. **DNS:** crear los registros A de los 13 subdominios nuevos, con la misma IP que `ruby.recepzia.com`. Hasta entonces, el enlace de recuperar contraseña de un negocio que no sea barbería apuntaría a un host que no existe.
2. **Caddy:** en el Caddyfile activo, cambiar el bloque `ruby.recepzia.com { … }` por el de `edge/sectores.caddy`. Después ejecutar `caddy validate` y `caddy reload`. Caddy pide un certificado por host, así que hay que mirar el registro por si salta el límite de Let's Encrypt (50 por dominio y semana; aquí son 13).
3. **App:** desplegar la rama.
4. **Negocios existentes:** ejecutar `npx tsx scripts/nombres-por-sector.ts`, que solo lista. Con `--aplicar` renombra a los negocios de otros sectores que siguen con «Ruby».
5. **Comprobar:** abrir el login de 2 o 3 subdominios y pedir una recuperación de contraseña de prueba.

## Pendiente (fuera de esta rama)

- **Textos del panel:** hechos. Las páginas de servidor usan `botNameOf(tenant)` y los componentes de cliente usan `useBotName()` (`components/BotName.tsx`, que se rellena en `app/dashboard/layout.tsx`). El admin, Telegram y los correos de sistema dicen «Recepzia» o «el asistente». Siguen con «Ruby» a propósito:
  - el actor interno del registro;
  - los nombres de plan (`ruby`, `ruby_pro`);
  - la política de privacidad (`app/privacidad`), que es un texto legal y debe revisarlo quien lleva el RGPD;
  - los textos comerciales de leads (`lib/leads/copy.ts`), que hoy son de barbería.
- **Vocabulario del sector en el panel:** hecho. Los componentes de cliente leen las palabras del equipo con `useSector()` (`components/BotName.tsx`): rol del usuario, sugerencias del asistente, simulador, ajustes y lista de espera. El admin dice «negocio» en vez de «barbería». Quedan en barbería a propósito los datos de demo del seed y las palabras clave del bot (`lib/bot/nlu.ts`), que solo suman. `lib/tenants.ts` aún dice «Barbería no encontrada» en dos errores del admin: se deja para no chocar con la rama `planes-cupos`.
- **Mensajes al cliente:** hechos. Los recordatorios, la lista de espera, las reseñas, las citas por IA y los avisos de cambio o retraso llevan el emoji del sector (`tenantEmoji()` en `lib/tenant.ts`).
- **Web y personajes** (rama `web-astro`): los nombres deben coincidir con esta tabla.
- **Datos de salud** (dental, fisio, podología, clínica): ver la lista de comprobación en `MULTISECTOR.md` §3 antes de vender. No es asesoramiento legal.
