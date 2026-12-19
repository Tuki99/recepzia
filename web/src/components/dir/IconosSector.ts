// Iconos de línea por sector, en el estilo de rz/Iconos.ts (trazo de 4, puntas redondas, punto oro).
const P: Record<string, { d: string; punto: [number, number, number?] }> = {
  barberia: { d: '<rect x="24" y="12" width="16" height="40" rx="8"/><path d="M24 24 L40 16 M24 36 L40 28 M24 48 L40 40"/>', punto: [32, 6] },
  peluqueria: { d: '<circle cx="18" cy="46" r="7"/><circle cx="46" cy="46" r="7"/><path d="M23 41 L44 10 M41 41 L20 10"/>', punto: [32, 26] },
  estetica: { d: '<rect x="14" y="30" width="36" height="22" rx="6"/><rect x="18" y="18" width="28" height="12" rx="3"/>', punto: [32, 41] },
  unas: { d: '<path d="M20 30 h24 v20 a4 4 0 0 1 -4 4 h-16 a4 4 0 0 1 -4 -4 z"/><rect x="26" y="10" width="12" height="20" rx="3"/>', punto: [32, 42] },
  'cejas-y-pestanas': { d: '<path d="M8 36 Q32 14 56 36 Q32 56 8 36 z"/><path d="M16 24 l-4 -6 M26 19 l-2 -7 M38 19 l2 -7 M48 24 l4 -6"/>', punto: [32, 36, 5] },
  tatuaje: { d: '<path d="M14 50 L40 24 L46 30 L20 56 z M40 24 L48 16 a4 4 0 0 1 6 6 L46 30"/>', punto: [50, 50] },
  taller: { d: '<path d="M42 10 a12 12 0 0 0 -10 17 L12 47 a4 4 0 0 0 6 6 L38 33 a12 12 0 0 0 17 -10 l-7 5 -6 -2 -2 -6 z"/>', punto: [48, 48] },
  veterinaria: { d: '<ellipse cx="32" cy="42" rx="11" ry="9"/><circle cx="15" cy="28" r="5"/><circle cx="25" cy="17" r="5"/><circle cx="39" cy="17" r="5"/><circle cx="49" cy="28" r="5"/>', punto: [32, 42] },
  'peluqueria-canina': { d: '<rect x="10" y="18" width="44" height="13" rx="4"/><path d="M16 31 v15 M24 31 v15 M32 31 v15 M40 31 v15 M48 31 v15"/>', punto: [32, 24.5] },
  fisioterapia: { d: '<circle cx="32" cy="32" r="17"/><path d="M32 7 v5 M32 52 v5 M7 32 h5 M52 32 h5 M14 14 l4 4 M46 46 l4 4 M50 14 l-4 4 M18 46 l-4 4"/>', punto: [32, 32] },
  podologia: { d: '<path d="M26 56 c-8 0 -10 -10 -8 -20 c2 -9 6 -14 12 -14 c6 0 8 6 7 13 c-1 7 -3 9 -3 13 c0 5 -2 8 -8 8 z"/><circle cx="37" cy="12" r="4"/><circle cx="46" cy="16" r="3"/><circle cx="51" cy="24" r="2.5"/>', punto: [27, 40] },
  'clinica-dental': { d: '<path d="M20 12 c-8 0 -10 8 -8 16 c2 8 4 12 5 20 c1 6 7 6 8 0 l2 -8 c1 -3 5 -3 6 0 l2 8 c1 6 7 6 8 0 c1 -8 3 -12 5 -20 c2 -8 0 -16 -8 -16 c-4 0 -6 2 -10 2 c-4 0 -6 -2 -10 -2 z"/>', punto: [24, 22] },
  clinica: { d: '<rect x="14" y="12" width="36" height="44" rx="5"/><path d="M24 12 v-4 h16 v4 M32 26 v16 M24 34 h16"/>', punto: [44, 50] },
};

export const icoSector = (slug: string, s = 40, trazo = 'currentColor') => {
  const i = P[slug] ?? P.clinica;
  const [cx, cy, r = 3.6] = i.punto;
  return `<svg class="dx-ico" viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true"><g fill="none" stroke="${trazo}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${i.d}</g><circle cx="${cx}" cy="${cy}" r="${r}" fill="#E3B23E"/></svg>`;
};
