// Composición y saneado del HTML de los emails de outreach.
import sanitizeHtml from "sanitize-html";

/** Sanea el HTML del editor: solo etiquetas/atributos seguros para email. */
export function sanitizeEmailHtml(html: string): string {
  return sanitizeHtml(html || "", {
    allowedTags: [
      "p", "br", "b", "strong", "i", "em", "u", "s", "a", "ul", "ol", "li",
      "span", "div", "h1", "h2", "h3", "h4", "blockquote", "hr", "img",
      "table", "thead", "tbody", "tr", "td", "th",
    ],
    allowedAttributes: {
      a: ["href", "title", "target", "rel", "style"],
      img: ["src", "alt", "width", "height", "style"],
      "*": ["style"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https", "data"] },
    transformTags: {
      a: (tagName, attribs) => ({
        tagName: "a",
        attribs: { ...attribs, target: "_blank", rel: "noopener noreferrer" },
      }),
    },
  });
}

/**
 * Envuelve cuerpo + firma en una plantilla HTML simple y robusta para email.
 * Con `optOut` (por defecto) añade un pie de baja (RGPD + anti-spam).
 */
export function wrapEmailHtml(bodyHtml: string, signatureHtml = "", optOut = true): string {
  const sig = signatureHtml.trim()
    ? `<div style="margin-top:22px;padding-top:4px">${signatureHtml}</div>`
    : "";
  const foot = optOut
    ? `<div style="margin-top:20px;padding-top:10px;border-top:1px solid #e5e7eb;` +
      `font-size:11px;line-height:1.5;color:#8a93a0">` +
      `Si no deseas recibir más correos, responde <strong>BAJA</strong> a este mensaje y no te volveremos a escribir.` +
      `</div>`
    : "";
  return (
    `<!doctype html><html lang="es"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1"></head>` +
    `<body style="margin:0;padding:0;background:#ffffff">` +
    `<div style="max-width:600px;margin:0 auto;padding:12px 6px;font-family:Arial,Helvetica,sans-serif;` +
    `font-size:15px;line-height:1.55;color:#16324F;word-break:break-word">` +
    `${bodyHtml}${sig}${foot}` +
    `</div></body></html>`
  );
}
