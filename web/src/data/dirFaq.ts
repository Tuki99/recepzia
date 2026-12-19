// Preguntas de la portada (las mismas de la versión anterior; alimentan el JSON-LD FAQPage).
import { CONDICIONES, PLANES } from './sitio';

const desde = Math.min(...PLANES.map((p) => p.precio));

export const FAQ_PORTADA = [
  { q: '¿Qué es Recepzia?', a: 'Una recepcionista virtual con inteligencia artificial que atiende el WhatsApp de tu negocio: responde dudas, da cita en tu agenda, cambia y cancela citas y ofrece los huecos libres a tu lista de espera.' },
  { q: '¿El cliente sabe que habla con una IA?', a: 'Sí. Lo dice en su primer mensaje y, si el cliente escribe PERSONA, la conversación pasa a alguien de tu equipo.' },
  { q: '¿Necesito otro número de teléfono?', a: 'Usamos WhatsApp Business oficial. Te ayudamos a conectarlo en el alta; si ya usas la app de WhatsApp Business en ese número, lo vemos contigo antes.' },
  { q: '¿Cuánto cuesta?', a: `Desde ${desde} € al mes sin IVA, sin permanencia. Los sectores de belleza y servicios no pagan alta; los de salud pagan ${PLANES.find((p) => p.id === 'salud')!.alta} € de alta porque incluye la parte legal de datos de salud.` },
  { q: '¿Dónde están mis datos?', a: 'Se guardan en servidores en España, en la infraestructura de Solunet, la empresa que hay detrás de Recepzia. WhatsApp (Meta) y el modelo de IA que redacta las respuestas actúan como subencargados con garantías del RGPD. Todo el detalle, en Seguridad y RGPD.' },
  { q: '¿Y si no me convence?', a: `Los primeros ${CONDICIONES.pruebaDias} días son gratis y sin tarjeta: si no te convence, no pagas nada. Y no hay permanencia.` },
];

export const DESDE = desde;
export const TITULO_PORTADA = 'Recepzia · Recepcionista virtual con IA para negocios con cita';
export const DESC_PORTADA = `Recepcionista virtual con IA que contesta tu WhatsApp, agenda citas y ofrece los huecos cancelados a tu lista de espera. Desde ${desde} €/mes, sin permanencia.`;
export const MSG_PRUEBA = `Hola, quiero probar Recepzia ${CONDICIONES.pruebaDias} días gratis en mi negocio.`;
