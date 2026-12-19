// Precio con IVA, calculado SIEMPRE desde sitio.ts (CONDICIONES.iva). Redondeo a céntimos.
import { CONDICIONES, eur } from '../data/sitio';
export const conIva = (n: number) => Math.round(n * (100 + CONDICIONES.iva)) / 100;
export const eurIva = (n: number) => eur(conIva(n));
