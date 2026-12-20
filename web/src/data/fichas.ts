// Web final, fase 2 (dic-2026): lo propio de cada página de sector.
// - gancho: el titular (H1) con el dolor del oficio; el remate va en Fraunces cursiva.
// - escena: el chat del mostrador del héroe y el ticket de la cita. Ejemplos inventados,
//   sin clientes reales: nombres de pila genéricos. La asistente se presenta como IA.
//   El recordatorio sale 24 h antes de la cita (lo que se puede afirmar).
// - huecos / espera: frases de «Lo que hace» con el vocabulario del oficio.
// Nada de tiempos de respuesta («en segundos», «al momento»): están sin medir.
import type { Mensaje } from './sectores';

export interface MensajeH extends Mensaje { h: string }
export interface Ficha {
  gancho: { t: string; it: string };
  cliente: string;   // «el cliente», «la clienta», «el paciente»… (sujeto de las frases)
  escena: {
    chat: MensajeH[];
    cita: { cuando: string; servicio: string; con: string; recordatorio: string; reservada: string };
  };
  huecos: string;    // «Busca huecos reales…»
  espera: string;    // «Lista de espera…»
}

const c = (txt: string, h: string): MensajeH => ({ de: 'cliente', txt, h });
const r = (txt: string, h: string): MensajeH => ({ de: 'recepcion', txt, h });

