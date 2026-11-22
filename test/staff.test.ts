import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import {
  createBarberCore,
  updateBarberCore,
  toggleBarberActiveCore,
  setBarberServicesCore,
  setBarberScheduleCore,
  upsertScheduleExceptionCore,
  removeScheduleExceptionCore,
} from "@/lib/staff";

async function mkTenant(slug: string) {
  return prisma.tenant.create({ data: { slug, name: slug } });
}

beforeEach(async () => {
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.scheduleException.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.user.deleteMany();
  await prisma.service.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.tenant.deleteMany();
});

describe("createBarberCore: alta de barbero sin login", () => {
  it("crea el barbero con los campos por defecto correctos", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const res = await createBarberCore(db, t.id, { barber: { name: "Ana García" } });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.hadLogin).toBe(false);
    const barber = await prisma.barber.findUnique({ where: { id: res.id } });
    expect(barber?.tenantId).toBe(t.id);
    expect(barber?.name).toBe("Ana García");
    expect(await prisma.user.count()).toBe(0); // sin login, no se crea User
  });

  it("rechaza nombre demasiado corto (Zod)", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const res = await createBarberCore(db, t.id, { barber: { name: "A" } });
    expect(res.ok).toBe(false);
  });
});

describe("createBarberCore: alta CON login — puntos corregidos tras la crítica de diseño", () => {
  it("normaliza el email a minúsculas (si no, el barbero nunca podría loguearse)", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const res = await createBarberCore(db, t.id, { barber: { name: "Bea López" }, login: { username: "  Bea@EXAMPLE.com  ", password: "clave1234-larga" } });
    expect(res.ok).toBe(true);
    const user = await prisma.user.findUnique({ where: { email: "bea@example.com" } });
    expect(user).not.toBeNull(); // se guardó normalizado, el login (que busca en minúsculas) SÍ lo encontrará
    expect(user?.role).toBe("barber");
    expect(user?.tenantId).toBe(t.id);
    if (res.ok) expect(user?.barberId).toBe(res.id);
  });

  it("crea Barber + User vinculados en la MISMA transacción (barberId correcto)", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const res = await createBarberCore(db, t.id, { barber: { name: "Carlos Ruiz" }, login: { username: "carlos@example.com", password: "clave1234-larga" } });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.hadLogin).toBe(true);
    const user = await prisma.user.findUnique({ where: { email: "carlos@example.com" } });
    expect(user?.barberId).toBe(res.id);
    expect(user?.passwordHash).not.toBe("clave1234"); // está hasheado, no en claro
    expect(user?.passwordHash.length).toBeGreaterThan(20);
  });

  it("email ya existente en OTRO tenant -> rechaza (unicidad GLOBAL, no por tenant)", async () => {
    const t1 = await mkTenant("s1-" + Math.random().toString(36).slice(2));
    const t2 = await mkTenant("s2-" + Math.random().toString(36).slice(2));
    const db1 = tenantDb(t1.id);
    const db2 = tenantDb(t2.id);
    const first = await createBarberCore(db1, t1.id, { barber: { name: "Dueño T1" }, login: { username: "mismo@example.com", password: "clave1234-larga" } });
    expect(first.ok).toBe(true);

    // el pre-check usa el cliente BASE (no tenantDb) -> debe detectar la colisión
    // aunque el email pertenezca a un tenant DISTINTO al que está creando ahora.
    const second = await createBarberCore(db2, t2.id, { barber: { name: "Dueño T2" }, login: { username: "mismo@example.com", password: "otraClave1-larga" } });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.error).toMatch(/ya existe/i);

    // no debe quedar un Barber huérfano del segundo intento (atomicidad)
    const barbersT2 = await prisma.barber.findMany({ where: { tenantId: t2.id } });
    expect(barbersT2).toHaveLength(0);
    expect(await prisma.user.count()).toBe(1); // solo el primero
  });

  it("contraseña demasiado corta -> rechaza sin crear nada", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const res = await createBarberCore(db, t.id, { barber: { name: "Eva Sanz" }, login: { username: "eva@example.com", password: "1234" } });
    expect(res.ok).toBe(false);
    expect(await prisma.barber.count()).toBe(0); // ni siquiera el Barber se crea (falla antes de la tx)
  });
});

describe("toggleBarberActiveCore / updateBarberCore", () => {
  it("activa/desactiva y devuelve el nuevo estado", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "F" } });
    const r1 = await toggleBarberActiveCore(db, b.id);
    expect(r1.ok).toBe(true);
    if (r1.ok) expect(r1.nowActive).toBe(false);
    const r2 = await toggleBarberActiveCore(db, b.id);
    if (r2.ok) expect(r2.nowActive).toBe(true);
  });

  it("updateBarberCore es un patch parcial (no exige todos los campos)", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "G", title: "Barbero" } });
    const res = await updateBarberCore(db, b.id, { title: "Encargado" });
    expect(res.ok).toBe(true);
    const updated = await prisma.barber.findUnique({ where: { id: b.id } });
    expect(updated?.title).toBe("Encargado");
    expect(updated?.name).toBe("G"); // no tocado
  });
});

