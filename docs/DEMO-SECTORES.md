# Demo por sector del número de la demo (632 275 202)

Rama `demo-por-sector`, que parte de `planes-cupos`. **Sin desplegar.** Se publica junto con la web nueva y la app con multisector y planes, y solo con el sí de Alberto.

## Qué hace

| El cliente escribe | El bot |
|---|---|
| `Hola, quiero probar la demo para mi clínica dental [dental]` (botón de la web) | Entra directo con Dana, sin preguntar |
| `Hola, ¿tenéis hueco mañana por la tarde?` (portada, sin sector) | Pregunta el sector con una lista numerada del 1 al 14. Cuando el cliente elige, Dana (o la que toque) recibe ese primer mensaje y lo contesta |
| Un número del 1 al 14 o una palabra («dentista», «veterinario», «taller»…) | Elige ese sector |
| `cambiar de sector` (también «otro sector» o «ver sectores») | Vuelve a enseñar el menú |
| Una etiqueta que no existe, como `[spa]` | Dice que no reconoce el sector y enseña el menú |
| Otro botón de la web estando ya en un sector | Cambia directamente a ese sector |

Al entrar en un sector, el número de la demo manda un mensaje como este: «👉 Ahora te atiende *Dana*, recepcionista de *Clínica Dental Sonrisa (demo)*, un negocio inventado para la demo. Escríbele como si fueras un paciente…».

### Contrato con la web (no cambiar sin avisar a la sesión de la web)

```
Hola, quiero probar la demo para mi <etiqueta del sector> [<slug>]
```

Los slugs son las claves de `lib/vertical.ts` y coinciden con los de la web: `barberia`, `peluqueria`, `estetica`, `unas`, `cejas`, `dental`, `fisio`, `podologia`, `clinica`, `veterinaria`, `peluqueria_canina`, `tatuaje`, `taller` y `otro`.
- El bot lee la **última** etiqueta entre corchetes y no distingue mayúsculas.
- La etiqueta no llega a la recepcionista.
- La frase «quiero probar la demo…» se le pasa como un «Hola», para que se presente.

## Cómo está montado

- **14 negocios ficticios**: `demo-barberia`, `demo-dental`…, uno por sector y con el asistente del sector. Cada uno tiene:
  - nombre con «(demo)», «Calle de Ejemplo, 1» y ningún teléfono;
  - dos profesionales con nombre inventado, de lunes a sábado de 9:00 a 20:00;
  - los servicios y precios de ejemplo del sector.
  Los datos están en `lib/demo-data.ts` y el alta en `lib/demo-setup.ts`.
  - **Sin avisos** (decisión del 19/12/2026): sin recordatorios, lista de espera, reseñas, resumen ni informe semanal. Las citas se crean en la agenda del negocio ficticio.
  - La IA tiene instrucciones (`botPersona`) de decir que el negocio es inventado si se lo preguntan, y de no inventar precios de Recepzia.
- **Hub**: el negocio que tiene conectado el número. Se elige en *Admin → Ajustes → «Negocio con el número de la demo»* (`demo.hubTenant`, o la variable `RECEPZIA_DEMO_HUB`). **Si está vacío, la demo por sector está apagada** y el número funciona como hoy.
- El webhook (`app/api/wa/webhook/route.ts`) pasa los mensajes del hub a `lib/bot/demo-router.ts`:
  - el hub guarda el sector de cada teléfono en su conversación;
  - el hub registra cada mensaje con el id de Meta, para que un reintento no se procese dos veces;
  - el mensaje va al motor de siempre, en el negocio ficticio.
- **Envío**: los negocios ficticios no tienen número propio, así que envían con el del hub (`waCredsFor` en `lib/demo-hub.ts`). Las plantillas no salen nunca desde ellos.
- **Aviso de IA**: lo da el hub una vez por teléfono, con un texto propio de demo. Los negocios ficticios no repiten el suyo, porque diría que los datos los trata un negocio que no existe.
- **Tope de IA**: todos los negocios ficticios comparten el tope diario del hub, es decir, el mismo que tiene hoy el número. El consumo se apunta en el hub.
- **Facturación**: las conversaciones de la demo no suman al cupo mensual y los negocios ficticios no salen en `/admin/consumo`.

## Pruebas (19/12/2026)

