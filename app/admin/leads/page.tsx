import { requireAdmin } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { PageHead } from "@/components/ui";
import LeadsWorkspace from "@/components/leads/LeadsWorkspace";
import type { LeadRow } from "@/components/leads/types";

export const dynamic = "force-dynamic";

function toRow(l: Awaited<ReturnType<typeof prisma.lead.findMany>>[number]): LeadRow {
  return {
    id: l.id,
    businessName: l.businessName,
    vertical: l.vertical,
    city: l.city,
    zone: l.zone,
    address: l.address,
    phone: l.phone,
    hasWhatsapp: l.hasWhatsapp,
    email: l.email,
    instagram: l.instagram,
    igFollowers: l.igFollowers,
    igActive: l.igActive,
    website: l.website,
    hasOnlineBooking: l.hasOnlineBooking,
    bookingSystem: l.bookingSystem,
    googleRating: l.googleRating,
    googleReviews: l.googleReviews,
    sizeEstimate: l.sizeEstimate,
    singleLocation: l.singleLocation,
    signals: l.signals,
    score: l.score,
    tier: l.tier,
    pitchAngle: l.pitchAngle,
    dmOpener: l.dmOpener,
    callScript: l.callScript,
    objection: l.objection,
    emailSubject: l.emailSubject,
    emailBody: l.emailBody,
    copyGeneratedAt: l.copyGeneratedAt ? l.copyGeneratedAt.toISOString() : null,
    status: l.status,
    owner: l.owner,
    notes: l.notes,
    nextFollowUpAt: l.nextFollowUpAt ? l.nextFollowUpAt.toISOString() : null,
    source: l.source,
    sourceUrl: l.sourceUrl,
    lastContactedAt: l.lastContactedAt ? l.lastContactedAt.toISOString() : null,
    createdAt: l.createdAt.toISOString(),
  };
}

export default async function LeadsPage() {
  await requireAdmin();
  const leads = await prisma.lead.findMany({
    orderBy: [{ score: "desc" }, { createdAt: "desc" }],
    take: 1000,
  });

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Orquestador"
        title="Leads"
        sub="Tu CRM de captación · busca, filtra, gestiona y haz seguimiento"
      />
      <LeadsWorkspace leads={leads.map(toRow)} />
    </div>
  );
}
