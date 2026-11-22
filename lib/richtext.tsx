// Ruby — render seguro de texto de IA (markdown simple + negrita de WhatsApp).
// Sin dangerouslySetInnerHTML: todo son elementos React. El caso que lo motivó:
// el chat del asistente solo parseaba *negrita* (1 asterisco) y los LLM emiten
// markdown (**negrita**, ## títulos, listas) → el dueño veía los símbolos.
import React from "react";

export type InlineToken = { t: "text" | "b" | "i" | "c"; v: string };

/** Tokeniza una línea: **negrita**, *negrita-WA*, _cursiva_, `código`. Pura y testeable. */
export function tokenizeLine(line: string): InlineToken[] {
  const out: InlineToken[] = [];
  // Orden importa: ** antes que * para no partir la negrita markdown.
  const rx = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|_[^_]+_|`[^`]+`)/g;
  let last = 0;
  for (const m of line.matchAll(rx)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ t: "text", v: line.slice(last, idx) });
    const tok = m[0];
    if (tok.startsWith("**")) out.push({ t: "b", v: tok.slice(2, -2) });
    else if (tok.startsWith("`")) out.push({ t: "c", v: tok.slice(1, -1) });
    else if (tok.startsWith("_")) out.push({ t: "i", v: tok.slice(1, -1) });
    else out.push({ t: "b", v: tok.slice(1, -1) }); // *negrita* estilo WhatsApp
    last = idx + tok.length;
  }
  if (last < line.length) out.push({ t: "text", v: line.slice(last) });
  return out;
}

export type LineKind = { kind: "h" | "li" | "p"; content: string };

/** Clasifica una línea: título (#..), viñeta (-/•/*␣) o párrafo. Pura y testeable. */
export function classifyLine(line: string): LineKind {
  const h = line.match(/^#{1,4}\s+(.*)$/);
  if (h) return { kind: "h", content: h[1] };
  const li = line.match(/^\s*(?:[-•]|\*)\s+(.*)$/);
  if (li) return { kind: "li", content: li[1] };
  return { kind: "p", content: line };
}

function inline(tokens: InlineToken[]): React.ReactNode[] {
  return tokens.map((tok, i) => {
    if (tok.t === "b") return <b key={i}>{tok.v}</b>;
    if (tok.t === "i") return <i key={i}>{tok.v}</i>;
    if (tok.t === "c")
      return (
        <code key={i} style={{ background: "var(--bg-2, rgba(127,127,127,.12))", borderRadius: 4, padding: "0 4px", fontSize: "0.92em" }}>
          {tok.v}
        </code>
      );
    return <React.Fragment key={i}>{tok.v}</React.Fragment>;
  });
}

/** Render de un texto multi-línea de IA como elementos React. */
export function renderRichText(body: string): React.ReactNode {
  return body.split("\n").map((line, i) => {
    const { kind, content } = classifyLine(line);
    const parts = inline(tokenizeLine(content));
    if (kind === "h")
      return (
        <span key={i} style={{ display: "block", fontWeight: 700, marginTop: i > 0 ? 6 : 0 }}>
          {parts}
        </span>
      );
    if (kind === "li")
      return (
        <span key={i} style={{ display: "flex", gap: 6 }}>
          <span aria-hidden style={{ flex: "none" }}>•</span>
          <span>{parts}</span>
        </span>
      );
    return (
      <span key={i} style={{ display: "block", minHeight: line.trim() ? undefined : 6 }}>
        {parts}
      </span>
    );
  });
}
