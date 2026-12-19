// Datos INVENTADOS de los negocios de la demo por sector. Ningún dato de un
// cliente real: nombres de negocio con «(demo)», calle ficticia, sin teléfono,
// profesionales con nombre de pila inventado y precios de ejemplo.
import { VERTICALS, assistantNameFor } from "./vertical";
import { DEMO_SECTORS, type DemoSector } from "./demo";

export interface DemoBusiness {
  sector: DemoSector;
  name: string;
  tagline: string;
  botName: string;
  services: { name: string; durationMin: number; priceEur: number }[];
  staff: string[];
}

const NAMES: Record<DemoSector, { name: string; tagline: string; staff: string[]; extra?: { name: string; durationMin: number; priceEur: number }[] }> = {
  barberia: { name: "Barbería La Navaja (demo)", tagline: "Cortes y barba", staff: ["Leo", "Marcos"], extra: [{ name: "Corte infantil", durationMin: 25, priceEur: 12 }] },
  peluqueria: { name: "Peluquería Melena (demo)", tagline: "Corte, color y peinado", staff: ["Sara", "Óscar"], extra: [{ name: "Mechas", durationMin: 120, priceEur: 65 }] },
  estetica: { name: "Estética Aura (demo)", tagline: "Belleza y bienestar", staff: ["Elena", "Noelia"], extra: [{ name: "Masaje relajante", durationMin: 50, priceEur: 40 }] },
  unas: { name: "Uñas Bonitas (demo)", tagline: "Manicura y pedicura", staff: ["Alba", "Cris"], extra: [{ name: "Pedicura", durationMin: 50, priceEur: 28 }] },
  cejas: { name: "Mirada Perfecta (demo)", tagline: "Cejas y pestañas", staff: ["Irene", "Paula"] },
  dental: { name: "Clínica Dental Sonrisa (demo)", tagline: "Tu dentista de confianza", staff: ["Dra. Ruiz", "Dr. Gil"], extra: [{ name: "Blanqueamiento", durationMin: 60, priceEur: 180 }] },
  fisio: { name: "Fisio Movimiento (demo)", tagline: "Fisioterapia y readaptación", staff: ["Javier", "Laura"] },
  podologia: { name: "Podología Paso a Paso (demo)", tagline: "Cuidado de tus pies", staff: ["Marta", "Raúl"] },
  clinica: { name: "Centro Salud Activa (demo)", tagline: "Consultas y seguimiento", staff: ["Dra. Vidal", "Dr. Soto"], extra: [{ name: "Seguimiento", durationMin: 20, priceEur: 25 }] },
  veterinaria: { name: "Clínica Veterinaria Huellas (demo)", tagline: "Cuidamos de tu mascota", staff: ["Dra. Pons", "Dr. Ferrer"], extra: [{ name: "Desparasitación", durationMin: 15, priceEur: 20 }] },
  peluqueria_canina: { name: "Guau Spa (demo)", tagline: "Peluquería canina", staff: ["Nerea", "Iván"], extra: [{ name: "Corte de uñas", durationMin: 15, priceEur: 8 }] },
  tatuaje: { name: "Tinta Libre Studio (demo)", tagline: "Tatuaje y diseño", staff: ["Dani", "Vega"], extra: [{ name: "Consulta de diseño", durationMin: 30, priceEur: 0 }] },
  taller: { name: "Taller El Pistón (demo)", tagline: "Mecánica general", staff: ["Paco", "Rubén"], extra: [{ name: "Cambio de neumáticos", durationMin: 45, priceEur: 25 }] },
  otro: { name: "Estudio Agenda (demo)", tagline: "Negocio con cita previa", staff: ["Ana", "Luis"], extra: [{ name: "Primera cita", durationMin: 45, priceEur: 30 }] },
};

/** Ficha del negocio ficticio de un sector. */
export function demoBusinessFor(sector: DemoSector): DemoBusiness {
  const d = NAMES[sector];
  return {
    sector,
    name: d.name,
    tagline: d.tagline,
    botName: assistantNameFor(sector),
    services: [...VERTICALS[sector].wizardServices, ...(d.extra ?? [])],
    staff: d.staff,
  };
}

export const DEMO_BUSINESSES: DemoBusiness[] = DEMO_SECTORS.map(demoBusinessFor);

/** Horario de los profesionales de la demo: lunes a sábado, 9:00-20:00. */
export const DEMO_WEEK = [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMin: 9 * 60, endMin: 20 * 60 }));

/** Instrucciones para la IA de los negocios ficticios (campo botPersona). */
export const DEMO_PERSONA =
  "Este negocio es INVENTADO: es la demo de Recepzia por WhatsApp. Atiende como si fuera real (servicios, precios, huecos y citas de la agenda), " +
  "pero si te preguntan la dirección, el teléfono o si el negocio existe, explica que es un negocio de ejemplo para la demo. " +
  "Si te preguntan por Recepzia (qué es, precios, cómo contratarla), di en una frase que es la recepcionista por WhatsApp que están probando " +
  "y que tienen la información en recepzia.com; no inventes precios de Recepzia. Para probar otro sector, que escriban «cambiar de sector».";

/** Dirección inventada (la IA la dice si se la preguntan). */
export const DEMO_ADDRESS = "Calle de Ejemplo, 1";
export const DEMO_CITY = "Ciudad Demo";
