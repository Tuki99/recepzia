// «Barbería Demo» de escaparate: reconstruye cada lunes (crontab) una barbería
// de ejemplo creíble para las demos comerciales — 3 barberos, ~40 clientes,
// 4 semanas de historial, 2 semanas de agenda, huecos recuperados desde la
// lista de espera, gente esperando hueco y conversaciones de WhatsApp.
//
// SOLO toca el tenant con slug "barberia-demo". Conserva el negocio, sus
// usuarios y los barberos/servicios existentes; borra y regenera citas,
// clientes, lista de espera y conversaciones. Los teléfonos son ficticios.
// Determinista (semilla fija): cada semana sale la misma "foto", desplazada a hoy.
// Se ejecuta dentro del contenedor web (TZ=Europe/Madrid): las horas son locales.
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();

const SLUG = "barberia-demo";
const MIN = 60000;
const DAY = 86400000;
const GRACE_MIN = 180; // igual que el cron: completadas 3 h después de su fin

// PRNG determinista (mulberry32)
let seed = 20261122;
function rnd() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
function weighted(items) {
  const total = items.reduce((s, i) => s + i.w, 0);
  let r = rnd() * total;
  for (const i of items) { if ((r -= i.w) < 0) return i; }
  return items[items.length - 1];
}

const BARBERS = [
  { name: "Álvaro Núñez", title: "Barbero senior", color: "#16324F", bio: "Clásicos y barba a navaja." },
  { name: "Lucía Martín", title: "Barbera", color: "#2C547E", bio: "Degradados y estilos actuales." },
  { name: "Marco Ruiz", title: "Barbero", color: "#4A6B8E", bio: "Rapidez sin perder detalle." },
];
const SERVICES = [
  { name: "Corte", category: "Corte", durationMin: 30, priceCents: 1500, w: 40 },
  { name: "Corte + Barba", category: "Corte", durationMin: 45, priceCents: 2200, w: 25 },
  { name: "Degradado", category: "Corte", durationMin: 40, priceCents: 1800, w: 18 },
  { name: "Barba", category: "Barba", durationMin: 20, priceCents: 1000, w: 10 },
  { name: "Corte infantil", category: "Corte", durationMin: 30, priceCents: 1200, w: 7 },
];
const FIRST = ["Jorge", "Lucía", "Sara", "Pablo", "Daniel", "Marta", "Iván", "Hugo", "Álex", "Carlos", "Javier", "Raúl",
  "Sergio", "Adrián", "Diego", "Mario", "Óscar", "Rubén", "Nacho", "Víctor", "Andrés", "Bruno", "Leo", "Martín",
  "Gonzalo", "Héctor", "Alberto", "Fernando", "Manuel", "Samuel", "Íker", "Tomás", "Enrique", "Luis", "Rafa",
  "Miguel", "Ángel", "David", "Joel", "Nico"];
const LAST = ["López", "García", "Ruiz", "Martín", "Sánchez", "Gómez", "Navarro", "Torres", "Romero", "Alonso",
  "Gil", "Serrano", "Molina", "Blasco", "Lázaro", "Pérez", "Marín", "Ibáñez", "Gracia", "Lacasa"];
// Mañanas L-S 9:30-14:00, tardes L-V 16:00-20:30 (minutos desde medianoche)
const BLOCKS = { 1: [[570, 840], [960, 1230]], 2: [[570, 840], [960, 1230]], 3: [[570, 840], [960, 1230]],
  4: [[570, 840], [960, 1230]], 5: [[570, 840], [960, 1230]], 6: [[570, 840]] };

function at(dayOffset, minuteOfDay, now) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, 0, 0, 0, 0);
  return new Date(d.getTime() + minuteOfDay * MIN);
}