describe("setBarberServicesCore: reemplazo completo", () => {
  it("sustituye el conjunto completo, no acumula", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "H" } });
    const s1 = await prisma.service.create({ data: { tenantId: t.id, name: "Corte" } });
    const s2 = await prisma.service.create({ data: { tenantId: t.id, name: "Barba" } });

    await setBarberServicesCore(db, b.id, [s1.id]);
    expect(await prisma.barberService.count()).toBe(1);

    const res = await setBarberServicesCore(db, b.id, [s2.id]); // reemplaza, no añade
    expect(res.ok).toBe(true);
    const rows = await prisma.barberService.findMany({ where: { barberId: b.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].serviceId).toBe(s2.id);
  });

  it("lista vacía quita todos los servicios", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "I" } });
    const s1 = await prisma.service.create({ data: { tenantId: t.id, name: "Corte" } });
    await setBarberServicesCore(db, b.id, [s1.id]);
    await setBarberServicesCore(db, b.id, []);
    expect(await prisma.barberService.count()).toBe(0);
  });
});

describe("setBarberScheduleCore: reemplazo completo del horario semanal", () => {
  it("guarda franjas simples por día", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "J" } });
    const res = await setBarberScheduleCore(db, t.id, b.id, [
      { weekday: 1, ranges: [{ startMin: 540, endMin: 1200 }] }, // lunes 9-20
      { weekday: 2, ranges: [{ startMin: 540, endMin: 1200 }] },
    ]);
    expect(res.ok).toBe(true);
    const rows = await prisma.schedule.findMany({ where: { barberId: b.id } });
    expect(rows).toHaveLength(2);
  });

  it("soporta horario PARTIDO (varias franjas el mismo día, ej. pausa de comida)", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "K" } });
    const res = await setBarberScheduleCore(db, t.id, b.id, [
      { weekday: 1, ranges: [{ startMin: 540, endMin: 780 }, { startMin: 900, endMin: 1200 }] }, // 9-13 y 15-20
    ]);
    expect(res.ok).toBe(true);
    const rows = await prisma.schedule.findMany({ where: { barberId: b.id, weekday: 1 } });
    expect(rows).toHaveLength(2);
  });

  it("guardar de nuevo REEMPLAZA el horario anterior por completo (no acumula filas huérfanas)", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "L" } });
    await setBarberScheduleCore(db, t.id, b.id, [{ weekday: 1, ranges: [{ startMin: 540, endMin: 1200 }] }, { weekday: 2, ranges: [{ startMin: 540, endMin: 1200 }] }]);
    expect(await prisma.schedule.count()).toBe(2);

    // el nuevo horario solo tiene el lunes -> el martes debe desaparecer
    await setBarberScheduleCore(db, t.id, b.id, [{ weekday: 1, ranges: [{ startMin: 600, endMin: 1000 }] }]);
    const rows = await prisma.schedule.findMany({ where: { barberId: b.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].weekday).toBe(1);
    expect(rows[0].startMin).toBe(600);
  });

  it("guardar [] (todos los días libres) borra todo el horario", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "M" } });
    await setBarberScheduleCore(db, t.id, b.id, [{ weekday: 1, ranges: [{ startMin: 540, endMin: 1200 }] }]);
    await setBarberScheduleCore(db, t.id, b.id, []);
    expect(await prisma.schedule.count()).toBe(0);
  });

  it("rechaza rango inválido (fin antes que inicio)", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "N" } });
    const res = await setBarberScheduleCore(db, t.id, b.id, [{ weekday: 1, ranges: [{ startMin: 1000, endMin: 600 }] }]);
    expect(res.ok).toBe(false);
    expect(await prisma.schedule.count()).toBe(0); // no se tocó nada
  });
});

describe("ScheduleException core", () => {
  it("crea una excepción de día libre para un barbero concreto", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "O" } });
    const res = await upsertScheduleExceptionCore(db, t.id, b.id, { date: "2030-08-15", type: "off" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const ex = await prisma.scheduleException.findUnique({ where: { id: res.id } });
    expect(ex?.barberId).toBe(b.id);
    expect(ex?.startMin).toBeNull();
  });

  it("excepción global (barberId null) para toda la barbería (festivo)", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const res = await upsertScheduleExceptionCore(db, t.id, null, { date: "2030-12-25", type: "off" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const ex = await prisma.scheduleException.findUnique({ where: { id: res.id } });
    expect(ex?.barberId).toBeNull();
  });

  it("rechaza excepción 'custom' sin rango de horas", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const res = await upsertScheduleExceptionCore(db, t.id, null, { date: "2030-08-15", type: "custom" });
    expect(res.ok).toBe(false);
  });

  it("removeScheduleExceptionCore elimina la fila", async () => {
    const t = await mkTenant("s-" + Math.random().toString(36).slice(2));
    const db = tenantDb(t.id);
    const created = await upsertScheduleExceptionCore(db, t.id, null, { date: "2030-08-15", type: "off" });
    if (!created.ok) throw new Error("setup");
    await removeScheduleExceptionCore(db, created.id);
    expect(await prisma.scheduleException.count()).toBe(0);
  });
});