export const FICHAS: Record<string, Ficha> = {
  barberia: {
    gancho: { t: 'Mientras cortas, tu WhatsApp pierde clientes.', it: 'Ruby no.' },
    cliente: 'el cliente',
    escena: {
      chat: [
        c('Buenas, ¿tenéis hueco el sábado por la mañana con Marco? Degradado y barba', '23:14'),
        r('¡Buenas! Soy Ruby, la recepcionista con IA de la barbería. Con Marco tengo el sábado a las 10:30 o a las 12:00. ¿Cuál te va?', '23:14'),
        c('A las 10:30', '23:15'),
        r('Hecho: sábado a las 10:30, degradado y barba con Marco. El viernes te mando un recordatorio.', '23:15'),
      ],
      cita: { cuando: 'Sábado · 10:30', servicio: 'Degradado y barba', con: 'Con Marco', recordatorio: 'Recordatorio: viernes, 10:30', reservada: '23:15' },
    },
    huecos: 'Mira la agenda de cada barbero y reserva con el que pide el cliente, no en el primer sillón libre.',
    espera: 'Si se cae un corte del sábado, ofrece el hueco a quien estaba esperando ese día.',
  },
  peluqueria: {
    gancho: { t: 'Con las manos en el tinte no se contesta el WhatsApp.', it: 'Gala contesta por ti.' },
    cliente: 'la clienta',
    escena: {
      chat: [
        c('Hola, quería color y corte el jueves por la tarde', '21:52'),
        r('¡Hola! Soy Gala, la recepcionista con IA de la peluquería. Color y corte son unas dos horas: con Lucía tengo el jueves a las 16:30. ¿Te la guardo?', '21:52'),
        c('Sí, porfa', '21:53'),
        r('Reservado: jueves a las 16:30, color y corte con Lucía. El miércoles te llega el recordatorio.', '21:53'),
      ],
      cita: { cuando: 'Jueves · 16:30', servicio: 'Color y corte', con: 'Con Lucía', recordatorio: 'Recordatorio: miércoles, 16:30', reservada: '21:53' },
    },
    huecos: 'Sabe cuánto dura cada servicio y solo ofrece huecos donde cabe entero, con la estilista que pide la clienta.',
    espera: 'Unas mechas canceladas son dos horas libres: las ofrece a tu lista de espera.',
  },
  estetica: {
    gancho: { t: 'En cabina no se coge el móvil.', it: 'Vera sí.' },
    cliente: 'la clienta',
    escena: {
      chat: [
        c('¿Cuánto dura la limpieza facial? ¿Tenéis el viernes?', '22:40'),
        r('¡Hola! Soy Vera, la recepcionista con IA del centro. La limpieza facial dura una hora. El viernes tengo con Carmen a las 11:00 o a las 17:30.', '22:40'),
        c('A las 17:30', '22:41'),
        r('Hecho: viernes a las 17:30, limpieza facial con Carmen. El jueves te lo recuerdo.', '22:41'),
      ],
      cita: { cuando: 'Viernes · 17:30', servicio: 'Limpieza facial', con: 'Con Carmen', recordatorio: 'Recordatorio: jueves, 17:30', reservada: '22:41' },
    },
    huecos: 'Explica tus tratamientos con la información que tú le das y reserva cada uno en un hueco donde cabe.',
    espera: 'Un tratamiento largo cancelado deja un hueco grande: lo ofrece a quien estaba esperando.',
  },
  unas: {
    gancho: { t: 'Con el pincel en la mano no se teclea.', it: 'Mila teclea por ti.' },
    cliente: 'la clienta',
    escena: {
      chat: [
        c('Hola! ¿Me hacéis relleno de gel el martes?', '20:05'),
        r('¡Hola! Soy Mila, la recepcionista con IA del salón. El relleno lleva una hora: el martes tengo con Nadia a las 12:00 o a las 18:00.', '20:05'),
        c('A las 18:00, gracias', '20:06'),
        r('Apuntado: martes a las 18:00, relleno de gel con Nadia. El lunes te escribo para recordártelo.', '20:06'),
      ],
      cita: { cuando: 'Martes · 18:00', servicio: 'Relleno de gel', con: 'Con Nadia', recordatorio: 'Recordatorio: lunes, 18:00', reservada: '20:06' },
    },
    huecos: 'Semipermanente, gel o relleno: cada servicio ocupa su tiempo real en la agenda de cada manicurista.',
    espera: 'Si una clienta fija cancela, ofrece el hueco a otra de tu lista de espera.',
  },
  'cejas-y-pestanas': {
    gancho: { t: 'Dos horas de extensiones. Ni un mensaje contestado.', it: 'Hasta que llega Lara.' },
    cliente: 'la clienta',
    escena: {
      chat: [
        c('¿Tenéis hueco para lifting de pestañas esta semana?', '23:30'),
        r('¡Hola! Soy Lara, la recepcionista con IA del estudio. Con Irene tengo el miércoles a las 17:00; son unos 60 minutos. ¿Te lo reservo?', '23:30'),
        c('¡Sí!', '23:31'),
        r('Reservado: miércoles a las 17:00, lifting de pestañas con Irene. El martes te llega el recordatorio.', '23:31'),
      ],
      cita: { cuando: 'Miércoles · 17:00', servicio: 'Lifting de pestañas', con: 'Con Irene', recordatorio: 'Recordatorio: martes, 17:00', reservada: '23:31' },
    },
    huecos: 'Lifting, extensiones o diseño de cejas: reserva cada uno con su duración y encaja los retoques en su plazo.',
    espera: 'Una cancelación de última hora se ofrece a tu lista de espera antes de que el hueco se pierda.',
  },
  tatuaje: {
    gancho: { t: 'Tú tatúas.', it: 'Kira contesta.' },
    cliente: 'el cliente',
    escena: {
      chat: [
        c('Hola, ¿tenéis hueco con Sara para un tatuaje pequeño?', '00:12'),
        r('¡Hola! Soy Kira, la recepcionista con IA del estudio. Con Sara tengo sesión pequeña el miércoles a las 12:00. ¿Te la reservo?', '00:12'),
        c('Vale, sí', '00:13'),
        r('Reservada: miércoles a las 12:00 con Sara. Si quieres, deja aquí tu idea y se la paso. El martes te lo recuerdo.', '00:13'),
      ],
      cita: { cuando: 'Miércoles · 12:00', servicio: 'Tatuaje pequeño', con: 'Con Sara', recordatorio: 'Recordatorio: martes, 12:00', reservada: '00:13' },
    },
    huecos: 'Cada artista tiene su agenda: reserva la sesión con quien pide el cliente y en un hueco donde cabe.',
    espera: 'Una sesión cancelada son horas libres: las ofrece a tu lista de espera.',
  },
  taller: {
    gancho: { t: 'Bajo un coche no se coge el móvil.', it: 'Toni sí.' },
    cliente: 'el cliente',
    escena: {
      chat: [
        c('Buenas, ¿cuándo puedo llevar el coche a cambiar el aceite?', '07:48'),
        r('¡Buenas! Soy Toni, el recepcionista con IA del taller. Con Javi tengo el lunes a las 9:00 o el martes a las 15:30. ¿Cuál te va?', '07:48'),
        c('El lunes a las 9', '07:49'),
        r('Hecho: lunes a las 9:00, cambio de aceite con Javi. El domingo te mando el recordatorio.', '07:49'),
      ],
      cita: { cuando: 'Lunes · 9:00', servicio: 'Cambio de aceite', con: 'Con Javi', recordatorio: 'Recordatorio: domingo, 9:00', reservada: '07:49' },
    },
    huecos: 'Una revisión no dura lo que un cambio de aceite: cada servicio va a su hueco, con el mecánico que toca.',
    espera: 'Si un coche no va a venir, ofrece el hueco a quien estaba esperando.',
  },
  veterinaria: {
    gancho: { t: 'En plena consulta suena el WhatsApp.', it: 'Luna lo atiende.' },
    cliente: 'la familia',
    escena: {
      chat: [
        c('Hola, quería cita para vacunar a Coco', '21:15'),
        r('¡Hola! Soy Luna, la recepcionista con IA de la clínica. Para vacunación tengo con Elena el jueves a las 10:30 o a las 17:00. ¿Cuál os va mejor?', '21:15'),
        c('El jueves a las 17:00', '21:16'),
        r('Reservado: jueves a las 17:00, vacunación de Coco con Elena. El miércoles os lo recuerdo.', '21:16'),
      ],
      cita: { cuando: 'Jueves · 17:00', servicio: 'Vacunación de Coco', con: 'Con Elena', recordatorio: 'Recordatorio: miércoles, 17:00', reservada: '21:16' },
    },
    huecos: 'Consultas, vacunas y revisiones en la agenda de cada veterinario, con el nombre del animal en la cita.',
    espera: 'Si una familia cancela, ofrece el hueco a quien estaba en tu lista de espera.',
  },
  'peluqueria-canina': {
    gancho: { t: 'Con el perro en la bañera no se escribe.', it: 'Bimba se encarga.' },
    cliente: 'el dueño',
    escena: {
      chat: [
        c('¿Tenéis hueco para baño y corte de un caniche?', '22:03'),
        r('¡Hola! Soy Bimba, la recepcionista con IA de la peluquería. Baño y corte lleva hora y media: el sábado tengo con Rocío a las 10:00. ¿Os lo reservo?', '22:03'),
        c('Perfecto', '22:04'),
        r('Hecho: sábado a las 10:00, baño y corte con Rocío. El viernes os llega el recordatorio.', '22:04'),
      ],
      cita: { cuando: 'Sábado · 10:00', servicio: 'Baño y corte', con: 'Con Rocío', recordatorio: 'Recordatorio: viernes, 10:00', reservada: '22:04' },
    },
    huecos: 'Un deslanado no dura lo que un baño: cada servicio ocupa su tiempo real en tu agenda.',
    espera: 'Si se cae una cita, ofrece el hueco a tu lista de espera.',
  },
  fisioterapia: {
    gancho: { t: 'Con las manos en una contractura no se contesta.', it: 'Nora sí.' },
    cliente: 'el paciente',
    escena: {
      chat: [
        c('Hola, quería una sesión con Andrea esta semana', '22:26'),
        r('¡Hola! Soy Nora, la recepcionista con IA del centro. Con Andrea tengo el miércoles a las 19:00. ¿Te la reservo?', '22:26'),
        c('Sí, gracias', '22:27'),
        r('Reservada: miércoles a las 19:00 con Andrea. Lo que te pase, cuéntaselo a ella en la sesión. El martes te lo recuerdo.', '22:27'),
      ],
      cita: { cuando: 'Miércoles · 19:00', servicio: 'Sesión de fisioterapia', con: 'Con Andrea', recordatorio: 'Recordatorio: martes, 19:00', reservada: '22:27' },
    },
    huecos: 'Sesiones y valoraciones en la agenda de cada fisio, con su duración y sin solapes.',
    espera: 'Si un paciente cancela, ofrece la sesión a quien estaba en tu lista de espera.',
  },
  podologia: {
    gancho: { t: 'Entre quiropodia y quiropodia, el WhatsApp espera.', it: 'Pilar no.' },
    cliente: 'el paciente',
    escena: {
      chat: [
        c('Buenas, necesito cita para quiropodia', '20:44'),
        r('¡Buenas! Soy Pilar, la recepcionista con IA de la consulta. Con Marta tengo el viernes a las 9:30 o a las 13:00. ¿Cuál prefieres?', '20:44'),
        c('A las 13:00', '20:45'),
        r('Reservado: viernes a las 13:00, quiropodia con Marta. El jueves te lo recuerdo.', '20:45'),
      ],
      cita: { cuando: 'Viernes · 13:00', servicio: 'Quiropodia', con: 'Con Marta', recordatorio: 'Recordatorio: jueves, 13:00', reservada: '20:45' },
    },
    huecos: 'Quiropodia, estudio de la pisada o revisión: cada cita con su duración en la agenda de cada podólogo.',
    espera: 'Si un paciente cancela, ofrece el hueco a tu lista de espera.',
  },
  'clinica-dental': {
    gancho: { t: 'Recepción no da abasto.', it: 'Dana echa una mano.' },
    cliente: 'el paciente',
    escena: {
      chat: [
        c('Hola, ¿tenéis cita para una limpieza?', '22:51'),
        r('¡Hola! Soy Dana, la recepcionista con IA de la clínica. Con la doctora Ruiz tengo el lunes a las 10:00 o el martes a las 18:30. ¿Cuál te va?', '22:51'),
        c('El martes', '22:52'),
        r('Reservado: martes a las 18:30, limpieza con la doctora Ruiz. El lunes te llega el recordatorio.', '22:52'),
      ],
      cita: { cuando: 'Martes · 18:30', servicio: 'Limpieza', con: 'Con la Dra. Ruiz', recordatorio: 'Recordatorio: lunes, 18:30', reservada: '22:52' },
    },
    huecos: 'Revisiones y limpiezas en la agenda de cada doctor y de cada gabinete, solo en huecos libres de verdad.',
    espera: 'Un sillón vacío cuesta caro: si alguien cancela, ofrece el hueco a tu lista de espera.',
  },
  clinica: {
    gancho: { t: 'Cada mensaje interrumpe una consulta.', it: 'Con Iris, muchos menos.' },
    cliente: 'el paciente',
    escena: {
      chat: [
        c('Hola, quería pedir primera consulta', '19:37'),
        r('¡Hola! Soy Iris, la recepcionista con IA de la consulta. Para primera consulta tengo con Pablo el jueves a las 11:00. ¿Te la reservo?', '19:37'),
        c('Sí', '19:38'),
        r('Reservada: jueves a las 11:00, primera consulta con Pablo. El miércoles te lo recuerdo.', '19:38'),
      ],
      cita: { cuando: 'Jueves · 11:00', servicio: 'Primera consulta', con: 'Con Pablo', recordatorio: 'Recordatorio: miércoles, 11:00', reservada: '19:38' },
    },
    huecos: 'Primeras visitas, revisiones y seguimientos, cada una con su duración en la agenda de cada profesional.',
    espera: 'Si un paciente cancela, ofrece el hueco a tu lista de espera.',
  },
};
export const ficha = (slug: string) => FICHAS[slug];
