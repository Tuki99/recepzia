// Datos de las direcciones de diseño de la portada y de /sectores (dic-2026).
// Precios: NUNCA aquí; siempre desde sitio.ts.
// Los servicios por sector salen de los textos de sectores.ts (dolores, entradilla y chat).
import type { Sector } from './sectores';

export const SERVICIOS: Record<string, string[]> = {
  barberia: ['Corte y barba', 'Degradado', 'Con el barbero que pidas'],
  peluqueria: ['Color y corte', 'Mechas', 'Con tu estilista'],
  estetica: ['Limpieza facial', 'Tratamientos de cabina', 'Tratamientos largos'],
  unas: ['Semipermanente', 'Gel', 'Relleno'],
  'cejas-y-pestanas': ['Lifting de pestañas', 'Extensiones', 'Diseño de cejas'],
  tatuaje: ['Tatuaje pequeño', 'Sesión con tu artista', 'Retoque'],
  taller: ['Revisión', 'Cambio de aceite', 'Pre-ITV'],
  veterinaria: ['Consulta', 'Vacunas', 'Revisiones'],
  'peluqueria-canina': ['Baño', 'Corte', 'Deslanado'],
  fisioterapia: ['Sesión con tu fisio', 'Valoración', 'Sesiones de seguimiento'],
  podologia: ['Quiropodia', 'Estudio de la pisada', 'Revisiones'],
  'clinica-dental': ['Revisión', 'Limpieza', 'Con tu doctor'],
  clinica: ['Primera consulta', 'Revisión', 'Seguimiento'],
};
export const servicios = (s: Sector) => SERVICIOS[s.slug] ?? [];

// Clave de cada sector en la app (lib/vertical.ts), la que va entre corchetes en el mensaje de la demo.
// La URL de la web no siempre coincide (cejas-y-pestanas, peluqueria-canina, fisioterapia, clinica-dental).
// Contrato con la sesión demo-por-sector: no se cambia sin avisar.
export const SLUG_APP: Record<string, string> = {
  barberia: 'barberia', peluqueria: 'peluqueria', estetica: 'estetica', unas: 'unas',
  'cejas-y-pestanas': 'cejas', tatuaje: 'tatuaje', taller: 'taller', veterinaria: 'veterinaria',
  'peluqueria-canina': 'peluqueria_canina', fisioterapia: 'fisio', podologia: 'podologia',
  'clinica-dental': 'dental', clinica: 'clinica',
};
export const slugApp = (s: Sector) => SLUG_APP[s.slug];

// Comparativa de comisiones. Fuente: docs/PRECIOS-COMPETENCIA.md (webs oficiales).
export const COMPARATIVA = {
  rivales: [
    { quien: 'Booksy Boost', cifra: '30 %', detalle: 'de la primera visita de cada cliente nuevo', extra: 'máx. 50 € + IVA' },
    { quien: 'Treatwell', cifra: '25 %', detalle: 'por cliente nuevo', extra: '12 meses de permanencia' },
  ],
  nosotros: { quien: 'Recepzia', cifra: '0 %', detalle: 'de comisión, sin permanencia' },
  fuente: 'Fuente: webs oficiales de Booksy y Treatwell, consultadas en diciembre de 2026.',
};

// Solo lo que se puede afirmar hoy.
export const HACE = [
  { t: 'Busca huecos reales y da la cita', d: 'Mira tu agenda de verdad y reserva. También con el profesional que pide el cliente.' },
  { t: 'Recuerda la cita 24 h antes', d: 'El día anterior, el cliente recibe su recordatorio por WhatsApp.' },
  { t: 'Ofrece los huecos cancelados a tu lista de espera', d: 'Si alguien cancela, ofrece el hueco a tu lista de espera.' },
  { t: 'Pide la reseña, si tú quieres', d: 'Después de la cita puede pedir una reseña. Es opcional: lo decides tú.' },
  { t: 'Te pasa la conversación', d: 'Si el cliente escribe PERSONA, o si no sabe algo, la conversación pasa a alguien de tu equipo.' },
  { t: 'Abierta 24/7 por WhatsApp', d: 'De día y de noche. Si se agota el tope de IA de tu plan, sigue contestando con respuestas fijas.' },
];

export const PASOS = [
  { t: 'Nos cuentas tu negocio', d: 'Servicios, duración, precios, horarios y quién hace qué.' },
  { t: 'Conectamos tu WhatsApp', d: 'WhatsApp Business oficial, con el número de tu negocio. Te acompañamos en el alta.' },
  { t: 'Ella atiende. Tú lo ves', d: 'Responde, busca hueco, da la cita y dice que es una IA. Tú lo sigues todo en tu panel.' },
];

// Conversación de ejemplo del héroe (barbería de ejemplo, sin clientes reales).
// La cita es el jueves para que el recordatorio de 24 h antes (miércoles) tenga sentido.
export const CHAT_HEROE = [
  { de: 'cliente' as const, txt: 'Hola, ¿tenéis hueco el jueves por la tarde con Marco? Corte y barba', h: '23:14' },
  { de: 'recepcion' as const, txt: '¡Hola! Soy la recepcionista con IA de la barbería. Con Marco tengo el jueves a las 17:30 o a las 19:00. ¿Cuál te va mejor?', h: '23:14' },
  { de: 'cliente' as const, txt: 'A las 19:00, porfa', h: '23:15' },
  { de: 'recepcion' as const, txt: 'Hecho: jueves a las 19:00, corte y barba con Marco. El miércoles te mando un recordatorio.', h: '23:15' },
];
export const CITA_HEROE = {
  cuando: 'Jueves · 19:00',
  servicio: 'Corte y barba',
  con: 'Con Marco',
  recordatorio: 'Recordatorio: miércoles, 19:00',
  reservada: '23:15',
};

// Divide un texto en palabras para la tipografía cinética.
export const palabras = (t: string) => t.split(/[ \t\r\n]+/).filter(Boolean); // el espacio duro (\u00A0) no corta
