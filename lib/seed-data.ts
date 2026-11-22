// Ruby — seed MULTI-TENANT. Admin de Recepzia + 2 barberías aisladas.
import bcrypt from "bcryptjs";
import { prisma } from "./db";

const PW = "ruby1234";

/** El seed de demo (contraseña pública) JAMÁS debe correr contra producción. */
function assertNotProduction() {
  if (process.env.NODE_ENV === "production" && process.env.FORCE_SEED !== "1") {
    throw new Error(
      "seedDatabase bloqueado: NODE_ENV=production. El seed crea cuentas demo con contraseña pública. " +
      "Si de verdad es un entorno de prueba, ejecuta con FORCE_SEED=1."
    );
  }
}
function rand(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}
const now = new Date();
function dayAt(offsetDays: number, h: number, m = 0): Date {
  const d = new Date(now);
  d.setDate(d.getDate() + offsetDays);
  d.setHours(h, m, 0, 0);
  return d;
}

interface TenantSeed {
  slug: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  primaryColor: string;
  accentColor: string;
  barbers: { name: string; title: string; color: string; hue: number; rating: number; commission: number }[];
  services: { name: string; category: string; durationMin: number; priceCents: number; color: string }[];
  ownerEmail: string;
  ownerName: string;
  barberUsers?: { email: string; barberIndex: number }[];
  clientSeedBase: number;
  nClients: number;
}

