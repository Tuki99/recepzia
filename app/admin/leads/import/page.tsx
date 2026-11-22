import Link from "next/link";
import { requireAdmin } from "@/lib/ctx";
import { PageHead, Icon } from "@/components/ui";
import LeadImportForm from "@/components/leads/LeadImportForm";

export default async function ImportLeadsPage() {
  await requireAdmin();
  return (
    <div className="ruby-screen">
      <Link href="/admin/leads" className="ruby-btn ruby-btn-secondary" style={{ marginBottom: 12 }}>
        <Icon name="chevronL" size={14} /> Volver a Leads
      </Link>
      <PageHead
        eyebrow="Leads"
        title="Importar leads"
        sub="Pega un JSON o CSV (o sube un archivo). Se puntúan y deduplican automáticamente."
      />

      <div className="ruby-card" style={{ padding: 18 }}>
        <LeadImportForm />
      </div>

      <div className="ruby-card" style={{ padding: 18, marginTop: 16 }}>
        <h3 style={{ fontFamily: "var(--font-display)", fontSize: 16, margin: "0 0 8px" }}>Campos que entiende</h3>
        <p style={{ fontSize: 13.5, color: "var(--fg-1)", margin: 0, lineHeight: 1.7 }}>
          <b>businessName</b> (obligatorio), <b>vertical</b> (barberia/peluqueria/estetica/dental/fisio…), <b>zone</b>, <b>address</b>,
          <b> phone</b>, <b>email</b>, <b>instagram</b>, <b>website</b>, <b>googleRating</b>, <b>googleReviews</b>,
          <b> hasOnlineBooking</b> (true/false), <b>bookingSystem</b>, <b>igActive</b>, <b>igFollowers</b>, <b>hasWhatsapp</b>,
          <b> sizeEstimate</b>, <b>singleLocation</b>, <b>saturated</b>, <b>isChain</b>, <b>usesAiReceptionist</b>, <b>source</b>, <b>sourceUrl</b>.
          <br />En CSV, la primera fila son las cabeceras con esos nombres. Los que ya existan (por teléfono, Instagram o nombre+dirección) se actualizan; las cadenas y los que ya usan bot de reservas se descartan.
        </p>
      </div>
    </div>
  );
}
