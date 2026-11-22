"use client";

// Ruby — feedback global: toasts + diálogo de confirmación.
// Un único provider monta ambos (menos ruido en el layout). API:
//   const toast = useToast();   toast("Guardado", { kind: "success" });
//   const confirm = useConfirm(); if (await confirm({ title: "¿Borrar?" })) { ... }
import * as React from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui";
import { useFocusTrap } from "@/components/ui/useFocusTrap";

type ToastKind = "success" | "error" | "info" | "warning";
interface ToastItem {
  id: number;
  kind: ToastKind;
  title: string;
  desc?: string;
  action?: { label: string; onClick: () => void };
}
export interface ConfirmOpts {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

type ToastFn = (title: string, opts?: { kind?: ToastKind; desc?: string; action?: { label: string; onClick: () => void } }) => void;
type ConfirmFn = (opts: ConfirmOpts) => Promise<boolean>;

const ToastCtx = React.createContext<ToastFn>(() => {});
const ConfirmCtx = React.createContext<ConfirmFn>(async () => false);

export function useToast(): ToastFn {
  return React.useContext(ToastCtx);
}
export function useConfirm(): ConfirmFn {
  return React.useContext(ConfirmCtx);
}

const ICON_FOR: Record<ToastKind, string> = {
  success: "check",
  error: "x",
  info: "bell",
  warning: "bolt",
};

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = React.useState(false);
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = React.useState<{ opts: ConfirmOpts; resolve: (b: boolean) => void } | null>(null);
  const idRef = React.useRef(0);
  const modalRef = React.useRef<HTMLDivElement>(null);
  useFocusTrap(!!confirmState, modalRef);

  React.useEffect(() => setMounted(true), []);

  const dismiss = React.useCallback((id: number) => {
    setToasts((ts) => ts.filter((t) => t.id !== id));
  }, []);

  const toast = React.useCallback<ToastFn>((title, opts) => {
    const id = ++idRef.current;
    const item: ToastItem = { id, kind: opts?.kind || "success", title, desc: opts?.desc, action: opts?.action };
    setToasts((ts) => [...ts, item]);
    // Con acción («Deshacer») damos más margen antes de que desaparezca
    setTimeout(() => dismiss(id), opts?.action ? 8000 : 4200);
  }, [dismiss]);

  const confirm = React.useCallback<ConfirmFn>((opts) => {
    return new Promise<boolean>((resolve) => setConfirmState({ opts, resolve }));
  }, []);

  const closeConfirm = React.useCallback((result: boolean) => {
    setConfirmState((cur) => {
      cur?.resolve(result);
      return null;
    });
  }, []);

  React.useEffect(() => {
    if (!confirmState) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeConfirm(false);
      if (e.key === "Enter") closeConfirm(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmState, closeConfirm]);

  return (
    <ToastCtx.Provider value={toast}>
      <ConfirmCtx.Provider value={confirm}>
        {children}
        {mounted && createPortal(
          <div className="ruby-toasts" role="region" aria-label="Notificaciones">
            {toasts.map((t) => (
              <div key={t.id} className={`ruby-toast ruby-toast-${t.kind}`} role="status">
                <div className="ruby-toast-icon"><Icon name={ICON_FOR[t.kind]} size={15} stroke={2.4} /></div>
                <div className="ruby-toast-body">
                  <div className="ruby-toast-title">{t.title}</div>
                  {t.desc && <div className="ruby-toast-desc">{t.desc}</div>}
                </div>
                {t.action && (
                  <button className="ruby-toast-action" onClick={() => { t.action?.onClick(); dismiss(t.id); }}>
                    {t.action.label}
                  </button>
                )}
                <button className="ruby-toast-close" aria-label="Cerrar" onClick={() => dismiss(t.id)}>
                  <Icon name="x" size={13} stroke={2.4} />
                </button>
              </div>
            ))}
          </div>,
          document.body,
        )}
        {mounted && confirmState && createPortal(
          <div className="ruby-modal-overlay" onClick={() => closeConfirm(false)}>
            <div ref={modalRef} tabIndex={-1} className="ruby-modal" role="alertdialog" aria-modal="true" aria-labelledby="ruby-confirm-title" onClick={(e) => e.stopPropagation()}>
              <h3 id="ruby-confirm-title" className="ruby-modal-title">{confirmState.opts.title}</h3>
              {confirmState.opts.message && <p className="ruby-modal-msg">{confirmState.opts.message}</p>}
              <div className="ruby-modal-actions">
                <button className="ruby-btn ruby-btn-secondary" onClick={() => closeConfirm(false)}>
                  {confirmState.opts.cancelLabel || "Cancelar"}
                </button>
                <button
                  className={`ruby-btn ${confirmState.opts.danger ? "ruby-btn-danger" : "ruby-btn-primary"}`}
                  onClick={() => closeConfirm(true)}
                  autoFocus
                >
                  {confirmState.opts.confirmLabel || "Confirmar"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
      </ConfirmCtx.Provider>
    </ToastCtx.Provider>
  );
}
