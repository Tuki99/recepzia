"use client";
// Nombre del asistente del negocio (Ruby, Gala, Dana…) y vocabulario del
// sector para los componentes de cliente del panel. Lo pone
// app/dashboard/layout.tsx con botNameOf(tenant) y verticalOf(tenant).
import { createContext, useContext, type ReactNode } from "react";

export interface SectorWords {
  key: string;            // "barberia", "dental"…
  staffSingular: string;  // "Barbero", "Doctor/a"…
  staffPlural: string;    // "Barberos", "Equipo médico"…
}

const BARBERIA: SectorWords = { key: "barberia", staffSingular: "Barbero", staffPlural: "Barberos" };

const BotNameContext = createContext("Ruby");
const SectorContext = createContext<SectorWords>(BARBERIA);

export function BotNameProvider({ name, sector = BARBERIA, children }: { name: string; sector?: SectorWords; children: ReactNode }) {
  return (
    <BotNameContext.Provider value={name}>
      <SectorContext.Provider value={sector}>{children}</SectorContext.Provider>
    </BotNameContext.Provider>
  );
}

/** Nombre del asistente; "Ruby" fuera del panel (compatibilidad). */
export function useBotName(): string {
  return useContext(BotNameContext);
}

/** Vocabulario del sector; barbería fuera del panel (compatibilidad). */
export function useSector(): SectorWords {
  return useContext(SectorContext);
}