(async () => {
  const t = await p.tenant.findFirst({ where: { slug: SLUG } });
  if (!t) { console.log("sin demo"); return; }
  const tid = t.id;
  const now = new Date();

  // --- Negocio ---
  await p.tenant.update({
    where: { id: tid },
    data: { tagline: "Barbería clásica en el centro de Zaragoza", phone: "976 000 000", address: "Calle de ejemplo, 1 · Zaragoza", loyaltyEnabled: true, loyaltyTarget: 10, loyaltyReward: "Corte gratis" },
  });

  // --- Limpieza de lo transaccional (solo este tenant) ---
  await p.waMessage.deleteMany({ where: { tenantId: tid } });
  await p.waConversation.deleteMany({ where: { tenantId: tid } });
  await p.waitlist.deleteMany({ where: { tenantId: tid } });
  await p.booking.deleteMany({ where: { tenantId: tid } });
  await p.client.updateMany({ where: { tenantId: tid }, data: { preferredBarberId: null } });
  await p.client.deleteMany({ where: { tenantId: tid } });

  // --- Barberos (conserva los existentes por nombre) ---
  const barbers = [];
  for (const [i, b] of BARBERS.entries()) {
    const existing = await p.barber.findFirst({ where: { tenantId: tid, name: b.name } });
    const row = existing
      ? await p.barber.update({ where: { id: existing.id }, data: { title: b.title, color: b.color, bio: b.bio, active: true, sortOrder: i } })
      : await p.barber.create({ data: { tenantId: tid, name: b.name, title: b.title, color: b.color, bio: b.bio, sortOrder: i } });
    barbers.push(row);
  }

  // --- Servicios ---
  const services = [];
  for (const [i, s] of SERVICES.entries()) {
    const existing = await p.service.findFirst({ where: { tenantId: tid, name: s.name } });
    const data = { category: s.category, durationMin: s.durationMin, priceCents: s.priceCents, active: true, sortOrder: i };
    const row = existing
      ? await p.service.update({ where: { id: existing.id }, data })
      : await p.service.create({ data: { tenantId: tid, name: s.name, ...data } });
    services.push({ ...row, w: s.w });
  }
  for (const b of barbers) {
    for (const s of services) {
      await p.barberService.upsert({ where: { barberId_serviceId: { barberId: b.id, serviceId: s.id } }, create: { barberId: b.id, serviceId: s.id }, update: {} });
    }
  }

  // --- Horarios ---
  await p.schedule.deleteMany({ where: { tenantId: tid, barberId: { in: barbers.map((b) => b.id) } } });
  for (const b of barbers) {
    for (const [wd, blocks] of Object.entries(BLOCKS)) {
      for (const [startMin, endMin] of blocks) {
        await p.schedule.create({ data: { tenantId: tid, barberId: b.id, weekday: Number(wd), startMin, endMin } });
      }
    }
  }

  // --- Clientes (teléfonos ficticios +34 600 900 xxx) ---
  // 240: una barbería de 3 sillas ve a cada cliente cada 3-5 semanas.
  const clients = [];
  const used = new Set();
  for (let i = 0; i < 240; i++) {
    let name;
    do { name = `${pick(FIRST)} ${pick(LAST)}`; } while (used.has(name));
    used.add(name);
    const phone = `+34600900${String(i).padStart(3, "0")}`;
    clients.push(await p.client.create({
      data: { tenantId: tid, name, phone, preferredBarberId: rnd() < 0.6 ? pick(barbers).id : null, vip: i % 29 === 0, createdAt: new Date(now.getTime() - (40 + (i % 300)) * DAY) },
    }));
  }

  // --- Citas: 4 semanas atrás + 2 semanas adelante ---
  const graceCut = now.getTime() - GRACE_MIN * MIN;
  const bookings = [];
  const SOURCES = [{ v: "whatsapp", w: 60 }, { v: "dashboard", w: 30 }, { v: "walkin", w: 10 }];
  for (let d = -28; d <= 14; d++) {
    const day = at(d, 0, now);
    const blocks = BLOCKS[day.getDay()];
    if (!blocks) continue;
    // ocupación: alta en el pasado, decreciente hacia el futuro
    const occ = d <= 0 ? 0.55 : Math.max(0.15, 0.55 - d * 0.03);
    for (const b of barbers) {
      for (const [from, to] of blocks) {
        let m = from;
        while (m + 20 <= to) {
          const svc = weighted(services);
          if (m + svc.durationMin > to) break;
          if (rnd() < occ) {
            const startAt = at(d, m, now);
            const endAt = new Date(startAt.getTime() + svc.durationMin * MIN);
            // La mitad de las veces, un cliente habitual de ese barbero
            const regulars = clients.filter((c) => c.preferredBarberId === b.id);
            const client = regulars.length && rnd() < 0.5 ? pick(regulars) : pick(clients);
            const closed = endAt.getTime() < graceCut;
            let status;
            if (closed) {
              const r = rnd();
              status = r < 0.9 ? "completed" : r < 0.94 ? "no_show" : "cancelled";
            } else {
              const r = rnd();
              status = r < 0.05 ? "cancelled" : r < 0.78 ? "confirmed" : "pending";
            }
            bookings.push({
              tenantId: tid, clientId: client.id, barberId: b.id, serviceId: svc.id, startAt, endAt, status,
              priceCents: svc.priceCents, source: weighted(SOURCES.map((s) => ({ ...s }))).v,
              reminded24: startAt.getTime() < now.getTime() + DAY, reminded2: startAt.getTime() < now.getTime() + 2 * 3600000,
              confirmedAt: status === "confirmed" || status === "completed" ? new Date(startAt.getTime() - 2 * DAY) : null,
              cancelledAt: status === "cancelled" ? new Date(startAt.getTime() - 5 * 3600000) : null,
              // Reservada unos días antes, pero nunca "en el futuro"
              createdAt: new Date(Math.min(startAt.getTime() - (2 + Math.floor(rnd() * 8)) * DAY, now.getTime() - Math.floor(rnd() * 72) * 3600000)),
            });
            // Un hueco cancelado, recuperado desde la lista de espera (6 de cada 10)
            if (status === "cancelled" && rnd() < 0.6) {
              const other = pick(clients);
              bookings.push({
                tenantId: tid, clientId: other.id, barberId: b.id, serviceId: svc.id, startAt, endAt,
                status: closed ? "completed" : "confirmed", priceCents: svc.priceCents, source: "whatsapp", fromWaitlist: true,
                reminded24: true, reminded2: true, confirmedAt: new Date(startAt.getTime() - 4 * 3600000),
                createdAt: new Date(Math.min(startAt.getTime() - 4 * 3600000, now.getTime() - 3600000)),
              });
            }
          }
          // Siguiente cita en la próxima franja de 15 min (como una agenda real)
          m = Math.ceil((m + svc.durationMin) / 15) * 15 + (rnd() < 0.3 ? 15 : 0);
        }
      }
    }
  }
  await p.booking.createMany({ data: bookings });

  // --- Fichas de cliente coherentes con su historial ---
  const done = bookings.filter((b) => b.status === "completed");
  for (const c of clients) {
    const mine = done.filter((b) => b.clientId === c.id);
    // Historial anterior a la ventana de 4 semanas (clientes de toda la vida)
    const before = Math.floor(rnd() * 9);
    const spent = mine.reduce((s, b) => s + b.priceCents, 0) + before * 1600;
    const last = mine.reduce((mx, b) => (b.startAt > mx ? b.startAt : mx), new Date(0));
    await p.client.update({
      where: { id: c.id },
      data: {
        visits: mine.length + before, totalSpentCents: spent, points: Math.round(spent / 100),
        noShows: bookings.filter((b) => b.clientId === c.id && b.status === "no_show").length,
        lastVisitAt: mine.length ? last : null,
      },
    });
  }

  // --- Lista de espera: gente esperando hueco esta semana ---
  const waiting = [
    { c: 3, s: 1, b: 0, from: 1, to: 3, flexible: false },
    { c: 7, s: 0, b: null, from: 0, to: 6, flexible: true },
    { c: 11, s: 2, b: 1, from: 2, to: 5, flexible: false },
    { c: 18, s: 0, b: null, from: 1, to: 7, flexible: true },
    { c: 25, s: 3, b: 2, from: 0, to: 2, flexible: false },
  ];
  for (const [i, w] of waiting.entries()) {
    await p.waitlist.create({
      data: {
        tenantId: tid, clientId: clients[w.c].id, serviceId: services[w.s].id, barberId: w.b === null ? null : barbers[w.b].id,
        desiredFrom: at(w.from, 570, now), desiredTo: at(w.to, 1230, now), flexible: w.flexible, status: "waiting", priority: i === 0 ? 1 : 0,
        createdAt: new Date(now.getTime() - (i + 1) * 5 * 3600000),
      },
    });
  }

  // --- Conversaciones de WhatsApp ---
  const ago = (h) => new Date(now.getTime() - h * 3600000);
  const first = (b) => b.name.split(" ")[0];
  const chats = [
    { c: 0, unread: 0, msgs: [
      ["in", "Hola! ¿Tenéis hueco mañana por la tarde para un corte?", 30],
      ["out", `¡Hola ${clients[0].name.split(" ")[0]}! Mañana tengo libre a las 17:30 con ${first(barbers[2])} o a las 19:00 con ${first(barbers[1])}. ¿Cuál te viene mejor?`, 29.99],
      ["in", "17:30 perfecto", 29.9],
      ["out", `Hecho ✅ Corte con ${first(barbers[2])} mañana a las 17:30. El día antes te mando un recordatorio.`, 29.89],
    ] },
    { c: 4, unread: 0, msgs: [
      ["out", `¡Hola ${clients[4].name.split(" ")[0]}! Se acaba de liberar un hueco hoy a las 18:00 con ${first(barbers[0])} para Corte + Barba. ¿Lo quieres? Responde SÍ y es tuyo.`, 6, "system"],
      ["in", "Sí!! Genial", 5.95],
      ["out", `Perfecto, reservado ✅ Hoy a las 18:00 con ${first(barbers[0])}. ¡Te esperamos! 💈`, 5.94],
    ] },
    { c: 9, unread: 0, msgs: [
      ["in", "Buenas, no voy a poder ir el jueves, lo siento", 20],
      ["out", `Sin problema, ${clients[9].name.split(" ")[0]}. He cancelado tu cita del jueves. ¿Quieres que te busque otro día?`, 19.99],
      ["in", "El sábado por la mañana?", 19.9],
      ["out", `El sábado tengo a las 10:15 con ${first(barbers[1])} o a las 12:00 con ${first(barbers[0])}.`, 19.89],
      ["in", "10:15", 19.8],
      ["out", `Listo ✅ Sábado a las 10:15 con ${first(barbers[1])}. Tu hueco del jueves ya se lo he ofrecido a la lista de espera.`, 19.79],
    ] },
    { c: 14, unread: 1, msgs: [
      ["in", "Cuánto cuesta el degradado?", 1.5],
      ["out", "El degradado son 18 € y dura unos 40 minutos. ¿Te busco hueco esta semana?", 1.49],
      ["in", "Sí, el viernes si puede ser", 0.4],
    ] },
    { c: 21, unread: 0, msgs: [
      ["in", "Mañana a primera hora podéis?", 11],
      ["out", `¡Buenas noches! Mañana a las 9:30 tengo hueco con ${first(barbers[0])}. ¿Te lo reservo?`, 10.99],
      ["in", "Vale", 10.9],
      ["out", `Reservado ✅ Mañana a las 9:30 con ${first(barbers[0])}.`, 10.89],
    ] },
    { c: 30, unread: 0, msgs: [
      ["out", `Te recordamos tu cita: *Corte* con *${first(barbers[1])}* mañana a las 10:00.\n\nResponde *SÍ* para confirmar tu asistencia, o *CANCELAR* si no puedes venir (así ese hueco no se pierde) 🙏`, 26, "system"],
      ["in", "SÍ", 25.5],
      ["out", "¡Gracias! Te esperamos 💈", 25.49],
    ] },
  ];
  for (const chat of chats) {
    const client = clients[chat.c];
    const last = chat.msgs[chat.msgs.length - 1];
    const conv = await p.waConversation.create({
      data: { tenantId: tid, phone: client.phone, clientId: client.id, unread: chat.unread, lastMessageAt: ago(last[2]), createdAt: ago(chat.msgs[0][2]) },
    });
    await p.waMessage.createMany({
      data: chat.msgs.map(([direction, body, h, kind]) => ({ tenantId: tid, conversationId: conv.id, direction, body, kind: kind || "text", createdAt: ago(h) })),
    });
  }

  const recovered = bookings.filter((b) => b.fromWaitlist).length;
  console.log(`demo reconstruida: ${barbers.length} barberos, ${clients.length} clientes, ${bookings.length} citas (${recovered} recuperadas), ${waiting.length} en espera, ${chats.length} chats`);
  await p.$disconnect();
})().catch(async (e) => { console.error("refresh-demo:", e); await p.$disconnect(); process.exit(1); });
