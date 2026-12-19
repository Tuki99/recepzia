// Informe mensual de consumo y exceso por negocio, para facturar a mano.
// La app solo cuenta: no cobra ni corta nada.
import Link from "next/link";
import { requireAdmin } from "@/lib/ctx";
import { PageHead, Icon } from "@/components/ui";
import { overageReport } from "@/lib/quota";
import { monthKey, isMonthKey, shiftMonth, monthLabel, eurCents, OVERAGE_CENTS } from "@/lib/plans";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = { active: "Activa", trial: "Prueba", paused: "Pausada", churned: "Baja" };

export default async function ConsumoPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await requireAdmin();
  const { mes } = await searchParams;
  const current = monthKey(new Date());
  // Por defecto, el mes anterior: es el que se factura.
  const month = isMonthKey(mes) ? mes : shiftMonth(current, -1);
  const report = await overageReport(month);

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Recepzia · Facturación"
        title={`Consumo de ${monthLabel(month)}`}
        sub={`Conversaciones IA por negocio y exceso a ${eurCents(OVERAGE_CENTS)} cada una (sin IVA). Las de la prueba no se facturan.`}
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link href={`/admin/consumo?mes=${shiftMonth(month, -1)}`} className="ruby-btn ruby-btn-ghost"><Icon name="arrow-left" size={15} /> Mes anterior</Link>
            {month < current && <Link href={`/admin/consumo?mes=${shiftMonth(month, 1)}`} className="ruby-btn ruby-btn-ghost">Mes siguiente</Link>}
            <a href={`/admin/consumo/export?mes=${month}`} className="ruby-btn ruby-btn-primary"><Icon name="download" size={15} /> Descargar CSV</a>
          </div>
        }
      />
      <p style={{ margin: "0 0 12px" }}>
        Exceso total: <strong>{eurCents(report.totalExtraCents)}</strong>
        {report.totalSetupPendingCents > 0 && <> · Altas pendientes de facturar: <strong>{eurCents(report.totalSetupPendingCents)}</strong></>}
        {month === current && <> · <em>Mes en curso: las cifras aún cambian.</em></>}
      </p>
      <div className="ruby-table-wrap">
        <table className="ruby-table">
          <thead>
            <tr>
              <th>Negocio</th><th>Estado</th><th>Plan</th><th>Cuota</th><th>Conversaciones</th><th>En prueba</th><th>Exceso</th><th>Importe</th><th>Alta pendiente</th><th>Avisos</th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((r) => (
              <tr key={r.tenantId}>
                <td><Link href={`/admin/tenants/${r.tenantId}`}>{r.name}</Link></td>
                <td>{STATUS_LABEL[r.status] ?? r.status}</td>
                <td>{r.plan}{r.founder ? " · fundador" : ""}{r.planIsLegacy ? " (antiguo)" : ""}</td>
                <td>{eurCents(r.priceCents)}</td>
                <td>{r.conversations} / {r.quota}</td>
                <td>{r.trialConversations || "—"}</td>
                <td>{r.extra || "—"}</td>
                <td>{r.extraCents ? <strong>{eurCents(r.extraCents)}</strong> : "—"}</td>
                <td>{r.setupPendingCents ? eurCents(r.setupPendingCents) : "—"}</td>
                <td style={{ fontSize: 13 }}>{r.staffWarning ?? ""}</td>
              </tr>
            ))}
            {report.rows.length === 0 && (
              <tr><td colSpan={10}>No hay negocios.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
