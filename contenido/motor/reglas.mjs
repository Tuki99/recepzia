// Reglas de ritmo de los reels de Recepzia (v2). Todo lo que decide cuánto dura
// cada cosa está aquí, para ajustarlo en un solo sitio a medida que Alberto corrige.
// Salen del análisis de 28 reels de referencia (contenido/ANALISIS-REELS.md,
// 18-dic-2026): voz continua, algo cambia cada segundo, subtítulos palabra a
// palabra, un decorado con cámara, el producto hacia el 35-45 % y cierre con
// palabra clave en comentarios.
export const R = {
  cambioMax: 1.0,          // s máximos sin que cambie nada en pantalla
  ganchoMax: 3.0,          // la primera frase, dicha entera antes de 3 s
  productoDesde: 0.3,      // el producto entra entre el 30 % …
  productoHasta: 0.5,      // … y el 50 % del reel
  duracionMin: 20,
  duracionMax: 60,
  pausaEntreFrases: 0.28,  // silencio entre frases de la voz guía
  colaFinal: 1.8,          // lo que se queda el cierre después de la última palabra
  camara: 0.9,             // s que tarda un movimiento de cámara
  entradaPalabra: 0.16,    // s que tarda en aparecer cada palabra del subtítulo
};

// Normaliza para comparar palabras dichas con las del guion.
export const limpiar = (s = "") =>
  String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

// Palabras del guion; *así* o *varias palabras* marca la clave (recuadro de acento).
export function palabrasDe(texto) {
  let dentro = false;
  return String(texto).split(/\s+/).filter(Boolean).map((w) => {
    const abre = w.startsWith("*"), cierra = /\*[^\p{L}\p{N}]*$/u.test(w) && (w.length > 1 || !abre);
    const clave = dentro || abre;
    if (abre) dentro = true;
    if (cierra) dentro = false;
    return { texto: w.replace(/\*/g, ""), clave };
  });
}
