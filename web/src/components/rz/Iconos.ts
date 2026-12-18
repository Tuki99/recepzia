// Iconos de línea de la marca (trazo navy, punto oro). Se insertan con set:html.
export const icoChat = (s = 20, trazo = 'currentColor') =>
  `<svg viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true"><g fill="none" stroke="${trazo}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16 h40 a4 4 0 0 1 4 4 v18 a4 4 0 0 1 -4 4 H26 l-10 8 v-8 a4 4 0 0 1 -4 -4 V20 a4 4 0 0 1 4 -4 z"/></g><circle cx="32" cy="29" r="3.4" fill="#E3B23E"/></svg>`;

export const icoCampana = (s = 22) =>
  `<svg class="rz-campana" viewBox="0 0 240 210" width="${s}" height="${s}" aria-hidden="true"><rect x="100" y="26" width="40" height="18" rx="9" fill="currentColor"/><rect x="115" y="42" width="10" height="16" rx="5" fill="currentColor"/><path d="M58 122 A62 62 0 0 1 182 122" fill="none" stroke="#E3B23E" stroke-width="16" stroke-linecap="round"/><rect x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="currentColor" stroke-width="14"/></svg>`;
