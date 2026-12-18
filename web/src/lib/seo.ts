// Datos estructurados comunes (schema.org) con @id, para que Google enlace
// Organización → Web → Aplicación en todas las páginas.
export const SITE = 'https://recepzia.com';
export const ORG_ID = `${SITE}/#organization`;
export const WEBSITE_ID = `${SITE}/#website`;
export const APP_ID = `${SITE}/#app`;

export const organization = {
  '@type': 'Organization',
  '@id': ORG_ID,
  name: 'Recepzia',
  url: `${SITE}/`,
  logo: { '@type': 'ImageObject', url: `${SITE}/assets/brand/favicon-512.png`, width: 512, height: 512 },
  description:
    'Recepcionista virtual con IA para negocios de citas: atiende tu WhatsApp, agenda citas y llena los huecos cancelados.',
  email: 'hola@recepzia.com',
  telephone: '+34611439161',
  sameAs: ['https://www.instagram.com/recepzia'],
  parentOrganization: { '@type': 'Organization', name: 'Soluciones Internet S.L.', legalName: 'Soluciones Internet S.L.', taxID: 'B50736222' },
  contactPoint: {
    '@type': 'ContactPoint',
    email: 'hola@recepzia.com',
    telephone: '+34611439161',
    contactType: 'sales',
    areaServed: 'ES',
    availableLanguage: 'Spanish',
  },
};

export const website = {
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  name: 'Recepzia',
  url: `${SITE}/`,
  inLanguage: 'es-ES',
  publisher: { '@id': ORG_ID },
};

// Sin «offers» hasta que la web publique los precios definitivos.
export const app = {
  '@type': 'SoftwareApplication',
  '@id': APP_ID,
  name: 'Recepzia',
  applicationCategory: 'BusinessApplication',
  applicationSubCategory: 'Recepcionista virtual con IA',
  operatingSystem: 'Web, WhatsApp',
  inLanguage: 'es-ES',
  url: `${SITE}/`,
  description:
    'Recepcionista virtual con IA que atiende el WhatsApp de tu negocio, agenda las citas y ofrece los huecos cancelados a tu lista de espera.',
  publisher: { '@id': ORG_ID },
};

type Json = any;
const isRecepzia = (o: Json) =>
  o && typeof o === 'object' && o['@type'] === 'Organization' && o.name === 'Recepzia';

// Sustituye cualquier Organization «Recepzia» repetida por una referencia @id.
function refOrg(o: Json): Json {
  if (Array.isArray(o)) return o.map(refOrg);
  if (o && typeof o === 'object') {
    if (isRecepzia(o)) return { '@id': ORG_ID };
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, refOrg(v)]));
  }
  return o;
}

/** Un único bloque JSON-LD por página: organización, web, (app) y lo propio de la página. */
export function buildGraph(pageBlocks: string[], opts: { app?: boolean } = {}): string {
  const graph: Json[] = [organization, website];
  if (opts.app) graph.push(app);
  for (const raw of pageBlocks) {
    const d = JSON.parse(raw);
    for (const item of d['@graph'] ?? [d]) {
      const { '@context': _ctx, ...rest } = item;
      if (isRecepzia(rest) || rest['@type'] === 'WebSite') continue; // ya están en el grafo común
      graph.push(refOrg(rest));
    }
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
}
