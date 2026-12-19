import { requireAdmin } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { PageHead } from "@/components/ui";
import ChangePasswordForm from "@/components/settings/ChangePasswordForm";
import SignatureForm from "@/components/settings/SignatureForm";
import SystemSettingsPanel, { type SettingView } from "@/components/admin/SystemSettingsPanel";
import { settingStatus } from "@/lib/settings";

const PROVIDER_OPTS = [
  { value: "anthropic", label: "Anthropic (Claude)" },
  { value: "openai", label: "OpenAI" },
  { value: "ollama", label: "Ollama (local)" },
];

async function buildSettings(): Promise<SettingView[]> {
  const defs: Omit<SettingView, "source" | "hint">[] = [
    { key: "ai.bot.provider", label: "Proveedor del bot WhatsApp", options: PROVIDER_OPTS },
    { key: "ai.bot.model", label: "Modelo del bot", placeholder: "claude-haiku-4-5-20251001" },
    { key: "ai.bot.testModel", label: "Modelo del bot en prueba", placeholder: "claude-haiku-5-5" },
    { key: "ai.bot.effort", label: "Esfuerzo del bot en modelos nuevos (low / medium / high)", placeholder: "medium" },
    { key: "ai.bot.testTenants", label: "Negocios que prueban ese modelo (slugs, separados por comas)", placeholder: "barberia-demo" },
    { key: "ai.assistant.provider", label: "Proveedor del asistente", options: PROVIDER_OPTS },
    { key: "ai.assistant.model", label: "Modelo del asistente", placeholder: "claude-haiku-4-5" },
    { key: "ai.bot.dailyLimit", label: "Límite diario global (runs IA/día por negocio)", placeholder: "200" },
    { key: "ai.transcribe.model", label: "Modelo para transcribir notas de voz (necesita la clave OpenAI)", placeholder: "gpt-4o-mini-transcribe" },
    { key: "billing.trialDays", label: "Días de prueba para negocios nuevos", placeholder: "14" },
    { key: "demo.hubTenant", label: "Negocio con el número de la demo (slug; vacío = demo por sector apagada)", placeholder: "recepzia-demo" },
    { key: "ai.cost.inputPerMTok", label: "Precio IA: entrada ($ por millón de tokens, para estimar el coste)", placeholder: "consulta la tarifa del modelo" },
    { key: "ai.cost.outputPerMTok", label: "Precio IA: salida ($ por millón de tokens)", placeholder: "consulta la tarifa del modelo" },
    { key: "ai.cost.cachePerMTok", label: "Precio IA: lectura de caché ($ por millón de tokens)", placeholder: "consulta la tarifa del modelo" },
    { key: "wa.cost.utility", label: "Precio WhatsApp: plantilla de utilidad ($ por mensaje, España)", placeholder: "0.02 (tarifa de Meta, 2026)" },
    { key: "wa.cost.marketing", label: "Precio WhatsApp: plantilla de marketing ($ por mensaje, España)", placeholder: "0.0707 (tarifa de Meta, 2026)" },
    { key: "ai.key.anthropic", label: "Clave Anthropic", secret: true },
    { key: "ai.key.openai", label: "Clave OpenAI", secret: true },
    { key: "smtp.host", label: "Servidor (host)", placeholder: "mail.privateemail.com" },
    { key: "smtp.port", label: "Puerto", placeholder: "465" },
    { key: "smtp.user", label: "Usuario (buzón)", placeholder: "hola@recepzia.com" },
    { key: "smtp.pass", label: "Contraseña del buzón", secret: true },
    { key: "smtp.from", label: "Remitente (From)", placeholder: "hola@recepzia.com" },
    { key: "telegram.token", label: "Token del bot (@BotFather)", secret: true },
  ];
  return Promise.all(defs.map(async (d) => ({ ...d, ...(await settingStatus(d.key)) })));
}

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireAdmin();
  const user = await prisma.user.findUnique({ where: { id: session.sub } });
  const settings = await buildSettings();

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Orquestador"
        title="Ajustes"
        sub="Parámetros del sistema, claves y tu cuenta"
      />
      <SystemSettingsPanel
        settings={settings}
        cuenta={
          <>
            <SignatureForm
              initial={{
                signatureHtml: user?.signatureHtml || "",
                senderName: user?.senderName || session.name || "",
                senderRole: user?.senderRole || "",
                replyTo: user?.replyTo || "",
                email: session.email || "",
              }}
            />
            <ChangePasswordForm />
          </>
        }
      />
    </div>
  );
}
