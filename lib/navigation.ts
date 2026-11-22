/**
 * Destino de post-login: solo paths internos. Las barras invertidas se
 * normalizan como barras por el parser de URLs de navegadores, de modo que
 * `/\\evil.example` equivale a un redirect protocol-relative externo.
 */
export function safeInternalPath(next: string, fallback = "/dashboard"): string {
  if (
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\") ||
    next.includes(":") ||
    /[\r\n\0]/.test(next)
  ) {
    return fallback;
  }
  return next;
}
