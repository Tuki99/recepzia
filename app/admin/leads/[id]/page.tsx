import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { PageHead, Icon } from "@/components/ui";
import LeadDetail from "@/components/leads/LeadDetail";
import { VERTICAL_LABEL } from "@/lib/constants";
import type { LeadRow, InteractionRow } from "@/components/leads/types";

export const dynamic = "force-dynamic";

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: { interactions: { orderBy: { occurredAt: "desc" }, take: 100 } },
  });
  if (!lead) notFound();

  const row: LeadRow = {
    id: lead.id,
    businessName: lead.businessName,
    vertical: lead.vertical,
    city: lead.city,
    zone: lead.zone,
    address: lead.address,
    phone: lead.phone,
    hasWhatsapp: lead.hasWhatsapp,
    email: lead.email,
    instagram: lead.instagram,
    igFollowers: lead.igFollowers,
    igActive: lead.igActive,
    website: lead.website,
    hasOnlineBooking: lead.hasOnlineBooking,
    bookingSystem: lead.bookingSystem,
    googleRating: lead.googleRating,
    googleReviews: lead.googleReviews,
    sizeEstimate: lead.sizeEstimate,
    singleLocation: lead.singleLocation,
    signals: lead.signals,
    score: lead.score,
    tier: lead.tier,
    pitchAngle: lead.pitchAngle,
    dmOpener: lead.dmOpener,
    callScript: lead.callScript,
    objection: lead.objection,
    emailSubject: lead.emailSubject,
    emailBody: lead.emailBody,
    copyGeneratedAt: lead.copyGeneratedAt ? lead.copyGeneratedAt.toISOString() : null,
    status: lead.status,
    owner: lead.owner,
    notes: lead.notes,
    nextFollowUpAt: lead.nextFollowUpAt ? lead.nextFollowUpAt.toISOString() : null,
    source: lead.source,
    sourceUrl: lead.sourceUrl,
    lastContactedAt: lead.lastContactedAt ? lead.lastContactedAt.toISOString() : null,
    createdAt: lead.createdAt.toISOString(),
  };

  const interactions: InteractionRow[] = lead.interactions.map((i) => ({
    id: i.id,
    channel: i.channel,
    direction: i.direction,
    status: i.status,
    subject: i.subject,
    body: i.body,
    actor: i.actor,
    occurredAt: i.occurredAt.toISOString(),
  }));

  return (
    <div className="ruby-screen">
      <Link href="/admin/leads" className="ruby-btn ruby-btn-secondary" style={{ marginBottom: 12 }}>
        <Icon name="chevronL" size={14} /> Volver a Leads
      </Link>
      <PageHead
        eyebrow={VERTICAL_LABEL[lead.vertical] || lead.vertical || "Lead"}
        title={lead.businessName}
        sub={[lead.zone, lead.city].filter(Boolean).join(" · ")}
      />
      <div className="ruby-card" style={{ padding: 20 }}>
        <LeadDetail lead={row} interactions={interactions} variant="page" />
      </div>
    </div>
  );
}
