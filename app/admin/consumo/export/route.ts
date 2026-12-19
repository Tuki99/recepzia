// CSV del informe mensual de consumo y exceso (solo admin).
import { NextRequest } from "next/server";
import { getValidSession } from "@/lib/auth";
import { overageReport, overageCsv } from "@/lib/quota";
import { isMonthKey, monthKey, shiftMonth } from "@/lib/plans";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getValidSession();
  if (!session || session.role !== "admin") return new Response("No autorizado", { status: 401 });
  const mes = req.nextUrl.searchParams.get("mes");
  const month = isMonthKey(mes) ? mes : shiftMonth(monthKey(new Date()), -1);
  const csv = overageCsv(await overageReport(month));
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="consumo-recepzia-${month}.csv"`,
    },
  });
}
