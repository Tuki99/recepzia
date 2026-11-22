"use server";

import { revalidatePath } from "next/cache";
import { getValidSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { parseLeadsText, importLeads, type ImportResult } from "@/lib/leads/import";

async function assertAdmin() {
  const s = await getValidSession();
  if (!s || s.role !== "admin") throw new Error("unauthorized");
  return s;
}

export async function importLeadsAction(
  text: string,
  withCopy: boolean,
): Promise<{ ok: boolean; error?: string; result?: ImportResult }> {
  const s = await assertAdmin();
  let rows;
  try {
    rows = parseLeadsText(text);
  } catch (e) {
    return { ok: false, error: "No pude leer los datos. Revisa que el JSON/CSV sea válido. " + String(e) };
  }
  if (!rows.length) return { ok: false, error: "No hay filas para importar." };
  try {
    const result = await importLeads(rows, { withCopy });
    await logAudit({ actor: s.email, action: "lead.import", entity: "lead", summary: `Import: +${result.created} nuevos · ${result.updated} act. · ${result.skipped} descartados` });
    revalidatePath("/admin/leads");
    return { ok: true, result };
  } catch (e) {
    return { ok: false, error: "Error al importar: " + String(e) };
  }
}
