// Reglas de ritmo de los reels de Recepzia. Todo lo que decide CUÁNTO dura cada
// cosa está aquí, para ajustarlo en un solo sitio a medida que Alberto corrige.
// Base (consultado 17-dic-2026, fuentes en contenido/README.md): el gancho se
// decide en 1-3 s; un plano quieto pierde audiencia; los reels deben entenderse
// sin sonido; una sola idea por reel; tiempo de lectura de HyperFrames
// (0,5 s + 0,3 s por palabra).

export const R = {
  lecturaBase: 0.5,        // s fijos para empezar a leer una línea
  lecturaPorPalabra: 0.3,  // s por palabra
  entrada: 0.45,           // s que dura la animación de entrada de un elemento
  escalonado: 0.35,        // s mínimos entre la entrada de dos elementos de la misma escena
  colaEscena: 0.35,        // s de margen al final de cada escena antes del corte
  margenVoz: 0.25,         // s de aire antes y después del tramo de voz de una escena
  ganchoMax: 3.0,          // el gancho no debe pasar de esto
  cierreMin: 2.6,          // el cierre (CTA) se queda al menos esto
  quietoMax: 2.5,          // nunca más de esto sin que algo cambie en pantalla
  duracionMin: 15,
  duracionMax: 45,
  subtituloPalabras: 4,    // palabras por golpe de subtítulo
};

export const palabras = (t = "") => (String(t).replace(/<[^>]+>/g, " ").match(/[\p{L}\p{N}€%]+/gu) || []).length;
export const lectura = (t) => (palabras(t) ? R.lecturaBase + R.lecturaPorPalabra * palabras(t) : 0);

/** Mínimo por tipo de escena (s). */
export const MINIMO = { gancho: 1.8, titular: 2.2, chat: 2.5, cifra: 2.2, imagen: 2.4, cta: R.cierreMin };
