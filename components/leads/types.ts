// Ruby — forma serializable de un lead para los componentes cliente del CRM.
// Las fechas viajan como ISO string (o null) desde el server component.

export interface LeadRow {
  id: string;
  businessName: string;
  vertical: string;
  city: string;
  zone: string;
  address: string;
  phone: string;
  hasWhatsapp: boolean;
  email: string;
  instagram: string;
  igFollowers: number | null;
  igActive: boolean;
  website: string;
  hasOnlineBooking: boolean;
  bookingSystem: string;
  googleRating: number | null;
  googleReviews: number | null;
  sizeEstimate: number | null;
  singleLocation: boolean;
  signals: string;
  score: number;
  tier: string;
  pitchAngle: string;
  dmOpener: string;
  callScript: string;
  objection: string;
  emailSubject: string;
  emailBody: string;
  copyGeneratedAt: string | null;
  status: string;
  owner: string;
  notes: string;
  nextFollowUpAt: string | null;
  source: string;
  sourceUrl: string;
  lastContactedAt: string | null;
  createdAt: string;
}

export interface InteractionRow {
  id: string;
  channel: string;
  direction: string;
  status: string;
  subject: string;
  body: string;
  actor: string;
  occurredAt: string;
}

// Etiquetas para el registro de actividad (canal + resultado).
export const CHANNEL_META: Record<string, { label: string; icon: string }> = {
  call: { label: "Llamada", icon: "phone" },
  visit: { label: "Visita", icon: "mapPin" },
  email: { label: "Email", icon: "mail" },
  instagram: { label: "Instagram DM", icon: "chat" },
  whatsapp: { label: "WhatsApp", icon: "whatsapp" },
  note: { label: "Nota", icon: "book" },
};

export const INTERACTION_STATUS_LABEL: Record<string, string> = {
  sent: "Enviado",
  replied: "Respondió",
  no_answer: "No contesta",
  bounced: "Rebotado",
  done: "Hecho",
};
