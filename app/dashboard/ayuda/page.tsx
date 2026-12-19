import Link from "next/link";
import { requireTenantContext } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { PageHead, Icon } from "@/components/ui";
import type { Role } from "@/lib/constants";

interface Topic { q: string; a: string; href?: string; cta?: string }

const DAY: Topic[] = [
  { q: "¿Qué hace {bot} por su cuenta?", a: "Contesta tu WhatsApp, da citas en huecos libres, manda recordatorios el día antes y dos horas antes, y cuando alguien cancela ofrece el hueco a la lista de espera." },
  { q: "Llega el cliente", a: "En Hoy, la tarjeta del siguiente cliente tiene «Ha venido». Al terminar, en «En la silla», pulsa «Terminada»: suma la visita y el sello de fidelidad.", href: "/dashboard", cta: "Ir a Hoy" },
  { q: "No ha venido", a: "Pulsa «No vino» en la cita. Queda en su ficha. Si te equivocas, el aviso de abajo tiene «Deshacer»." },
  { q: "Voy con retraso", a: "En «En la silla», «Voy con retraso»: eliges los minutos, ves a quién se avisa y {bot} les manda un WhatsApp." },
  { q: "Mover una cita", a: "Abre la cita (tócala en Hoy o en la Agenda) → «Mover de hora». Eliges día, persona y hueco; si quieres, {bot} avisa al cliente." },
  { q: "Dar una cita a mano", a: "Botón central «+ Cita»: servicio, con quién, día y hora con toques, y nombre y teléfono del cliente.", href: "/dashboard/bookings/new", cta: "Nueva cita" },
  { q: "Un hueco libre en la agenda", a: "En la Agenda, los huecos libres salen con raya discontinua: tócalo y la cita nueva sale ya rellenada.", href: "/dashboard/calendar", cta: "Ver agenda" },
];

const OWNER: Topic[] = [
  { q: "Hablar tú con un cliente", a: "En {bot} → Conversaciones abre el chat y pausa a {bot} en esa conversación; contesta tú. Vuelve a activarla cuando acabes.", href: "/dashboard/whatsapp", cta: "Conversaciones" },
  { q: "Pedirle cambios al asistente", a: "En {bot} → Asistente escribe lo que quieras, por ejemplo «sube 2 € el precio de la primera visita». Te propone el cambio y no se aplica hasta que pulsas Confirmar.", href: "/dashboard/asistente", cta: "Asistente" },
  { q: "Horarios, vacaciones y equipo", a: "Gestión → Equipo: horario de cada uno, días libres y su acceso al panel.", href: "/dashboard/staff", cta: "Equipo" },
  { q: "Qué puede ver tu equipo", a: "Ajustes → Avisos y fidelidad: si ven todas las agendas, ingresos, teléfonos, si pueden crear citas o cambiar su horario.", href: "/dashboard/settings?tab=preferencias", cta: "Ajustes" },
  { q: "Cómo va el negocio", a: "Gestión → Negocio: facturado del mes, lo que {bot} ha recuperado, clientes nuevos y ausencias. Los lunes te llega el informe semanal si lo activas.", href: "/dashboard/negocio", cta: "Negocio" },
];

const BARBER: Topic[] = [
  { q: "Tu horario", a: "En tu cuenta → Mi horario ves tu semana y tus días libres. Si el dueño lo permite, los cambias tú.", href: "/dashboard/mi-horario", cta: "Mi horario" },
  { q: "Tu asistente", a: "En Asistente pregúntale «¿qué tengo hoy?» o «¿quién es mi siguiente cliente?». Solo consulta: no cambia nada.", href: "/dashboard/asistente", cta: "Asistente" },
];

/** Ayuda: lo esencial para el día a día, distinto para dueño y barbero. */
export default async function AyudaPage() {
  const { session, tenant } = await requireTenantContext();
  const botName = botNameOf(tenant);
  const role = session.role as Role;
  const isBarber = role === "barber";
  const extra = isBarber ? BARBER : OWNER;
  const Block = ({ title, items }: { title: string; items: Topic[] }) => (
    <section className="ay-block">
      <h2 className="ruby-card-title">{title}</h2>
      <div className="ay-list">
        {items.map((t) => (
          <details key={t.q} className="ay-item">
            <summary>{t.q.replaceAll("{bot}", botName)}<Icon name="chevronD" size={16} /></summary>
            <p>{t.a.replaceAll("{bot}", botName)}</p>
            {t.href && <Link href={t.href} className="ay-link">{t.cta} <Icon name="chevronR" size={14} /></Link>}
          </details>
        ))}
      </div>
    </section>
  );
  return (
    <div className="ruby-screen ay">
      <PageHead eyebrow="Ayuda" title="Cómo funciona" sub={isBarber ? "Lo que necesitas para tu día a día." : "Lo esencial para ti y tu equipo."} />
      <Block title="El día a día" items={DAY} />
      <Block title={isBarber ? "Lo tuyo" : "Gestión"} items={extra} />
      <section className="ay-contact">
        <strong>¿Algo no funciona o tienes una duda?</strong>
        <span>Escríbenos a hola@recepzia.com o llama al 611 43 91 61.</span>
      </section>
    </div>
  );
}
