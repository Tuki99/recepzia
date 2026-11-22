// Gestión de usuarios del panel (solo admin): listado, alta con contraseña
// one-time, activar/desactivar, reset de contraseña y cierre de sesiones.
import { requireAdmin } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { PageHead, Avatar, Badge } from "@/components/ui";
import { ROLE_LABEL, type Role } from "@/lib/constants";
import { UserCreate, UserRowActions } from "@/components/admin/UserControls";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await requireAdmin();
  const [users, tenants] = await Promise.all([
    prisma.user.findMany({
      include: { tenant: { select: { name: true } } },
      orderBy: [{ role: "asc" }, { email: "asc" }],
    }),
    prisma.tenant.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Recepzia"
        title="Usuarios"
        sub={`${users.length} cuentas · ${users.filter((u) => !u.active).length} desactivadas`}
        actions={<UserCreate tenants={tenants} />}
      />

      <div className="ruby-card ruby-table-wrap">
        <table className="ruby-table">
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Rol</th>
              <th>Barbería</th>
              <th>Estado</th>
              <th style={{ textAlign: "right" }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Avatar name={u.name} size={32} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, color: "var(--fg-0)" }}>{u.name}</div>
                      <div style={{ fontSize: 12, color: "var(--fg-2)" }}>{u.email}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <Badge color={u.role === "admin" ? "gold" : u.role === "owner" ? "success" : "muted"} size="sm">
                    {ROLE_LABEL[u.role as Role] ?? u.role}
                  </Badge>
                </td>
                <td style={{ fontSize: 13, color: "var(--fg-1)" }}>{u.tenant?.name ?? "—"}</td>
                <td>
                  {u.active ? (
                    <Badge color="success" size="sm">Activa</Badge>
                  ) : (
                    <Badge color="danger" size="sm">Desactivada</Badge>
                  )}
                </td>
                <td>
                  <UserRowActions
                    user={{ id: u.id, email: u.email, active: u.active, role: u.role }}
                    isSelf={u.id === session.sub}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
