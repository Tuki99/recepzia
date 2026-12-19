// Imagen al compartir (og:image, 1200×630) de cada página de sector, generada en la build con sharp.
// Marca + nombre de la asistente + oficio. Sin datos inventados: solo lo que se puede afirmar.
// Fuentes: instancias estáticas en web/fuentes/og/ (scripts/fuentes-og.mjs), porque Pango no lee woff2.
// Salida: dist/og/<slug>.png → https://recepzia.com/og/<slug>.png (Base.astro, prop ogImage).
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SECTORES, type Sector } from '../../data/sectores';
import { ASISTENTES } from '../../data/asistentes';

export function getStaticPaths() {
  return SECTORES.map((s) => ({ params: { clave: s.slug }, props: { s } }));
}

const W = 1200;
const H = 630;
const RAIZ = process.cwd(); // la build se lanza desde web/
const F = (f: string) => join(RAIZ, 'fuentes', 'og', f);
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

type Txt = { markup: string; fontfile: string; width?: number };
const texto = async ({ markup, fontfile, width }: Txt) =>
  sharp({ text: { text: markup, fontfile, rgba: true, dpi: 72, ...(width ? { width, wrap: 'word' as const } : {}) } }).png().toBuffer({ resolveWithObject: true });

// letter_spacing en Pango: milésimas de punto ×1024 / 1000 → se pasa en unidades de 1/1024 pt.
const archivo = (t: string, pt: number, color: string) =>
  `<span font_family="Archivo SemiBold" weight="800" stretch="semiexpanded" size="${pt}pt" letter_spacing="${Math.round(-0.03 * pt * 1024)}" foreground="${color}">${esc(t)}</span>`;
const fraunces = (t: string, pt: number, color: string) =>
  `<span font_family="Fraunces" style="italic" size="${pt}pt" foreground="${color}">${esc(t)}</span>`;
const hanken = (t: string, pt: number, color: string) =>
  `<span font_family="Hanken Grotesk" weight="700" size="${pt}pt" foreground="${color}">${esc(t)}</span>`;

// Campana del logotipo (mismas formas que Campana.astro) sobre un disco del color del sector.
const disco = (color: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="460" viewBox="0 0 520 520">
  <circle cx="260" cy="260" r="250" fill="${color}"/>
  <circle cx="260" cy="260" r="236" fill="none" stroke="#FCF8F0" stroke-opacity=".22" stroke-width="6"/>
  <g transform="translate(110 130) scale(1.25)">
    <rect x="100" y="26" width="40" height="18" rx="9" fill="#FCF8F0"/>
    <rect x="115" y="42" width="10" height="16" rx="5" fill="#FCF8F0"/>
    <path d="M58 122 A62 62 0 0 1 182 122" fill="none" stroke="#E3B23E" stroke-width="14" stroke-linecap="round"/>
    <rect x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="#FCF8F0" stroke-width="12"/>
  </g>
</svg>`;

export const GET: APIRoute = async ({ props }) => {
  const s = (props as { s: Sector }).s;
  const a = ASISTENTES[s.slug];
  const marca = await sharp(readFileSync(join(RAIZ, '..', 'brand', 'logos', 'wordmark-crema.svg'))).resize({ width: 230 }).png().toBuffer();
  const [nombre, linea, pie] = await Promise.all([
    texto({ markup: fraunces(`${a.nombre},`, 118, '#E3B23E'), fontfile: F('fraunces-italic-500.ttf') }),
    texto({ markup: archivo(`${a.el ? 'el' : 'la'} recepcionista con IA de tu ${a.etiqueta}`, 50, '#FCF8F0'), fontfile: F('archivo-800.ttf'), width: 600 }),
    texto({ markup: hanken('Por WhatsApp · 24/7 · 0 % de comisión', 26, '#D5DFE9'), fontfile: F('hanken-700.ttf') }),
  ]);
  const fondo = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect width="100%" height="100%" fill="#16324F"/>
    <rect x="0" y="${H - 14}" width="${W}" height="14" fill="#E3B23E"/>
  </svg>`;
  const yNombre = 150;
  const yLinea = yNombre + nombre.info.height + 6;
  const png = await sharp(Buffer.from(fondo))
    .composite([
      { input: Buffer.from(disco(a.color)), left: 712, top: 78 },
      { input: marca, left: 72, top: 64 },
      { input: nombre.data, left: 66, top: yNombre },
      { input: linea.data, left: 72, top: yLinea },
      { input: pie.data, left: 72, top: H - 96 },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
