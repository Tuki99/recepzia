# Negocio

Respuestas de Alberto del 17-dic-2026, más los documentos `docs/ESTRATEGIA.md`, `docs/COSTES.md`, `docs/VENTAS.md` y el análisis `PRECIOS-COMPETENCIA.md`. Lo que no está decidido se marca **POR DECIDIR**.

## Quién

- **Producto**: Recepzia, recepcionista con IA para WhatsApp con panel y agenda. **Ruby** = versión para barberías.
- **Factura**: Soluciones Internet SL (empresa familiar). Alberto lleva todo el proyecto.
- **Equipo**: Alberto, con ayuda de IA (Claude). No hay más personas: POR CONFIRMAR.
- **Gasto fijo actual**: la suscripción a Claude. El servidor y el correo (`mail.solunet.es`) son propios. Costes variables por negocio: Anthropic y Meta.

## Oferta

**Qué hace hoy** (comprobado en el código):
- Contesta WhatsApp 24 h con IA, reserva, cambia y cancela citas y responde dudas del negocio. Si la IA falla o se alcanza el tope, pasa a reglas.
- Lista de espera que **recupera huecos** cuando alguien cancela.
- Recordatorios, petición de reseña en Google, fidelidad por sellos, resumen diario e informe semanal al dueño.
- Panel: agenda, citas, clientes, servicios, equipo, horarios, bandeja de WhatsApp, métricas e ingresos, asistente IA y exportación CSV.
- Multisector: barbería, peluquería, estética, dental, fisio, tatuaje, taller, clínica y otro.

**Qué no hace todavía**: atender llamadas («Ruby Pro»), transcribir audios (necesita OpenAI), cobrar online. WhatsApp real **sin conectar**: falta la cuenta de Meta.

## Precios: POR DECIDIR

- La web muestra hoy Ruby 49 €/mes, Ruby Pro 79 €/mes y 199 € de puesta en marcha (según `PRECIOS-COMPETENCIA.md`, consultado el 17-dic).
- Los documentos internos de noviembre hablaban de 49 € para fundadores y 79 € estándar.
- Propuesta del análisis: Esencial 39 €, Ruby 69 €, Clínica/Fisio 99 €, Fundadores 49 € de por vida con alta gratis. **Se decidirá junto con el repaso de la web.**
- Coste por negocio activo estimado: 8-15 € de WhatsApp + 3-25 € de IA al mes, según el modelo y la caché. Hace falta un **cupo de conversaciones** en cada plan.

## Clientes

| Negocio | Estado |
|---|---|
| 5 negocios en la BD (el ROADMAP cita Klasse y Wolf; los nombres no se han leído de la BD) | **Todos de prueba o demo** (Alberto); ninguno paga |

Prospectos: unos 350 leads en `Admin → Leads` (datos fuera de git, en `~/recepzia-privado`).

## Competencia

Booksy (34,99 €/mes + comisiones de marketplace), Treatwell (25 % por cliente nuevo y 12 meses de permanencia), Fresha (19,95 €/mes; recepcionista IA desde 28,95 €), Bewe, Koibox; en clínicas, Doctoralia y Clinic Cloud. Detalle y fuentes en `PRECIOS-COMPETENCIA.md`.

**Competidor nuevo y directo: Meta Business Agent** (desde jun-2026). Es el agente de Meta que responde a los clientes de un negocio en WhatsApp, Instagram y Messenger: gratis hasta cierto uso en la app WhatsApp Business y ≈4-5 céntimos por mensaje por API. Disponibilidad en España POR CONFIRMAR. Muse, el agente personal de Meta, es otra cosa: un asistente para el propio usuario (ver `docs/CAPTACION.md`).

**Por dónde se diferencia** (a validar con clientes). «Contestar WhatsApp con IA» ya no basta: IA en el WhatsApp del propio negocio, sin marketplace ni comisión por cliente, y recuperación automática de huecos.

## Objetivos

| Plazo | Objetivo |
|---|---|
| 3 meses (mar-2027) | **Primeros clientes de pago** e ingresos máximos posibles |
| 6 meses (jun-2027) | **Vendiendo** de forma regular |
| 12 meses (dic-2027) | **Vivir de esto** |

Cifras concretas (número de negocios, € al mes): POR DECIDIR. Como referencia, para vivir de esto a ~69 €/mes harían falta del orden de 30-40 negocios. Es un cálculo orientativo: depende del sueldo objetivo y de los costes. POR CONFIRMAR.

## Requisitos para empezar a vender

1. Cuenta de Meta nueva, número y plantillas aprobadas, y una prueba real de principio a fin.
2. Precios decididos y web corregida (sin promesas que no existen; aviso de IA y RGPD; prueba gratis o no).
3. Contrato, condiciones y contrato de encargado del tratamiento (RGPD): POR HACER.
4. Copias fuera del servidor y claves rotadas antes del primer cliente real.
5. Material de venta (ya existe: `docs/VENTAS.md`, `docs/folleto.html`, `docs/GUION-VIDEO.md`), actualizado con los precios finales.

## Preguntas abiertas para Alberto

- ¿Qué ingresos al mes significa «vivir de esto»?
- ¿Por qué sector o ciudad empezar (¿Zaragoza?, ¿barberías?) y con cuántas visitas a la semana?
- ¿Prueba gratis (cuántos días) o puesta en marcha de pago?
- ¿Facturación con qué herramienta (normativa VeriFactu)? ¿Cobro por domiciliación o por tarjeta?
- Nombres de las versiones por sector (Ruby = barberías; ¿y las clínicas?).
