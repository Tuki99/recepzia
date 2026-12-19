// Alta de los negocios ficticios de la demo por sector (uno por sector).
// Lo usan scripts/demo-sectores.ts (por defecto solo lista) y los tests.
// Nunca modifica ni borra un negocio que ya exista: solo crea los que faltan.
import { prisma } from "./db";
import { VERTICALS } from "./vertical";
import { defaultPlanForVertical } from "./plans";
import { DEMO_BUSINESSES, DEMO_WEEK, DEMO_ADDRESS, DEMO_CITY, DEMO_PERSONA } from "./demo-data";
import { demoSlugFor, type DemoSector } from "./demo";

export interface DemoSetupRow {
  sector: DemoSector;
  slug: string;
  name: string;
  botName: string;
  action: "existe" | "crear" | "creado";
}

export async function ensureDemoTenants(opts: { apply: boolean }): Promise<DemoSetupRow[]> {
  const rows: DemoSetupRow[] = [];
  for (const b of DEMO_BUSINESSES) {
    const slug = demoSlugFor(b.sector);
    const exists = await prisma.tenant.findUnique({ where: { slug }, select: { id: true } });
    if (exists) {
      rows.push({ sector: b.sector, slug, name: b.name, botName: b.botName, action: "existe" });
      continue;
    }
    if (!opts.apply) {
      rows.push({ sector: b.sector, slug, name: b.name, botName: b.botName, action: "crear" });
      continue;
    }
    await prisma.$transaction(async (tx) => {
      const t = await tx.tenant.create({
        data: {
          slug,
          name: b.name,
          vertical: b.sector,
          tagline: b.tagline,
          botName: b.botName,
          address: DEMO_ADDRESS,
          city: DEMO_CITY,
          phone: "",
          status: "active",
          plan: defaultPlanForVertical(b.sector),
          mrrCents: 0,
          setupFeeBilled: true, // no es un cliente: que no salga como alta pendiente
          // «Reserva real, sin avisos» (decisión de Alberto, 19/12/2026):
          reminderHours: "[]",
          waitlistEnabled: false,
          reviewEnabled: false,
          digestEnabled: false,
          weeklyReportEnabled: false,
          botSchedule: "", // la demo contesta 24/7
          botPersona: DEMO_PERSONA,
          openingHours: JSON.stringify(DEMO_WEEK.map((w) => ({ d: w.weekday, open: "09:00", close: "20:00" }))),
        },
      });
      const serviceIds: string[] = [];
      for (const [i, s] of b.services.entries()) {
        const svc = await tx.service.create({
          data: { tenantId: t.id, name: s.name, durationMin: s.durationMin, priceCents: Math.round(s.priceEur * 100), sortOrder: i },
        });
        serviceIds.push(svc.id);
      }
      for (const [i, name] of b.staff.entries()) {
        const staff = await tx.barber.create({
          data: { tenantId: t.id, name, title: VERTICALS[b.sector].staffTitleDefault, sortOrder: i, hue: (i * 87) % 360 },
        });
        await tx.barberService.createMany({ data: serviceIds.map((serviceId) => ({ barberId: staff.id, serviceId })) });
        await tx.schedule.createMany({ data: DEMO_WEEK.map((w) => ({ tenantId: t.id, barberId: staff.id, ...w })) });
      }
    });
    rows.push({ sector: b.sector, slug, name: b.name, botName: b.botName, action: "creado" });
  }
  return rows;
}
