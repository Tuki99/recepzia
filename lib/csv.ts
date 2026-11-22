/** Serializa una celda CSV sin permitir que hojas de cálculo evalúen fórmulas. */
export function csvCell(v: string | number | null | undefined): string {
  let s = String(v ?? "");
  // Excel/LibreOffice evalúan fórmulas aunque el campo CSV vaya entre comillas.
  // Los nombres/notas vienen de datos operativos, así que se fuerzan a texto
  // cuando empiezan (también tras espacios o tabs) por un marcador de fórmula.
  if (/^[\t\r ]*[=+\-@]/.test(s)) s = `'${s}`;
  return /[",;\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
