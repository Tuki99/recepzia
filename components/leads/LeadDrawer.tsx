"use client";

// Ruby — drawer de detalle de lead. Carga el historial al abrir y lo refresca tras cada cambio.
import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Drawer from "@/components/ui/Drawer";
import { Icon } from "@/components/ui";
import LeadDetail from "@/components/leads/LeadDetail";
import { getInteractions } from "@/app/admin/leads/actions";
import { VERTICAL_LABEL } from "@/lib/constants";
import type { LeadRow, InteractionRow } from "@/components/leads/types";

export default function LeadDrawer({ lead, onClose }: { lead: LeadRow | null; onClose: () => void }) {
  const router = useRouter();
  const [interactions, setInteractions] = React.useState<InteractionRow[]>([]);
  const [loading, setLoading] = React.useState(false);

  const reload = React.useCallback(async (id: string) => {
    setLoading(true);
    try {
      setInteractions(await getInteractions(id));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (lead) {
      setInteractions([]);
      reload(lead.id);
    }
  }, [lead, reload]);

  const onChanged = React.useCallback(() => {
    if (lead) reload(lead.id);
    router.refresh();
  }, [lead, reload, router]);

  return (
    <Drawer
      open={!!lead}
      onClose={onClose}
      eyebrow={lead ? (VERTICAL_LABEL[lead.vertical] || lead.vertical || "Lead") : ""}
      title={lead?.businessName}
      actions={
        lead ? (
          <Link href={`/admin/leads/${lead.id}`} className="ruby-icon-btn" title="Abrir página completa">
            <Icon name="external" size={17} />
          </Link>
        ) : null
      }
    >
      {lead && (
        <>
          {loading && interactions.length === 0 && (
            <div style={{ fontSize: 12.5, color: "var(--fg-3)", marginBottom: 8 }}>Cargando historial…</div>
          )}
          <LeadDetail lead={lead} interactions={interactions} variant="drawer" onChanged={onChanged} />
        </>
      )}
    </Drawer>
  );
}