async function seedTenant(t: TenantSeed, hash: string) {
  const tenant = await prisma.tenant.create({
    data: {
      slug: t.slug, name: t.name, city: t.city, address: t.address, phone: t.phone,
      primaryColor: t.primaryColor, accentColor: t.accentColor,
      openingHours: JSON.stringify([
        { d: 1, open: "09:30", close: "20:00" }, { d: 2, open: "09:30", close: "20:00" },
        { d: 3, open: "09:30", close: "20:00" }, { d: 4, open: "09:30", close: "20:30" },
        { d: 5, open: "09:30", close: "20:30" }, { d: 6, open: "09:00", close: "14:30" },
      ]),
      reminderHours: JSON.stringify([24, 2]),
      waVerifyToken: `ruby-verify-${t.slug}`,
      // Datos de ejemplo: nacen "en prueba" y a precio de plan Ruby, para que
      // nunca inflen el MRR del panel de administración.
      mrrCents: 4900, status: "trial",
    },
  });
  const tid = tenant.id;

  const barbers = [];
  for (let i = 0; i < t.barbers.length; i++) {
    barbers.push(await prisma.barber.create({ data: { tenantId: tid, ...t.barbers[i], sortOrder: i } }));
  }
  const services = [];
  for (let i = 0; i < t.services.length; i++) {
    services.push(await prisma.service.create({ data: { tenantId: tid, ...t.services[i], sortOrder: i } }));
  }
  for (const b of barbers) for (const s of services) {
    if (s.category === "Color" && b.title.includes("clásico")) continue;
    await prisma.barberService.create({ data: { barberId: b.id, serviceId: s.id } });
  }
  for (const b of barbers) {
    for (let wd = 1; wd <= 5; wd++) await prisma.schedule.create({ data: { tenantId: tid, barberId: b.id, weekday: wd, startMin: 570, endMin: 1200 } });
    await prisma.schedule.create({ data: { tenantId: tid, barberId: b.id, weekday: 6, startMin: 540, endMin: 870 } });
  }

  // Usuarios
  await prisma.user.create({ data: { email: t.ownerEmail, passwordHash: hash, name: t.ownerName, role: "owner", tenantId: tid } });
  for (const bu of t.barberUsers || []) {
    await prisma.user.create({ data: { email: bu.email, passwordHash: hash, name: barbers[bu.barberIndex].name, role: "barber", tenantId: tid, barberId: barbers[bu.barberIndex].id } });
  }

  // Clientes
  const firstNames = ["Carlos", "Javier", "Miguel", "David", "Alejandro", "Sergio", "Pablo", "Adrián", "Daniel", "Hugo", "Álvaro", "Marcos", "Iván", "Rubén", "Jorge", "Diego", "Raúl", "Óscar", "Víctor", "Mario", "Andrés", "Gonzalo", "Aitor", "Nacho", "Bruno", "Leo", "Samuel", "Guille", "Toni", "Cristian"];
  const lastNames = ["García", "Martínez", "López", "Sánchez", "Romero", "Torres", "Jiménez", "Ruiz", "Hernández", "Díaz", "Moreno", "Álvarez", "Muñoz", "Gil", "Castro", "Ortega", "Ramos", "Serrano", "Blanco", "Molina"];
  const clients = [];
  const B = t.clientSeedBase;
  for (let i = 0; i < t.nClients; i++) {
    const fn = firstNames[Math.floor(rand(B + i + 1) * firstNames.length)];
    const ln = lastNames[Math.floor(rand(B + i + 2) * lastNames.length)];
    const visits = Math.floor(rand(B + i + 3) * 30) + 1;
    const spend = Math.floor(visits * (15 + rand(B + i + 4) * 12)) * 100;
    const preferred = barbers[Math.floor(rand(B + i + 8) * barbers.length)];
    const phone = `+346${Math.floor(rand(B + i + 6) * 9)}${Math.floor(rand(B + i + 7) * 9)}${String(Math.floor(100000 + rand(B + i + 9) * 899999))}`;
    clients.push(await prisma.client.create({
      data: {
        tenantId: tid, name: `${fn} ${ln}`, phone,
        visits, totalSpentCents: spend, points: Math.round(spend / 100),
        noShows: rand(B + i + 5) > 0.85 ? 1 : 0, vip: spend > 60000, blocked: i === 5,
        preferredBarberId: preferred.id, lastVisitAt: dayAt(-Math.floor(rand(B + i + 11) * 40) - 1, 12),
      },
    }));
  }

  // Citas
  const pick = <T,>(arr: T[], seed: number): T => arr[Math.floor(rand(seed) * arr.length)];
  const statusFor = (off: number, seed: number): string => off < 0 ? (rand(seed) > 0.12 ? "completed" : "no_show") : (rand(seed) > 0.3 ? "confirmed" : "pending");
  const todaySlots = [[9, 30], [10, 0], [10, 30], [11, 30], [12, 0], [12, 30], [16, 0], [16, 30], [17, 0], [17, 30], [18, 30], [19, 0]];
  for (let i = 0; i < todaySlots.length; i++) {
    const [h, m] = todaySlots[i];
    const svc = pick(services, B + i + 100); const bar = barbers[i % barbers.length]; const cli = pick(clients, B + i + 130);
    const start = dayAt(0, h, m);
    await prisma.booking.create({ data: { tenantId: tid, clientId: cli.id, barberId: bar.id, serviceId: svc.id, startAt: start, endAt: new Date(start.getTime() + svc.durationMin * 60000), status: statusFor(0, B + i + 160), priceCents: svc.priceCents, source: rand(B + i + 170) > 0.4 ? "whatsapp" : "dashboard" } });
  }
  for (let i = 0; i < 45; i++) {
    const off = Math.floor(rand(B + i + 200) * 38) - 24;
    if (off === 0) continue;
    const h = 9 + Math.floor(rand(B + i + 201) * 10); const m = rand(B + i + 202) > 0.5 ? 30 : 0;
    const svc = pick(services, B + i + 203); const bar = pick(barbers, B + i + 204); const cli = pick(clients, B + i + 205);
    const start = dayAt(off, h, m);
    await prisma.booking.create({ data: { tenantId: tid, clientId: cli.id, barberId: bar.id, serviceId: svc.id, startAt: start, endAt: new Date(start.getTime() + svc.durationMin * 60000), status: statusFor(off, B + i + 206), priceCents: svc.priceCents, source: rand(B + i + 207) > 0.4 ? "whatsapp" : "dashboard", reminded24: off <= 1 } });
  }

  // Lista de espera (afinidad con el primer barbero)
  for (let i = 0; i < 2; i++) {
    await prisma.waitlist.create({ data: { tenantId: tid, clientId: clients[i + 2].id, serviceId: services[0].id, barberId: barbers[0].id, desiredFrom: dayAt(0, 9), desiredTo: dayAt(2, 21), status: "waiting", priority: 2 - i } });
  }

  // Conversaciones
  const conv = await prisma.waConversation.create({ data: { tenantId: tid, phone: clients[0].phone, clientId: clients[0].id, state: "IDLE", lastMessageAt: dayAt(0, 12, 30) } });
  await prisma.waMessage.create({ data: { tenantId: tid, conversationId: conv.id, direction: "in", body: "Buenas, quería cortarme mañana", createdAt: dayAt(0, 12, 0) } });
  await prisma.waMessage.create({ data: { tenantId: tid, conversationId: conv.id, direction: "out", body: `¡Hola! 👋 Claro, ¿te viene bien con ${barbers[0].name.split(" ")[0]} a las 17:00?`, createdAt: dayAt(0, 12, 1) } });

  await prisma.auditLog.create({ data: { tenantId: tid, actor: "Ruby", action: "gap.recovered", entity: "waitlist", summary: "Hueco recuperado y ofrecido a un cliente", createdAt: dayAt(0, 11, 0) } });

  return { tenant, barbers, services, clients };
}

