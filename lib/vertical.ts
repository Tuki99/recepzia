// Diccionario de verticales (fase R4): todo el vocabulario del producto que
// depende del tipo de negocio sale de aquí. Añadir un sector nuevo = añadir
// una entrada (el resto del código consulta este módulo, no hardcodea).
export interface VerticalDef {
  key: string;
  label: string;            // "Barbería"
  staffSingular: string;    // "Barbero"
  staffPlural: string;      // "Barberos"
  staffTitleDefault: string;
  serviceCategoryDefault: string;
  emoji: string;            // el 💈 de cada sector
  icon: string;             // icono del set interno para nav/staff
  serviceExamples: string;  // "(corte, barba, tinte…)"
  wizardServices: { name: string; durationMin: number; priceEur: number }[];
}

const V = (d: VerticalDef) => d;

export const VERTICALS: Record<string, VerticalDef> = {
  barberia: V({
    key: "barberia", label: "Barbería", staffSingular: "Barbero", staffPlural: "Barberos",
    staffTitleDefault: "Barbero", serviceCategoryDefault: "Corte", emoji: "💈", icon: "scissors",
    serviceExamples: "(corte, barba, tinte…)",
    wizardServices: [
      { name: "Corte", durationMin: 30, priceEur: 15 },
      { name: "Barba", durationMin: 20, priceEur: 10 },
      { name: "Corte + Barba", durationMin: 45, priceEur: 22 },
    ],
  }),
  peluqueria: V({
    key: "peluqueria", label: "Peluquería", staffSingular: "Estilista", staffPlural: "Estilistas",
    staffTitleDefault: "Estilista", serviceCategoryDefault: "Corte", emoji: "💇", icon: "scissors",
    serviceExamples: "(corte, color, peinado…)",
    wizardServices: [
      { name: "Corte y peinado", durationMin: 45, priceEur: 25 },
      { name: "Color", durationMin: 90, priceEur: 45 },
      { name: "Tratamiento", durationMin: 30, priceEur: 20 },
    ],
  }),
  estetica: V({
    key: "estetica", label: "Centro de estética", staffSingular: "Esteticista", staffPlural: "Esteticistas",
    staffTitleDefault: "Esteticista", serviceCategoryDefault: "Tratamiento", emoji: "✨", icon: "sparkle",
    serviceExamples: "(manicura, facial, depilación…)",
    wizardServices: [
      { name: "Manicura", durationMin: 40, priceEur: 18 },
      { name: "Limpieza facial", durationMin: 60, priceEur: 35 },
      { name: "Depilación", durationMin: 30, priceEur: 15 },
    ],
  }),
  dental: V({
    key: "dental", label: "Clínica dental", staffSingular: "Doctor/a", staffPlural: "Equipo médico",
    staffTitleDefault: "Odontólogo/a", serviceCategoryDefault: "Tratamiento", emoji: "🦷", icon: "shield",
    serviceExamples: "(revisión, limpieza, empaste…)",
    wizardServices: [
      { name: "Revisión", durationMin: 30, priceEur: 30 },
      { name: "Limpieza", durationMin: 45, priceEur: 50 },
      { name: "Empaste", durationMin: 60, priceEur: 70 },
    ],
  }),
  fisio: V({
    key: "fisio", label: "Fisioterapia", staffSingular: "Fisioterapeuta", staffPlural: "Fisioterapeutas",
    staffTitleDefault: "Fisioterapeuta", serviceCategoryDefault: "Sesión", emoji: "💪", icon: "heart",
    serviceExamples: "(sesión, masaje, valoración…)",
    wizardServices: [
      { name: "Sesión de fisioterapia", durationMin: 50, priceEur: 40 },
      { name: "Masaje descarga", durationMin: 30, priceEur: 25 },
      { name: "Primera valoración", durationMin: 60, priceEur: 45 },
    ],
  }),
  tatuaje: V({
    key: "tatuaje", label: "Estudio de tatuaje", staffSingular: "Artista", staffPlural: "Artistas",
    staffTitleDefault: "Tatuador/a", serviceCategoryDefault: "Sesión", emoji: "🖋️", icon: "pencil",
    serviceExamples: "(sesión, diseño, retoque…)",
    wizardServices: [
      { name: "Sesión pequeña", durationMin: 60, priceEur: 80 },
      { name: "Sesión larga", durationMin: 180, priceEur: 220 },
      { name: "Retoque", durationMin: 30, priceEur: 30 },
    ],
  }),
  taller: V({
    key: "taller", label: "Taller mecánico", staffSingular: "Mecánico", staffPlural: "Mecánicos",
    staffTitleDefault: "Mecánico", serviceCategoryDefault: "Servicio", emoji: "🔧", icon: "cog",
    serviceExamples: "(revisión, cambio de aceite, ITV…)",
    wizardServices: [
      { name: "Revisión general", durationMin: 60, priceEur: 60 },
      { name: "Cambio de aceite", durationMin: 45, priceEur: 45 },
      { name: "Pre-ITV", durationMin: 30, priceEur: 30 },
    ],
  }),
  clinica: V({
    key: "clinica", label: "Consulta / clínica", staffSingular: "Profesional", staffPlural: "Profesionales",
    staffTitleDefault: "Profesional", serviceCategoryDefault: "Consulta", emoji: "🩺", icon: "shield",
    serviceExamples: "(consulta, revisión, seguimiento…)",
    wizardServices: [
      { name: "Primera consulta", durationMin: 45, priceEur: 50 },
      { name: "Revisión", durationMin: 30, priceEur: 35 },
    ],
  }),
  otro: V({
    key: "otro", label: "Negocio con citas", staffSingular: "Profesional", staffPlural: "Equipo",
    staffTitleDefault: "Profesional", serviceCategoryDefault: "Servicio", emoji: "📅", icon: "calendar",
    serviceExamples: "(tus servicios con duración y precio)",
    wizardServices: [{ name: "Servicio", durationMin: 30, priceEur: 20 }],
  }),
};

/** Definición del vertical de un tenant, con barbería como fallback seguro. */
export function verticalOf(tenant: { vertical?: string | null }): VerticalDef {
  return VERTICALS[tenant.vertical || "barberia"] ?? VERTICALS.barberia;
}
