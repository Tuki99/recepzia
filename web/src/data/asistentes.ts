// Web final (dic-2026): la asistente de cada sector y los enlaces de WhatsApp con contador.
// Nombres definitivos de la app (brief de la web final, 19-dic-2026). No se cambian aquí sin avisar.
//
// Contador sin cookies: todos los botones de WhatsApp apuntan a /wa/<clave>.
// - En la vista previa, /wa/<clave> es una página estática que redirige (src/pages/wa/[clave].astro).
// - En producción, Caddy hará la redirección y la contará en su registro (edge/Caddyfile, regla comentada).
import { SECTORES, type Sector } from './sectores';
import { CONDICIONES, DEMO, PLANES, plan, waDemo, waVentas } from './sitio';
import { slugApp } from './dir';

export interface Asistente {
  nombre: string;   // nombre de la asistente en ese sector
  etiqueta: string; // «mi <etiqueta>» en el mensaje de la demo
  lugar: string;    // «la recepcionista con IA de <lugar>» (con artículo)
  color: string;    // color propio del sector (solo decorativo: medallón de la story)
  el?: boolean;     // asistente en masculino (Toni, taller): «el recepcionista», «abierto»…
}

// Mensaje de la demo por sector: contrato con la sesión demo-por-sector.
// Formato: «Hola, quiero probar la demo para mi <etiqueta> [<slugApp>]».
// slugApp es la clave de la app (lib/vertical.ts), en SLUG_APP de dir.ts: «… para mi clínica dental [dental]».
// Las rutas /wa/<...> usan el slug de la URL de la web.
export const ASISTENTES: Record<string, Asistente> = {
  barberia: { nombre: 'Ruby', etiqueta: 'barbería', lugar: 'la barbería', color: '#8C2F39' },
  peluqueria: { nombre: 'Gala', etiqueta: 'peluquería', lugar: 'la peluquería', color: '#B8742A' },
  estetica: { nombre: 'Vera', etiqueta: 'centro de estética', lugar: 'el centro', color: '#C2654D' },
  unas: { nombre: 'Mila', etiqueta: 'salón de uñas', lugar: 'el salón', color: '#7A5A9E' },
  'cejas-y-pestanas': { nombre: 'Lara', etiqueta: 'estudio de cejas y pestañas', lugar: 'el estudio', color: '#A86F7D' },
  tatuaje: { nombre: 'Kira', etiqueta: 'estudio de tatuaje', lugar: 'el estudio', color: '#2A2A33' },
  taller: { nombre: 'Toni', etiqueta: 'taller', lugar: 'el taller', color: '#9A5424', el: true },
  veterinaria: { nombre: 'Luna', etiqueta: 'clínica veterinaria', lugar: 'la clínica', color: '#5E8A6B' },
  'peluqueria-canina': { nombre: 'Bimba', etiqueta: 'peluquería canina', lugar: 'la peluquería', color: '#2F8A86' },
  fisioterapia: { nombre: 'Nora', etiqueta: 'clínica de fisioterapia', lugar: 'el centro', color: '#2F7A5D' },
  podologia: { nombre: 'Pilar', etiqueta: 'consulta de podología', lugar: 'la consulta', color: '#A9572F' },
  'clinica-dental': { nombre: 'Dana', etiqueta: 'clínica dental', lugar: 'la clínica', color: '#4F7FA6' },
  clinica: { nombre: 'Iris', etiqueta: 'consulta', lugar: 'la consulta', color: '#3F6E99' },
};
export const asistente = (s: Sector) => ASISTENTES[s.slug];
/** Concordancia: «la recepcionista» / «el recepcionista» (Toni), y la terminación -a / -o. */
export const art = (a: Asistente) => (a.el ? 'el' : 'la');
export const ao = (a: Asistente) => (a.el ? 'o' : 'a');

export const mensajeSector = (s: Sector) =>
  `Hola, quiero probar la demo para mi ${ASISTENTES[s.slug].etiqueta} [${slugApp(s)}]`;

// Primera respuesta de cada story: la asistente se presenta con su nombre y dice que es una IA
// (promesa de marca). Conserva la mayúscula del texto original y el saludo si lo hay.
export const conNombre = (s: Sector, txt: string) => {
  const a = ASISTENTES[s.slug];
  if (/soy la recepcionista con IA/i.test(txt)) {
    return txt.replace(/(s)oy la recepcionista con IA/i, (_, ese: string) => `${ese}oy ${a.nombre}, ${art(a)} recepcionista con IA`);
  }
  const de = a.lugar.replace(/^el /, 'del ').replace(/^la /, 'de la ');
  const yo = `Soy ${a.nombre}, ${art(a)} recepcionista con IA ${de}.`;
  const m = txt.match(/^(¡[^!]+!|Hola,)\s*/);
  return m ? `${m[1]} ${yo} ${txt.slice(m[0].length)}` : `${yo} ${txt}`;
};
const pf = plan(CONDICIONES.fundadores.plan);
export const MSG_PRUEBA = `Hola, quiero probar Recepzia ${CONDICIONES.pruebaDias} días gratis en mi negocio.`;
export const MSG_FUNDADOR = `Hola, quiero una plaza de fundador de Recepzia (plan ${pf.nombre} a ${CONDICIONES.fundadores.precio} €).`;

// Claves generales: abren la demo con el mensaje genérico de sitio.ts (el bot preguntará el sector).
const GENERALES = ['inicio', 'sectores', 'precios', 'como-funciona', 'web'] as const;

export interface DestinoWa { clave: string; url: string; texto: string; quien: 'demo' | 'ventas' }
export const DESTINOS_WA: DestinoWa[] = [
  ...GENERALES.map((clave) => ({ clave, url: waDemo(), texto: DEMO.mensaje, quien: 'demo' as const })),
  ...SECTORES.map((s) => ({ clave: s.slug, url: waDemo(mensajeSector(s)), texto: mensajeSector(s), quien: 'demo' as const })),
  { clave: 'prueba', url: waVentas(MSG_PRUEBA), texto: MSG_PRUEBA, quien: 'ventas' },
  { clave: 'fundador', url: waVentas(MSG_FUNDADOR), texto: MSG_FUNDADOR, quien: 'ventas' },
  { clave: 'ventas', url: waVentas(), texto: 'Hola, me interesa Recepzia para mi negocio.', quien: 'ventas' },
  // Botones de cada plan en /precios (los mismos mensajes que tenían los enlaces directos).
  ...PLANES.map((p) => {
    const texto = `Hola, me interesa el plan ${p.nombre} de Recepzia.`;
    return { clave: `plan-${p.id}`, url: waVentas(texto), texto, quien: 'ventas' as const };
  }),
];

/** Ruta del contador: /wa/<clave>. */
export const wa = (clave: string) => `/wa/${clave}`;

/** Clave de WhatsApp de una página: la del sector si es una página de sector; si no, la de la página. */
export const claveWa = (path: string) => {
  const p = path.replace(/^\//, '');
  if (!p) return 'inicio';
  if (SECTORES.some((s) => s.slug === p)) return p;
  return (GENERALES as readonly string[]).includes(p) ? p : 'web';
};
