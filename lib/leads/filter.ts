// Ruby — filtrado y orden de leads. Puro y sin React (testeable con vitest).
// Imports relativos para que funcione también fuera del bundler.
import { LEAD_STATUS_FLOW } from "../constants";

export type SortKey = "score" | "name" | "reviews" | "rating" | "created" | "status";

export interface LeadSignalsFilter {
  noBooking: boolean;
  hasWeb: boolean;
  hasCopy: boolean;
  noCopy: boolean;
  whatsapp: boolean;
  ig: boolean;
  followUpDue: boolean;
}

export interface LeadFilters {
  q: string;
  tier: string;
  status: string;
  vertical: string;
  zone: string;
  source: string;
  signals: LeadSignalsFilter;
}

export const EMPTY_SIGNALS: LeadSignalsFilter = {
  noBooking: false, hasWeb: false, hasCopy: false, noCopy: false, whatsapp: false, ig: false, followUpDue: false,
};

export const EMPTY_FILTERS: LeadFilters = {
  q: "", tier: "", status: "", vertical: "", zone: "", source: "", signals: EMPTY_SIGNALS,
};

/** Campos mínimos que el filtro/orden necesita de un lead. */
export interface FilterableLead {
  businessName: string;
  phone: string;
  zone: string;
  address: string;
  city: string;
  instagram: string;
  tier: string;
  status: string;
  vertical: string;
  source: string;
  hasOnlineBooking: boolean;
  website: string;
  hasWhatsapp: boolean;
  igActive: boolean;
  copyGeneratedAt: string | null;
  nextFollowUpAt: string | null;
  googleReviews: number | null;
  googleRating: number | null;
  score: number;
  createdAt: string;
}

export function filterLeads<T extends FilterableLead>(rows: T[], f: LeadFilters): T[] {
  let r = rows;
  const q = f.q.trim().toLowerCase();
  if (q) r = r.filter((l) => `${l.businessName} ${l.phone} ${l.zone} ${l.address} ${l.city} ${l.instagram}`.toLowerCase().includes(q));
  if (f.tier) r = r.filter((l) => l.tier === f.tier);
  if (f.status) r = r.filter((l) => l.status === f.status);
  if (f.vertical) r = r.filter((l) => l.vertical === f.vertical);
  if (f.zone) r = r.filter((l) => l.zone === f.zone);
  if (f.source) r = r.filter((l) => l.source === f.source);
  const s = f.signals;
  if (s.noBooking) r = r.filter((l) => !l.hasOnlineBooking);
  if (s.hasWeb) r = r.filter((l) => !!l.website);
  if (s.whatsapp) r = r.filter((l) => l.hasWhatsapp);
  if (s.ig) r = r.filter((l) => l.igActive);
  if (s.hasCopy) r = r.filter((l) => !!l.copyGeneratedAt);
  if (s.noCopy) r = r.filter((l) => !l.copyGeneratedAt);
  if (s.followUpDue) {
    // Seguimiento de hoy o atrasado (= "a seguir ya").
    const today = new Date().toISOString().slice(0, 10);
    r = r.filter((l) => l.nextFollowUpAt != null && l.nextFollowUpAt.slice(0, 10) <= today);
  }
  return r;
}

export function compareLeads(a: FilterableLead, b: FilterableLead, key: SortKey): number {
  switch (key) {
    case "name": return a.businessName.localeCompare(b.businessName, "es");
    case "reviews": return (a.googleReviews || 0) - (b.googleReviews || 0);
    case "rating": return (a.googleRating || 0) - (b.googleRating || 0);
    case "created": return a.createdAt.localeCompare(b.createdAt);
    case "status": return LEAD_STATUS_FLOW.indexOf(a.status as never) - LEAD_STATUS_FLOW.indexOf(b.status as never);
    default: return a.score - b.score;
  }
}

export function sortLeads<T extends FilterableLead>(rows: T[], key: SortKey, dir: "asc" | "desc"): T[] {
  const m = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => compareLeads(a, b, key) * m);
}
