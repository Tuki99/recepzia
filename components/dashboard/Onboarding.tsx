import Link from "next/link";
import { Icon } from "@/components/ui";
import type { OnboardingStep } from "@/lib/onboarding";

/** Tarjeta «Primeros pasos» de Hoy. Desaparece cuando todo lo del dueño está hecho. */
export default function Onboarding({ steps, botName = "Ruby" }: { steps: OnboardingStep[]; botName?: string }) {
  const ownerPending = steps.filter((s) => !s.done && !s.byRecepzia);
  if (ownerPending.length === 0) return null;
  const done = steps.filter((s) => s.done).length;
  const pct = Math.round((done / steps.length) * 100);
  return (
    <section className="ob" aria-label="Primeros pasos">
      <div className="ob-head">
        <div>
          <span className="hoy-k">Primeros pasos</span>
          <h2 className="ob-title">Deja todo listo para que {botName} trabaje</h2>
        </div>
        <span className="ob-count ruby-num">{done}/{steps.length}</span>
      </div>
      <div className="ob-bar" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label={`${done} de ${steps.length} pasos hechos`}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <ol className="ob-list">
        {steps.map((s) => (
          <li key={s.key} className={`ob-step ${s.done ? "is-done" : ""}`}>
            <span className="ob-check" aria-hidden="true">{s.done ? <Icon name="check" size={14} stroke={2.4} /> : null}</span>
            <span className="ob-copy">
              <span className="ob-step-t">{s.title}{s.byRecepzia && !s.done ? <span className="ob-tag">Recepzia</span> : null}</span>
              <span className="ob-step-d">{s.detail}</span>
            </span>
            {!s.done && s.href && (
              <Link href={s.href} className="ob-cta">{s.cta ?? "Hacer"} <Icon name="chevronR" size={14} /></Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
