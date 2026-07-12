// Ruby — lógica de importación de leads (parse + score + dedupe + upsert).
// Compartida por el script CLI (scripts/import-leads.ts) y la futura UI del panel.
// Imports relativos (no "@/") para que funcione también con tsx.
import { prisma } from "../db";
import { scoreLead } from "./score";
import { generateLeadCopy } from "./copy";

export interface RawLead {
  businessName?: string;
  name?: string;
  vertical?: string;
  city?: string;
  zone?: string;
  address?: string;
  phone?: string;
  hasWhatsapp?: boolean;
  email?: string;
  instagram?: string;
  igFollowers?: number | null;
  igActive?: boolean;
  website?: string;
  hasOnlineBooking?: boolean;
  bookingSystem?: string;
  googleRating?: number | null;
  googleReviews?: number | null;
  sizeEstimate?: number | null;
  singleLocation?: boolean;
  saturated?: boolean;
  usesAiReceptionist?: boolean;
  isChain?: boolean;
  source?: string;
  sourceUrl?: string;
  notes?: string; // "gancho" de venta: cita de dolor + nombre del dueño, etc.
}

export interface ImportResult {
  total: number;
  created: number;
  updated: number;
  skipped: number;
  copied: number;
  errors: string[];
}

const norm = (s?: string) => (s || "").trim();
const digits = (s?: string) => (s || "").replace(/\D/g, "");

/** Acepta un array JSON (o {leads:[...]}) y devuelve filas. */
export function parseLeadsInput(raw: unknown): RawLead[] {
  if (Array.isArray(raw)) return raw as RawLead[];
  if (raw && typeof raw === "object" && Array.isArray((raw as { leads?: unknown }).leads)) {
    return (raw as { leads: RawLead[] }).leads;
  }
  return [];
}

/** Importa leads: puntúa, descarta descalificados, deduplica y hace upsert. */
export async function importLeads(rows: RawLead[], opts: { withCopy?: boolean } = {}): Promise<ImportResult> {
  const res: ImportResult = { total: rows.length, created: 0, updated: 0, skipped: 0, copied: 0, errors: [] };

  for (const r of rows) {
    const businessName = norm(r.businessName || r.name);
    if (!businessName) { res.skipped++; continue; }
    const phone = norm(r.phone);
    const instagram = norm(r.instagram).replace(/^@/, "");
    const address = norm(r.address);
    const notes = norm(r.notes);

    const signals = {
      hasOnlineBooking: !!r.hasOnlineBooking,
      bookingSystem: norm(r.bookingSystem),
      igActive: !!r.igActive,
      igFollowers: r.igFollowers ?? null,
      hasWhatsapp: !!r.hasWhatsapp,
      phone,
      sizeEstimate: r.sizeEstimate ?? null,
      singleLocation: r.singleLocation ?? true,
      googleReviews: r.googleReviews ?? null,
      googleRating: r.googleRating ?? null,
      saturated: !!r.saturated,
      usesAiReceptionist: !!r.usesAiReceptionist,
      isChain: !!r.isChain,
    };
    const { score, tier, disqualified } = scoreLead(signals);
    if (disqualified) { res.skipped++; continue; }

    const data = {
      businessName,
      vertical: norm(r.vertical),
      city: norm(r.city) || "Zaragoza",
      zone: norm(r.zone),
      address,
      phone,
      hasWhatsapp: !!r.hasWhatsapp,
      email: norm(r.email),
      instagram,
      igFollowers: r.igFollowers ?? null,
      igActive: !!r.igActive,
      website: norm(r.website),
      hasOnlineBooking: !!r.hasOnlineBooking,
      bookingSystem: norm(r.bookingSystem),
      googleRating: r.googleRating ?? null,
      googleReviews: r.googleReviews ?? null,
      sizeEstimate: r.sizeEstimate ?? null,
      singleLocation: r.singleLocation ?? true,
      signals: JSON.stringify(signals),
      score,
      tier,
      source: norm(r.source) || "google_maps",
      sourceUrl: norm(r.sourceUrl),
    };

    // Dedupe: teléfono → instagram → nombre+dirección
    const or: Array<{ phone: string } | { instagram: string } | { businessName: string; address: string }> = [];
    if (digits(phone)) or.push({ phone });
    if (instagram) or.push({ instagram });
    or.push({ businessName, address });

    let leadId: string;
    try {
      const existing = await prisma.lead.findFirst({ where: { OR: or } });
      if (existing) {
        // No pisar notas ya escritas (gancho previo o edición del operador).
        const upd = notes && !(existing.notes || "").trim() ? { ...data, notes } : data;
        await prisma.lead.update({ where: { id: existing.id }, data: upd });
        leadId = existing.id;
        res.updated++;
      } else {
        const created = await prisma.lead.create({ data: { ...data, notes } });
        leadId = created.id;
        res.created++;
      }
    } catch (e) {
      res.errors.push(`${businessName}: ${String(e)}`);
      continue;
    }

    if (opts.withCopy) {
      try {
        const copy = await generateLeadCopy({
          businessName: data.businessName,
          vertical: data.vertical,
          zone: data.zone,
          city: data.city,
          hasOnlineBooking: data.hasOnlineBooking,
          bookingSystem: data.bookingSystem,
          igActive: data.igActive,
          igFollowers: data.igFollowers,
          googleReviews: data.googleReviews,
          googleRating: data.googleRating,
          sizeEstimate: data.sizeEstimate,
          tier,
        });
        await prisma.lead.update({ where: { id: leadId }, data: { ...copy, copyGeneratedAt: new Date() } });
        res.copied++;
      } catch (e) {
        res.errors.push(`copy ${businessName}: ${String(e)}`);
      }
    }
  }

  return res;
}

// ---------- Parsers de entrada (JSON o CSV) ----------
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += c;
    } else if (c === ",") { out.push(cur); cur = ""; }
    else if (c === '"') q = true;
    else cur += c;
  }
  out.push(cur);
  return out;
}

const CSV_NUM = new Set(["igFollowers", "googleRating", "googleReviews", "sizeEstimate"]);
const CSV_BOOL = new Set(["hasWhatsapp", "igActive", "hasOnlineBooking", "singleLocation", "saturated", "usesAiReceptionist", "isChain"]);

/** CSV con cabeceras (primera fila) → filas de lead. */
export function parseCsv(text: string): RawLead[] {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const headers = splitCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    const o: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      const v = (cells[i] ?? "").trim();
      if (v === "") return;
      if (CSV_NUM.has(h)) o[h] = Number(v.replace(",", "."));
      else if (CSV_BOOL.has(h)) o[h] = /^(true|s[ií]|1|x|yes)$/i.test(v);
      else o[h] = v;
    });
    return o as RawLead;
  });
}

/** Autodetecta JSON (array u objeto {leads:[]}) o CSV. */
export function parseLeadsText(text: string): RawLead[] {
  const t = (text || "").trim();
  if (!t) return [];
  if (t[0] === "[" || t[0] === "{") return parseLeadsInput(JSON.parse(t));
  return parseCsv(t);
}
