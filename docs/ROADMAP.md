# Recepzia · hoja de ruta hasta «sistema ordenado que funciona»

Última revisión: 23-nov-2026. Se marca `[x]` al desplegar y comprobar cada punto.
Regla de trabajo: tras cada cambio, revisarlo en móvil y PC y preguntarse qué
se puede mejorar (visual, uso, código, seguridad) antes de pasar al siguiente.

## A · Robustez (no depende de nadie)
- [x] A1 Avisos completos a Telegram: cron parado, WhatsApp sin entregar, errores
      de IA/presupuesto agotado, además de copias y disco (ya existentes).
- [x] A2 Despliegue en un solo comando: tests → imagen → versión de vuelta atrás →
      cambios de BD → arranque → salud; si la salud falla, vuelve solo a la anterior.
- [x] A3 Cambios de base de datos versionados en el repo (hoy SQL a mano).
- [ ] A4 Copias fuera del servidor, cifradas, con prueba de restauración. *(requiere R3)*
- [ ] A5 Código en repositorio privado remoto. *(requiere R4)*
- [ ] A6 Limpieza de datos: The Fade Room y tfy de baja (hecho); falta Klasse (tiene número conectado) y precio Wolf. *(requiere R8, lo lanza Alberto)*

## B · Calidad de producto
- [x] B1 «Primeros pasos» en el panel del dueño (servicios, horario, equipo,
      WhatsApp, enlace de Google, plantillas).
- [x] B2 Prueba completa del webhook de WhatsApp simulando a Meta (firma incluida).
- [x] B3 Repaso visual de las pantallas que faltan: ficha de cliente, lista de citas,
      servicios, equipo, lista de espera, asistente, login, admin.
- [x] B4 Pase de accesibilidad: foco visible, 44 px táctiles, orden en móvil (seguir revisando contraste).
- [ ] B5 Rendimiento (fuentes dentro del proyecto: hecho): consultas lentas, estados de carga, tamaño de página.
- [x] B6 Doble verificación para la cuenta de admin.

## C · Operación
- [x] C1 Guía interna de alta de una barbería (30 min).
- [x] C2 Manual corto para dueño y barbero.
- [x] C3 Admin: gasto de IA por barbería, mensajes no entregados, conversaciones con incidencias.
- [x] C4 Textos de las 6 plantillas listos para Meta.

## D · Con Meta (cuando Alberto recupere el acceso)
- [ ] D1 Crear y aprobar las 6 plantillas.
- [ ] D2 Conectar el número de pruebas a la demo.
- [ ] D3 Prueba real de principio a fin con el móvil de Alberto.
- [ ] D4 Piloto en Wolf con número real (2 semanas, revisión cada pocos días).

## E · Venta (en paralelo al final)
- [x] E1 Guion de visita y respuestas a objeciones.
- [x] E2 Hoja de una página para dejar en la barbería.
- [x] E3 Lista priorizada de las 50 primeras barberías.
- [ ] E4 Página con vídeo, oferta de fundadores y garantía.

## Requisitos de Alberto
- R1 Permiso para desplegar cuando pasen los tests.
- R2 Ejecutar los `.cmd` de escritura en BD de producción y de `sudo`.
- R3 Destino de copias (recomendado: almacenamiento en la nube) y su clave en el servidor.
- R4 Repositorio privado y clave de despliegue añadida.
- R5 Acceso al panel DNS de recepzia.com (sesión abierta en Chrome).
- R6 Claves nuevas: OpenAI (y rotar contraseña SSH).
- R7 Datos de empresa para contratos y manual.
- R8 Decisiones: bajas, precio de Wolf, precio fundadores, acceso `lucia.demo`.
- R9 Meta Business (verificación del negocio y número).