export async function seedDatabase() {
  assertNotProduction();
  // Limpieza total
  await prisma.waMessage.deleteMany();
  await prisma.waConversation.deleteMany();
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.scheduleException.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.client.deleteMany();
  await prisma.service.deleteMany();
  await prisma.user.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.tenant.deleteMany();

  const hash = await bcrypt.hash(PW, 10);

  // Admin de Recepzia (sin tenant) — ve todo el orquestador
  await prisma.user.create({ data: { email: "admin@recepzia.com", passwordHash: hash, name: "Recepzia (Admin)", role: "admin", tenantId: null } });

  const baseServices = [
    { name: "Corte de pelo", category: "Corte", durationMin: 30, priceCents: 1500, color: "#16324F" },
    { name: "Corte + barba", category: "Corte", durationMin: 45, priceCents: 2200, color: "#2C547E" },
    { name: "Arreglo de barba", category: "Barba", durationMin: 20, priceCents: 1000, color: "#4A6B8E" },
    { name: "Afeitado a navaja", category: "Barba", durationMin: 30, priceCents: 1800, color: "#E3B23E" },
    { name: "Degradado / fade", category: "Corte", durationMin: 35, priceCents: 1700, color: "#16324F" },
    { name: "Corte niño", category: "Corte", durationMin: 20, priceCents: 1200, color: "#4A6B8E" },
    { name: "Tinte / color", category: "Color", durationMin: 45, priceCents: 2500, color: "#2C547E" },
  ];

  const klasse = await seedTenant({
    slug: "klasse", name: "Barbería Klasse", city: "Zaragoza", address: "C/ Don Jaime I, 24", phone: "+34 976 123 456",
    primaryColor: "#16324F", accentColor: "#E3B23E",
    barbers: [
      { name: "Jhon Vega", title: "Barbero senior · Fades", color: "#16324F", hue: 218, rating: 4.9, commission: 40 },
      { name: "Said Amrani", title: "Especialista en barba", color: "#2C547E", hue: 210, rating: 4.8, commission: 40 },
      { name: "Marco Bianchi", title: "Barbero clásico", color: "#4A6B8E", hue: 202, rating: 4.7, commission: 0 },
      { name: "Dani Ortiz", title: "Barbero · Color", color: "#E3B23E", hue: 45, rating: 4.8, commission: 0 },
    ],
    services: baseServices,
    ownerEmail: "dueno@klasse.com", ownerName: "Antonio (Klasse)",
    barberUsers: [{ email: "jhon@klasse.com", barberIndex: 0 }, { email: "said@klasse.com", barberIndex: 1 }],
    clientSeedBase: 0, nClients: 42,
  }, hash);

  const fade = await seedTenant({
    slug: "fade-room", name: "The Fade Room", city: "Madrid", address: "C/ Fuencarral, 90", phone: "+34 910 555 222",
    primaryColor: "#2C547E", accentColor: "#E3B23E",
    barbers: [
      { name: "Leo Suárez", title: "Master barber", color: "#16324F", hue: 218, rating: 5.0, commission: 50 },
      { name: "Omar Khalil", title: "Skin fades", color: "#2C547E", hue: 210, rating: 4.9, commission: 45 },
      { name: "Bruno Costa", title: "Barbero clásico", color: "#4A6B8E", hue: 202, rating: 4.7, commission: 0 },
    ],
    services: baseServices.slice(0, 6),
    ownerEmail: "dueno@faderoom.com", ownerName: "Marta (Fade Room)",
    barberUsers: [{ email: "leo@faderoom.com", barberIndex: 0 }],
    clientSeedBase: 5000, nClients: 30,
  }, hash);

  return {
    tenants: 2,
    klasse: { barbers: klasse.barbers.length, clients: klasse.clients.length },
    fade: { barbers: fade.barbers.length, clients: fade.clients.length },
  };
}
