# Conectar el WhatsApp de un cliente nuevo a Ruby (paso a paso)

Tiempo real: 30–45 min la primera vez. Necesitas: el móvil del dueño a mano y un
**número de teléfono para el bot que NO esté usándose en la app de WhatsApp**
(si ya lo usa, hay que darlo de baja de la app primero — se hace desde la propia app).

> Ya lo hicimos una vez con el piloto: los mismos pasos, mismo orden.

## Parte A — En Meta (developers.facebook.com)

1. Entra en https://developers.facebook.com con la cuenta de Facebook de empresa
   (la de Solunet, o la del cliente si prefiere ser titular).
2. **Mis apps → Crear app** → tipo «Empresa» → nombre p. ej. `Recepzia <NombreNegocio>`.
3. En el panel de la app: **Añadir producto → WhatsApp → Configurar**.
   Esto crea/vincula una cuenta de WhatsApp Business (WABA).
4. **WhatsApp → Configuración de la API**:
   - «Añadir número de teléfono» → el número del negocio → verificación por SMS/llamada.
   - Apunta el **Phone Number ID** (número largo bajo el teléfono). Lo necesitarás en Ruby.
5. **Token permanente** (el de prueba caduca en 24h — NO lo uses para clientes):
   - https://business.facebook.com → Configuración del negocio → **Usuarios → Usuarios del sistema**.
   - «Añadir» → nombre `ruby-bot` → rol Administrador.
   - «Añadir activos» → Apps → tu app → control total.
   - «Generar nuevo token» → selecciona la app → permisos: `whatsapp_business_messaging`
     y `whatsapp_business_management` → caducidad: **Nunca** → Generar.
   - **Copia el token (empieza por EAAG…)**: solo se muestra una vez.
6. **App Secret**: en la app → Configuración → Básica → «Clave secreta de la app» → Mostrar.

## Parte B — En el panel de Ruby

7. Entra al panel del negocio (su dueño o tú como admin) → **WhatsApp**:
   - **Número visible**: el número en formato legible (+34 …).
   - **Phone Number ID**: el del paso 4.
   - **Access Token**: el del paso 5.
   - **App Secret**: el del paso 6.
   - **Verify Token**: inventa uno único para este negocio, p. ej. `ruby-verify-<negocio>-2026`.
     Apúntalo: lo pedirá Meta en el paso siguiente.
   - Guardar. (Token y secret se guardan cifrados; luego se muestran como ••••.)

## Parte C — El webhook (Meta → Ruby)

8. En la app de Meta: **WhatsApp → Configuración → Webhook → Editar**:
   - **URL de devolución de llamada**: `https://ruby.recepzia.com/api/wa/webhook`
   - **Token de verificación**: el MISMO Verify Token del paso 7.
   - «Verificar y guardar» → debe poner verificado ✓ (Ruby lo reconoce al instante).
9. En «Campos de webhook» → **Suscribirse a `messages`** (imprescindible; el resto opcional).

## Parte D — Plantillas (para recordatorios y ofertas fuera de 24h)

10. https://business.facebook.com → WhatsApp Manager → Plantillas → «Crear plantilla»:
    crea las tres que usa Ruby (recordatorio de cita, oferta de hueco, resumen diario) —
    los textos exactos están en la ficha admin del negocio (panel → /admin → negocio → Plantillas).
    Meta tarda minutos–horas en aprobarlas.

## Parte E — Prueba final (2 min)

11. Desde TU móvil, escribe «hola» al número del negocio → Ruby debe saludar con el
    nombre del negocio en <5 segundos.
12. Pide cita de prueba, resérvala y comprueba que aparece en la agenda del panel.
13. Cancélala respondiendo al bot, y comprueba que la agenda queda libre. Listo. 🎉

## Si algo falla

- **La verificación del webhook (paso 8) da error** → el Verify Token del panel y el de
  Meta no coinciden EXACTAMENTE (espacios incluidos). Corrígelo y reintenta.
- **Ruby no contesta pero Meta dice todo OK** → revisa que en el paso 9 está suscrito
  `messages`, y que el Phone Number ID pegado en el panel es el correcto (sin espacios).
- **Contestaba y dejó de contestar** → token caducado (usaste el de prueba) o pago de
  Meta rechazado. Genera token permanente (paso 5) y pégalo en el panel.
- Prueba técnica desde el servidor: `bash /home/jgarcia/wa-e2e.sh "hola"` → `HTTP:200`.
