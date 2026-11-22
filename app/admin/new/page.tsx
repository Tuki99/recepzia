import { requireAdmin } from "@/lib/ctx";
import { PageHead } from "@/components/ui";
import NewTenantWizard from "@/components/admin/NewTenantWizard";

export default async function NewTenantPage() {
  await requireAdmin();
  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Orquestador" title="Nuevo negocio" sub="Alta completa: negocio, servicios, equipo y acceso del dueño" />
      <NewTenantWizard />
    </div>
  );
}
