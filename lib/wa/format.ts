/**
 * WhatsApp no entiende Markdown: la negrita es *así* (un asterisco) y la
 * cursiva _así_. Los modelos nuevos escriben **así** y "## Título", que en el
 * móvil del cliente salen como asteriscos sueltos o negritas que abarcan
 * varias líneas. Se normaliza justo antes de enviar/guardar.
 */
export function toWhatsAppFormat(text: string): string {
  return text
    .replace(/\*\*([^*\n]+?)\*\*/g, "*$1*")
    .replace(/(^|[^\w])__([^_\n]+?)__(?=[^\w]|$)/g, "$1_$2_")
    .replace(/^#{1,6}[ \t]+(.+?)[ \t]*#*[ \t]*$/gm, "*$1*");
}
