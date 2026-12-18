// «Primeros pasos»: lo que le falta a una barbería para que Ruby trabaje bien.
// Se calcula con datos reales (no con casillas que el dueño marque a mano), así
// que desaparece sola cuando todo está listo.
import "server-only";
import type { TenantDb } from "./tenant-db";
import { parseTemplates } from "./tenant";
import { botNameOf } from "./receptionist";

export interface OnboardingStep {
  key: string;
  title: string;
  detail: string;
  done: boolean;
  /** Paso que hace Recepzia (no el dueño): se muestra, pero sin botón. */
  byRecepzia?: boolean;
  href?: string;
  cta?: string;
}

export async function onboardingSteps(
  db: TenantDb,
  tenant: { phone: string; address: string; waConnected: boolean; reviewEnabled: boolean; reviewUrl: string; templates: string; botSchedule: string; botName?: string; vertical?: string },
  staffLabel = "barberos"
): Promise<OnboardingStep[]> {
  const [services, barbers, withSchedule, withServices] = await Promise.all([
    db.service.count({ where: { active: true } }),
    db.barber.count({ where: { active: true } }),
    db.barber.count({ where: { active: true, schedules: { some: {} } } }),
    db.barber.count({ where: { active: true, services: { some: {} } } }),
  ]);
  const tpl = parseTemplates(tenant.templates || "{}");
  const bot = botNameOf(tenant);
  return [
    {
      key: "business",
      title: "Datos del negocio",
      detail: `Teléfono y dirección: ${bot} los da a quien pregunta dónde estáis.`,
      done: !!tenant.phone.trim() && !!tenant.address.trim(),
      href: "/dashboard/settings?tab=negocio",
      cta: "Completar",
    },
    {
      key: "services",
      title: "Servicios y precios",
      detail: services ? `${services} servicios activos.` : `Sin servicios, ${bot} no puede dar citas.`,
      done: services > 0,
      href: "/dashboard/services",
      cta: "Añadir servicios",
    },
    {
      key: "team",
      title: `Equipo y horarios`,
      detail:
        barbers === 0
          ? `Da de alta a tus ${staffLabel}.`
          : withSchedule < barbers
            ? `${barbers - withSchedule} sin horario: ${bot} no les dará citas.`
            : withServices < barbers
              ? `${barbers - withServices} sin servicios asignados.`
              : `${barbers} con horario y servicios.`,
      done: barbers > 0 && withSchedule === barbers && withServices === barbers,
      href: "/dashboard/staff",
      cta: "Revisar equipo",
    },
    {
      key: "whatsapp",
      title: "WhatsApp conectado",
      detail: tenant.waConnected ? `${bot} atiende tu número.` : "Lo conectamos nosotros contigo; te avisamos cuando esté.",
      done: tenant.waConnected,
      byRecepzia: true,
    },
    {
      key: "templates",
      title: "Recordatorios automáticos",
      detail: tpl.reminder ? "Activos: tus clientes reciben el aviso aunque no hayan escrito." : "Los activamos nosotros al conectar tu WhatsApp.",
      done: !!tpl.reminder,
      byRecepzia: true,
    },
    {
      key: "reviews",
      title: "Reseñas en Google",
      detail: tenant.reviewEnabled && tenant.reviewUrl ? `${bot} pide reseña tras cada visita.` : `Opcional: pega el enlace de tu ficha de Google y ${bot} pedirá reseñas.`,
      done: tenant.reviewEnabled && !!tenant.reviewUrl,
      href: "/dashboard/settings?tab=preferencias",
      cta: "Activar",
    },
  ];
}
