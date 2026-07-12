"use client";

// Ruby — editor de texto enriquecido sencillo (estilo Gmail) sobre contentEditable.
// Sin dependencias externas. Emite HTML por onChange. El contenido inicial se fija
// al montar; para recargarlo desde fuera (p. ej. regenerar copy) cambia su `key`.
import * as React from "react";

interface Props {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  ariaLabel?: string;
}

function exec(cmd: string, arg?: string) {
  try { document.execCommand(cmd, false, arg); } catch { /* noop */ }
}

export default function RichEditor({ value, onChange, placeholder, minHeight = 180, ariaLabel }: Props) {
  const ref = React.useRef<HTMLDivElement>(null);

  // Inicializa el contenido una sola vez (no en cada render: movería el cursor).
  React.useEffect(() => {
    const el = ref.current;
    if (el && el.innerHTML !== (value || "")) el.innerHTML = value || "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sync = React.useCallback(() => {
    if (ref.current) onChange(ref.current.innerHTML);
  }, [onChange]);

  const run = (c: string, arg?: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    ref.current?.focus();
    exec(c, arg);
    sync();
  };

  const addLink = (e: React.MouseEvent) => {
    e.preventDefault();
    const url = window.prompt("Dirección del enlace:", "https://");
    if (url) { ref.current?.focus(); exec("createLink", url); sync(); }
  };

  return (
    <div className="ruby-rte">
      <div className="ruby-rte-bar" role="toolbar" aria-label="Formato de texto">
        <button type="button" className="ruby-rte-btn" title="Negrita" aria-label="Negrita" onMouseDown={run("bold")}><b>B</b></button>
        <button type="button" className="ruby-rte-btn" title="Cursiva" aria-label="Cursiva" onMouseDown={run("italic")}><i>I</i></button>
        <button type="button" className="ruby-rte-btn" title="Subrayado" aria-label="Subrayado" onMouseDown={run("underline")}><u>U</u></button>
        <span className="ruby-rte-sep" aria-hidden="true" />
        <button type="button" className="ruby-rte-btn" title="Lista con viñetas" aria-label="Lista con viñetas" onMouseDown={run("insertUnorderedList")}>•</button>
        <button type="button" className="ruby-rte-btn" title="Lista numerada" aria-label="Lista numerada" onMouseDown={run("insertOrderedList")}>1.</button>
        <span className="ruby-rte-sep" aria-hidden="true" />
        <button type="button" className="ruby-rte-btn" title="Insertar enlace" aria-label="Insertar enlace" onMouseDown={addLink}>🔗</button>
      </div>
      <div
        ref={ref}
        className="ruby-rte-area"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel || "Editor de texto"}
        data-placeholder={placeholder || ""}
        style={{ minHeight }}
        onInput={sync}
        onBlur={sync}
      />
    </div>
  );
}
