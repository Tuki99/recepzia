"use client";
// Fila de accesos rápidos del home en móvil: lo que se hace con una mano.
import Link from "next/link";
import { Icon } from "@/components/ui";

export default function QuickActions() {
  return (
    <div className="ruby-qa-row" role="navigation" aria-label="Acciones rápidas">
      <Link href="/dashboard/bookings/new" className="ruby-qa is-primary">
        <Icon name="plus" size={16} stroke={2.2} /> Nueva reserva
      </Link>
      <button className="ruby-qa" onClick={() => window.dispatchEvent(new Event("ruby:open-search"))}>
        <Icon name="search" size={16} /> Buscar
      </button>
      <Link href="/dashboard/bookings" className="ruby-qa">
        <Icon name="calendar" size={16} /> Agenda
      </Link>
      <Link href="/dashboard/clients" className="ruby-qa">
        <Icon name="users" size={16} /> Clientes
      </Link>
    </div>
  );
}
