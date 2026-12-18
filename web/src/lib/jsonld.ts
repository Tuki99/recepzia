// Ayudas para construir bloques JSON-LD de página (se pasan a Base como strings).
import { SITE, ORG_ID, APP_ID } from './seo';

export const faqJsonLd = (items: { q: string; a: string }[]) =>
  JSON.stringify({
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  });

export const migasJsonLd = (migas: { nombre: string; path: string }[]) =>
  JSON.stringify({
    '@type': 'BreadcrumbList',
    itemListElement: migas.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: m.nombre, item: `${SITE}${m.path === '/' ? '/' : m.path}` })),
  });

export const paginaJsonLd = (o: { tipo?: string; path: string; nombre: string; descripcion: string; sobre?: string }) =>
  JSON.stringify({
    '@type': o.tipo ?? 'WebPage',
    '@id': `${SITE}${o.path}#webpage`,
    url: `${SITE}${o.path === '/' ? '/' : o.path}`,
    name: o.nombre,
    description: o.descripcion,
    inLanguage: 'es-ES',
    isPartOf: { '@id': `${SITE}/#website` },
    publisher: { '@id': ORG_ID },
    ...(o.sobre ? { about: { '@id': APP_ID } } : {}),
  });