- `npx tsc --noEmit`: sin errores.
- `npx vitest run`: 66 archivos y 494 tests en verde, 19 de ellos nuevos en `test/demo-sector.test.ts`. Cubren:
  - con y sin `[slug]`, un slug desconocido y el cambio de sector;
  - una respuesta al menú que no se entiende;
  - el reintento de Meta y el aviso de IA;
  - la demo con el hub sin configurar;
  - las credenciales y el informe de consumo.
- **Vista previa** con IA falsa (app en `127.0.0.1:3230` e IA falsa en `127.0.0.1:3231`). La base de prueba está en `/tmp/demo-preview`. El hub tiene un número falso y no tiene token, así que no sale ningún WhatsApp. Se mandaron mensajes firmados como Meta al webhook real:
  1. Portada sin sector → aviso y menú → «6» → presentación de Dana → la IA de Dana recibe «Hola, ¿tenéis hueco mañana por la tarde?».
  2. `[dental]` → aviso → presentación de Dana → la IA de Dana recibe «Hola». No hay menú.
  3. `[veterinaria]` → Luna → «cambiar de sector» → menú → «taller» → Toni recibe «Tengo que pasar la ITV».
  4. `[spa]` → «No reconozco el sector» → «estética» → Vera.

## Despliegue (junto con la web y la app, con el sí de Alberto)

1. Unir `demo-por-sector` (que ya incluye `planes-cupos` y multisector) y desplegar como el resto (`deploy.sh` desde `~/recepzia`, D-07). **No hay cambios en la base de datos.**
2. Dentro del contenedor de la app, con la base de producción:
   - `npx tsx scripts/demo-sectores.ts`: solo lista lo que haría;
   - `npx tsx scripts/demo-sectores.ts --aplicar`: crea los 14 negocios ficticios.
   El script no modifica ni borra nada que ya exista. El comando exacto dentro del contenedor está **POR CONFIRMAR**.
3. **El 632 pasa a ser el número principal de Recepzia** (decisión de Alberto del 19/12/2026: es su número personal y el negocio de Wolf solo fue la prueba). Para hacerlo:
   - `npx tsx scripts/numero-recepzia.ts`: solo dice de qué negocio cogería el número;
   - `npx tsx scripts/numero-recepzia.ts --aplicar`: lo hace.
   
   El script:
   - crea el negocio «Recepzia» (slug `recepzia`);
   - le **mueve** las credenciales de WhatsApp sin mostrarlas, incluido el token de verificación del webhook, así que no hay que tocar Meta;
   - pone `demo.hubTenant = recepzia`, y desde ese momento la demo va por sectores.
   
   Busca el número por `waDisplayPhone`. Si no lo encuentra, se le indica el negocio con `--desde <slug>`. El negocio de prueba de Wolf se queda sin número, pero no se borra, y sus conversaciones antiguas siguen en él.
4. Prueba desde un móvil los tres casos: sin sector, con `[dental]` y con «cambiar de sector».
5. **Marcha atrás**: vacía el ajuste «Negocio con el número de la demo». El 632 contesta entonces como un negocio normal, «Recepzia», sin redesplegar. Los negocios ficticios se quedan, pero no reciben nada.

## POR CONFIRMAR

- Que el 632 tenga `waDisplayPhone` relleno en producción (si no, usar `--desde <slug>`).
- Los mensajes de los interesados quedan en la bandeja de «Recepzia», que sirve de lista de contactos de la demo. El número es el personal de Alberto: quien pruebe la demo lo verá.
- **Texto del aviso de IA de la demo** («Tus mensajes los trata Soluciones Internet S.L. solo para enseñarte el producto»). Hay que alinearlo con la política de privacidad y el registro de actividades (finalidad «demo», `docs/legal/REGISTRO-ACTIVIDADES.md`). En la demo dental o de clínica alguien puede contar síntomas: conviene revisarlo con el asesor.
- **¿Basta el tope diario de IA compartido** (el del hub, por defecto 200 respuestas al día) con la campaña de Instagram? Si se agota, la demo contesta con respuestas básicas.
- **Las citas de la demo se acumulan.** Hay muchos huecos (2 profesionales, de lunes a sábado), pero falta una limpieza periódica.
- Los 14 negocios ficticios salen en la flota del admin. Es un detalle estético; se pueden ocultar más adelante.
