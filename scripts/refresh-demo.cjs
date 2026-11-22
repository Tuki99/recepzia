// Mantiene la «Barbería Demo» siempre presentable: citas futuras vivas.
// Corre semanalmente (crontab). Idempotente y solo toca el tenant demo.
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
const DAY = 86400000;
(async () => {
  const t = await p.tenant.findFirst({ where: { slug: "barberia-demo" } });
  if (!t) { console.log("sin demo"); return; }
  const now = new Date();
  // Citas no completadas que quedaron en el pasado → moverlas a la semana próxima (misma hora)
  const stale = await p.booking.findMany({ where: { tenantId: t.id, status: { in: ["pending", "confirmed"] }, startAt: { lt: now } } });
  for (const b of stale) {
    let s = new Date(b.startAt);
    while (s < now) s = new Date(s.getTime() + 7 * DAY);
    await p.booking.update({ where: { id: b.id }, data: { startAt: s, endAt: new Date(s.getTime() + (b.endAt.getTime() - b.startAt.getTime())) } });
  }
  // Las completadas muy viejas se acercan (ventana móvil de ~3 semanas para métricas vivas)
  const old = await p.booking.findMany({ where: { tenantId: t.id, status: "completed", startAt: { lt: new Date(now.getTime() - 21 * DAY) } } });
  for (const b of old) {
    const s = new Date(b.startAt.getTime() + 28 * DAY);
    if (s < now) await p.booking.update({ where: { id: b.id }, data: { startAt: s, endAt: new Date(s.getTime() + (b.endAt.getTime() - b.startAt.getTime())) } });
  }
  console.log(`demo refrescada: ${stale.length} futuras recolocadas, ${old.length} históricas rotadas`);
  await p.$disconnect();
})();
