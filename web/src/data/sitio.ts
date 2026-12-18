// Datos comunes de la web: contacto, demo, planes y empresa.
// Si cambia un precio, cámbialo SOLO aquí (lo usan precios, sectores, FAQ y JSON-LD).

export const CONTACTO = {
  email: 'hola@recepzia.com',
  telVentas: '+34611439161',
  telVentasTxt: '611 43 91 61',
  horario: 'L-V 9:00-19:00',
  instagram: 'https://www.instagram.com/recepzia',
};

// Bot de prueba (hoy es el de Wolf Barbershop y se presenta como Recepzia).
export const DEMO = {
  tel: '34632275202',
  txt: '632 27 52 02',
  mensaje: 'Hola, ¿tenéis hueco mañana por la tarde?',
};
export const waDemo = (mensaje = DEMO.mensaje) =>
  `https://wa.me/${DEMO.tel}?text=${encodeURIComponent(mensaje)}`;
export const waVentas = (mensaje = 'Hola, me interesa Recepzia para mi negocio.') =>
  `https://wa.me/${CONTACTO.telVentas.replace('+', '')}?text=${encodeURIComponent(mensaje)}`;

export const EMPRESA = {
  producto: 'Recepzia',
  marca: 'Solunet Studio',
  razonSocial: 'Soluciones Internet S.L.',
  cif: 'B50736222',
  desde: 1997,
  sede: 'La Puebla de Alfindén (Zaragoza)',
  web: 'https://www.solunet.es',
};

export type PlanId = 'solo' | 'equipo' | 'salud' | 'dental';
export interface Plan {
  id: PlanId;
  nombre: string;
  precio: number; // €/mes sin IVA
  alta: number; // € sin IVA, pago único
  para: string;
  profesionales: string;
  conversaciones: number; // conversaciones con IA al mes incluidas
  incluye: string[];
  destacado?: boolean;
}

const BASE = [
  'Recepcionista con IA en tu WhatsApp',
  'Agenda por profesional y panel de reservas',
  'Lista de espera que rellena los huecos cancelados',
  'Aviso de IA y opción de hablar con una persona',
];

export const PLANES: Plan[] = [
  {
    id: 'solo', nombre: 'Solo', precio: 39, alta: 0,
    para: 'Profesionales por su cuenta', profesionales: '1 o 2 profesionales', conversaciones: 150,
    incluye: [...BASE],
  },
  {
    id: 'equipo', nombre: 'Equipo', precio: 69, alta: 0, destacado: true,
    para: 'Salones, barberías y estudios', profesionales: 'Hasta 6 profesionales', conversaciones: 500,
    incluye: [...BASE, 'Métricas de tu negocio'],
  },
  {
    id: 'salud', nombre: 'Salud', precio: 89, alta: 149,
    para: 'Fisioterapia, podología y consultas', profesionales: 'Hasta 6 profesionales', conversaciones: 800,
    incluye: [...BASE, 'Métricas de tu negocio', 'Anexo de datos de salud y evaluación de impacto preparados'],
  },
  {
    id: 'dental', nombre: 'Dental', precio: 119, alta: 149,
    para: 'Clínicas dentales', profesionales: 'Hasta 6 profesionales', conversaciones: 800,
    incluye: [...BASE, 'Métricas de tu negocio', 'Anexo de datos de salud y evaluación de impacto preparados'],
  },
];
export const plan = (id: PlanId) => PLANES.find((p) => p.id === id)!;

export const CONDICIONES = {
  exceso: 0.15, // € por conversación por encima del cupo
  garantiaDias: 30,
  migracion: 99,
  fundadores: { plazas: 10, plan: 'equipo' as PlanId, precio: 49 },
  iva: 21,
};

export const eur = (n: number) =>
  n.toLocaleString('es-ES', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }) + ' €';
