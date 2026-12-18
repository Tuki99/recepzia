"use client";
// Nombre del asistente del negocio (Ruby, Gala, Dana…) para los componentes de
// cliente del panel. Lo pone app/dashboard/layout.tsx con botNameOf(tenant).
import { createContext, useContext, type ReactNode } from "react";

const BotNameContext = createContext("Ruby");

export function BotNameProvider({ name, children }: { name: string; children: ReactNode }) {
  return <BotNameContext.Provider value={name}>{children}</BotNameContext.Provider>;
}

/** Nombre del asistente; "Ruby" fuera del panel (compatibilidad). */
export function useBotName(): string {
  return useContext(BotNameContext);
}
