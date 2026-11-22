// Política de privacidad pública — requisito de Meta para publicar la app
// de WhatsApp y buena práctica RGPD. Página estática, sin datos de sesión.
export const metadata = {
  title: "Política de privacidad · Recepzia",
  description: "Política de privacidad del servicio Recepzia (Ruby), recepcionista virtual por WhatsApp.",
};

const S: Record<string, React.CSSProperties> = {
  page: { maxWidth: 760, margin: "0 auto", padding: "48px 20px", fontFamily: "system-ui, -apple-system, sans-serif", lineHeight: 1.65, color: "#1f2937" },
  h1: { fontSize: 28, marginBottom: 4, color: "#16324F" },
  h2: { fontSize: 19, marginTop: 32, marginBottom: 8, color: "#16324F" },
  meta: { color: "#6b7280", fontSize: 14, marginBottom: 24 },
  p: { margin: "10px 0" },
  li: { margin: "6px 0" },
};

export default function PrivacidadPage() {
  return (
    <main style={S.page}>
      <h1 style={S.h1}>Política de privacidad</h1>
      <p style={S.meta}>Recepzia · Última actualización: 16 de julio de 2026</p>

      <p style={S.p}>
        Recepzia (&quot;Ruby&quot;) es un servicio de recepcionista virtual por WhatsApp para negocios de
        citas (peluquerías, barberías y similares), operado por <strong>Soluciones Internet S.L.</strong>{" "}
        (CIF B50736222, La Puebla de Alfindén, Zaragoza, España).
      </p>

      <h2 style={S.h2}>1. Responsable y encargado del tratamiento</h2>
      <p style={S.p}>
        Cuando escribes por WhatsApp al número de un negocio que usa Recepzia, el <strong>responsable</strong> del
        tratamiento de tus datos es ese negocio (tu peluquería o barbería). Soluciones Internet S.L. actúa
        como <strong>encargado del tratamiento</strong> (art. 28 RGPD), tratando los datos únicamente para
        prestar el servicio de gestión de citas en nombre del negocio.
      </p>

      <h2 style={S.h2}>2. Qué datos tratamos</h2>
      <ul>
        <li style={S.li}>Número de teléfono y nombre de perfil de WhatsApp.</li>
        <li style={S.li}>Contenido de los mensajes intercambiados con el asistente.</li>
        <li style={S.li}>Datos de la cita: servicio, profesional, fecha y hora.</li>
      </ul>

      <h2 style={S.h2}>3. Para qué los usamos</h2>
      <ul>
        <li style={S.li}>Gestionar reservas, cambios, cancelaciones y listas de espera.</li>
        <li style={S.li}>Enviar confirmaciones y recordatorios de tu cita.</li>
        <li style={S.li}>Atender tus consultas sobre horarios, precios y servicios del negocio.</li>
      </ul>
      <p style={S.p}>
        La base jurídica es la ejecución del servicio que tú mismo solicitas al escribir (art. 6.1.b RGPD).
        No usamos tus datos para publicidad ni los vendemos a terceros.
      </p>

      <h2 style={S.h2}>4. Asistente automatizado</h2>
      <p style={S.p}>
        Ruby es un asistente automatizado: las conversaciones las gestiona un sistema informático que puede
        apoyarse en modelos de inteligencia artificial para entender tus mensajes. Puedes pedir en cualquier
        momento ser atendido por una persona del negocio. No se toman decisiones automatizadas con efectos
        jurídicos sobre ti.
      </p>

      <h2 style={S.h2}>5. Destinatarios y encargados</h2>
      <p style={S.p}>
        La mensajería se transmite a través de la plataforma WhatsApp Business (Meta Platforms Ireland Ltd.),
        cuyo tratamiento se rige por sus propias condiciones. Los datos se alojan en servidores propios
        ubicados en la Unión Europea.
      </p>

      <h2 style={S.h2}>6. Conservación</h2>
      <p style={S.p}>
        Los datos se conservan mientras el negocio mantenga contratado el servicio y durante los plazos
        legales aplicables. El historial de conversación se conserva para dar continuidad a la atención.
      </p>

      <h2 style={S.h2}>7. Tus derechos</h2>
      <p style={S.p}>
        Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad
        escribiendo a <a href="mailto:hola@recepzia.com">hola@recepzia.com</a> o directamente al negocio en el
        que pediste cita. También puedes reclamar ante la Agencia Española de Protección de Datos
        (<a href="https://www.aepd.es" rel="noopener noreferrer">aepd.es</a>).
      </p>

      <h2 style={S.h2}>8. Cambios en esta política</h2>
      <p style={S.p}>
        Publicaremos aquí cualquier cambio en esta política. Contacto:{" "}
        <a href="mailto:hola@recepzia.com">hola@recepzia.com</a>.
      </p>
    </main>
  );
}
