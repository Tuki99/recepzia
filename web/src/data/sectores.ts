// Sectores de la web. `vertical` es la clave de lib/vertical.ts en la app.
// Cada sector tiene textos propios (no plantilla repetida) para que Google
// no vea contenido duplicado.
import type { PlanId } from './sitio';

export type Grupo = 'belleza' | 'salud' | 'servicios';
export interface Mensaje { de: 'cliente' | 'recepcion'; txt: string; }
export interface Sector {
  slug: string;            // URL: /<slug>
  vertical: string;        // clave en lib/vertical.ts
  nombre: string;          // «Barbería»
  menu: string;            // texto corto en menús
  grupo: Grupo;
  planes: PlanId[];
  salud?: boolean;         // datos de categoría especial (RGPD art. 9)
  title: string;           // <title> (≤ 65)
  description: string;     // meta description (≤ 160)
  h1: string;
  entradilla: string;
  objetos: string;         // qué hay en el mostrador de este sector (para la imagen)
  dolores: { t: string; d: string }[];
  chat: Mensaje[];
  faq: { q: string; a: string }[];
}

export const SECTORES: Sector[] = [
  {
    slug: 'barberia', vertical: 'barberia', nombre: 'Barbería', menu: 'Barberías', grupo: 'belleza', planes: ['solo', 'equipo'],
    title: 'Recepcionista virtual con IA para barberías · Recepzia',
    description: 'Tu barbería contesta el WhatsApp sola mientras cortas: reserva con el barbero que pide cada cliente y rellena los huecos cancelados con tu lista de espera.',
    h1: 'Tu barbería contesta el WhatsApp mientras tú cortas',
    entradilla: 'Con la máquina en la mano no puedes mirar el móvil. Recepzia atiende cada mensaje, reserva con el barbero que el cliente quiere y, si alguien cancela, ofrece el hueco a la lista de espera.',
    objetos: 'poste de barbero, máquina de cortar, brocha de afeitar',
    dolores: [
      { t: 'El móvil vibra a mitad de un degradado', d: 'Contestar luego es perder al cliente: escribe a la barbería de al lado.' },
      { t: 'Cada cliente quiere a su barbero', d: 'La reserva va a la agenda del barbero que pide, no al primer hueco libre.' },
      { t: 'El sábado se cae una cita y nadie se entera', d: 'El hueco se ofrece en minutos a quien estaba esperando ese día.' },
    ],
    chat: [
      { de: 'cliente', txt: '¿Tenéis hueco hoy con Marco para corte y barba?' },
      { de: 'recepcion', txt: 'Hola, soy la recepcionista con IA de la barbería. Con Marco tengo hoy a las 18:30. ¿Te la reservo?' },
      { de: 'cliente', txt: 'Sí, perfecto.' },
      { de: 'recepcion', txt: 'Hecho: hoy, 18:30, corte y barba con Marco. ¡Te esperamos!' },
    ],
    faq: [
      { q: '¿Sabe qué barbero hace cada servicio?', a: 'Sí. Configuramos tus servicios, su duración y qué barbero los hace. La recepcionista solo ofrece huecos reales de la agenda de cada uno.' },
      { q: '¿Y si un cliente prefiere hablar conmigo?', a: 'Escribe PERSONA y te pasa la conversación. Además, la recepcionista dice desde el primer mensaje que es una IA.' },
      { q: '¿Necesito cambiar de número?', a: 'No hace falta tener otro móvil: usamos WhatsApp Business oficial con el número de tu barbería. Te ayudamos en el alta.' },
    ],
  },
  {
    slug: 'peluqueria', vertical: 'peluqueria', nombre: 'Peluquería', menu: 'Peluquerías', grupo: 'belleza', planes: ['solo', 'equipo'],
    title: 'Recepcionista virtual con IA para peluquerías · Recepzia',
    description: 'Recepzia atiende el WhatsApp de tu peluquería, reserva cada servicio con su duración real (color, mechas, corte) y llena los huecos que deja una cancelación.',
    h1: 'Tu peluquería reserva sola, con el tiempo justo para cada servicio',
    entradilla: 'Un color no dura lo mismo que un corte. Recepzia conoce la duración de cada servicio y la agenda de cada estilista, y solo ofrece huecos donde de verdad cabe la cita.',
    objetos: 'secador de pelo, tijeras, peine y bote de tinte',
    dolores: [
      { t: 'Las manos con tinte y el WhatsApp sonando', d: 'Recepzia responde al momento y tú no te quitas los guantes.' },
      { t: 'Citas que se solapan', d: 'Cada servicio ocupa su tiempo real en la agenda de cada estilista.' },
      { t: 'Una mecha cancelada son dos horas vacías', d: 'El hueco se ofrece a tu lista de espera antes de que se pierda la tarde.' },
    ],
    chat: [
      { de: 'cliente', txt: 'Hola, quería color y corte el jueves.' },
      { de: 'recepcion', txt: '¡Hola! Para color y corte necesito unas dos horas. El jueves tengo con Lucía a las 10:00 o a las 16:30. ¿Cuál te va mejor?' },
      { de: 'cliente', txt: 'A las 16:30.' },
      { de: 'recepcion', txt: 'Reservado: jueves a las 16:30 con Lucía, color y corte. ¡Hasta el jueves!' },
    ],
    faq: [
      { q: '¿Tiene en cuenta cuánto dura cada servicio?', a: 'Sí. Cada servicio tiene su duración y la recepcionista solo propone huecos en los que cabe entero.' },
      { q: '¿Puede elegir el cliente a su estilista?', a: 'Sí. Si el cliente pide a alguien, reserva en su agenda; si le da igual, ofrece el primer hueco libre.' },
      { q: '¿Funciona si solo trabajo yo?', a: 'Sí. El plan Solo está pensado para 1 o 2 profesionales.' },
    ],
  },
  {
    slug: 'estetica', vertical: 'estetica', nombre: 'Centro de estética', menu: 'Centros de estética', grupo: 'belleza', planes: ['solo', 'equipo'],
    title: 'Recepcionista virtual con IA para centros de estética · Recepzia',
    description: 'Atiende el WhatsApp de tu centro de estética sin salir de la cabina: reservas por tratamiento y huecos cancelados que se vuelven a llenar.',
    h1: 'Tu centro de estética atiende el WhatsApp sin salir de la cabina',
    entradilla: 'Mientras haces una limpieza facial no puedes coger el móvil. Recepzia contesta, explica tus tratamientos con tus palabras y reserva en el hueco adecuado.',
    objetos: 'camilla de estética, toalla enrollada y frasco de crema',
    dolores: [
      { t: 'Preguntas que se repiten todo el día', d: 'Precios, duración, qué incluye cada tratamiento: lo responde con la información que tú le das.' },
      { t: 'Tratamientos largos, huecos grandes', d: 'Una cancelación de última hora se ofrece a quien estaba esperando.' },
      { t: 'La clienta escribe a las once de la noche', d: 'Y a las once y un minuto ya tiene su cita.' },
    ],
    chat: [
      { de: 'cliente', txt: '¿Cuánto cuesta la limpieza facial y cuánto dura?' },
      { de: 'recepcion', txt: 'La limpieza facial cuesta 35 € y dura una hora. ¿Quieres que te busque hueco esta semana?' },
      { de: 'cliente', txt: 'Sí, el viernes por la mañana.' },
      { de: 'recepcion', txt: 'Tengo el viernes a las 11:00. ¿Te la dejo reservada?' },
    ],
    faq: [
      { q: '¿De dónde saca los precios?', a: 'De tu lista de servicios. No inventa: si algo no está configurado, lo dice y te avisa.' },
      { q: '¿Puedo tener varias cabinas o profesionales?', a: 'Sí. Cada profesional tiene su agenda; el plan Equipo admite hasta 6.' },
      { q: '¿Y las uñas y las pestañas?', a: 'También. Tienen sus propias páginas: uñas y cejas y pestañas.' },
    ],
  },
  {
    slug: 'unas', vertical: 'unas', nombre: 'Salón de uñas', menu: 'Salones de uñas', grupo: 'belleza', planes: ['solo', 'equipo'],
    title: 'Recepcionista virtual con IA para salones de uñas · Recepzia',
    description: 'Recepzia contesta el WhatsApp de tu salón de uñas mientras trabajas: reserva semipermanente, gel o relleno con su duración y recupera las citas canceladas.',
    h1: 'Uñas a medio secar y el WhatsApp contestado',
    entradilla: 'Con el pincel en la mano no se teclea. Recepzia reserva cada servicio con su tiempo real y avisa a tu lista de espera cuando alguien cancela.',
    objetos: 'frascos de esmalte, lima y lámpara de secado',
    dolores: [
      { t: 'Mensajes que llegan con las manos ocupadas', d: 'Responde al momento, también fuera de horario.' },
      { t: 'Relleno, gel, semipermanente…', d: 'Cada servicio con su duración, sin solapes.' },
      { t: 'Clientas fijas que cancelan', d: 'El hueco se ofrece a otra clienta en minutos.' },
    ],
    chat: [
      { de: 'cliente', txt: 'Hola, ¿me podéis hacer relleno de gel el martes?' },
      { de: 'recepcion', txt: '¡Hola! El relleno lleva una hora. El martes tengo a las 12:00 o a las 18:00. ¿Cuál prefieres?' },
      { de: 'cliente', txt: 'A las 18:00, gracias.' },
      { de: 'recepcion', txt: 'Hecho: martes a las 18:00, relleno de gel. ¡Nos vemos!' },
    ],
    faq: [
      { q: '¿Puedo poner mis precios y diseños?', a: 'Sí. Tus servicios, precios y duraciones los configuras tú; la recepcionista habla con esa información.' },
      { q: '¿Sirve si trabajo sola?', a: 'Sí, el plan Solo es para 1 o 2 profesionales.' },
      { q: '¿Manda fotos de diseños?', a: 'Hoy la recepcionista trabaja con texto. Si una clienta manda una foto, te la deja en la conversación para que la veas.' },
    ],
  },
  {
    slug: 'cejas-y-pestanas', vertical: 'cejas', nombre: 'Cejas y pestañas', menu: 'Cejas y pestañas', grupo: 'belleza', planes: ['solo', 'equipo'],
    title: 'Recepcionista virtual con IA para cejas y pestañas · Recepzia',
    description: 'Lifting, extensiones o diseño de cejas: Recepzia atiende el WhatsApp de tu estudio, reserva cada servicio con su duración y recupera los huecos cancelados.',
    h1: 'Tu estudio de cejas y pestañas, con la recepción siempre abierta',
    entradilla: 'Unas extensiones son dos horas sin poder mirar el móvil. Recepzia atiende, resuelve dudas con tu información y reserva en el hueco que toca.',
    objetos: 'pinzas de precisión, cepillo de pestañas y espejo redondo',
    dolores: [
      { t: 'Servicios largos de máxima concentración', d: 'Nadie te interrumpe: la recepcionista contesta por ti.' },
      { t: 'Retoques que hay que encajar', d: 'Reserva el retoque en su plazo, con la duración correcta.' },
      { t: 'Cancelaciones de última hora', d: 'Se ofrecen a tu lista de espera antes de que el hueco se pierda.' },
    ],
    chat: [
      { de: 'cliente', txt: '¿Cuánto dura un lifting de pestañas?' },
      { de: 'recepcion', txt: 'Una hora más o menos. Tengo hueco mañana a las 17:00. ¿Te lo reservo?' },
      { de: 'cliente', txt: '¡Sí!' },
      { de: 'recepcion', txt: 'Reservado: mañana a las 17:00, lifting de pestañas.' },
    ],
    faq: [
      { q: '¿Puede explicar los cuidados de después?', a: 'Puede contar lo que tú le indiques en la información del negocio. No da consejos por su cuenta.' },
      { q: '¿Y si la clienta quiere hablar conmigo?', a: 'Escribe PERSONA y la conversación pasa a ti.' },
      { q: '¿Cuánto cuesta?', a: 'Desde 39 € al mes sin IVA, sin permanencia y sin cuota de alta.' },
    ],
  },
  {
    slug: 'tatuaje', vertical: 'tatuaje', nombre: 'Estudio de tatuaje', menu: 'Estudios de tatuaje', grupo: 'belleza', planes: ['solo', 'equipo'],
    title: 'Recepcionista virtual con IA para estudios de tatuaje · Recepzia',
    description: 'Recepzia atiende el WhatsApp de tu estudio mientras tatúas: resuelve consultas, reserva sesiones por artista y llena los huecos cancelados.',
    h1: 'Tú tatúas. Tu estudio responde',
    entradilla: 'Una sesión larga es una tarde entera sin mirar el móvil. Recepzia responde dudas, reserva con el artista adecuado y avisa a la lista de espera si alguien no puede venir.',
    objetos: 'máquina de tatuar, botes de tinta y bocetos',
    dolores: [
      { t: 'Consultas a todas horas', d: '«¿Cuánto cuesta uno pequeño?» Responde con tu información y te ahorra el ida y vuelta.' },
      { t: 'Cada artista con su agenda', d: 'La sesión se reserva con quien el cliente quiere.' },
      { t: 'Una sesión cancelada son tres horas', d: 'Se ofrecen a la lista de espera en cuanto se liberan.' },
    ],
    chat: [
      { de: 'cliente', txt: 'Hola, ¿tenéis hueco con Sara para un tatuaje pequeño?' },
      { de: 'recepcion', txt: '¡Hola! Con Sara tengo sesión pequeña el miércoles a las 12:00. ¿Te la reservo?' },
      { de: 'cliente', txt: 'Vale, sí.' },
      { de: 'recepcion', txt: 'Reservado el miércoles a las 12:00 con Sara. Si quieres, deja aquí tu idea y se la paso.' },
    ],
    faq: [
      { q: '¿Da presupuestos?', a: 'Solo los que tú le indiques (por ejemplo, sesión pequeña o retoque). Para diseños a medida, recoge la idea y te la pasa.' },
      { q: '¿Puede gestionar varios artistas?', a: 'Sí, cada artista con su agenda. El plan Equipo admite hasta 6.' },
      { q: '¿Cobra señales?', a: 'Hoy no gestiona cobros: reserva la cita y la gestión de la señal la haces tú.' },
    ],
  },
  {
    slug: 'taller', vertical: 'taller', nombre: 'Taller mecánico', menu: 'Talleres', grupo: 'servicios', planes: ['solo', 'equipo'],
    title: 'Recepcionista virtual con IA para talleres mecánicos · Recepzia',
    description: 'Recepzia contesta el WhatsApp de tu taller con las manos llenas de grasa: da cita para revisión, cambio de aceite o pre-ITV y llena los huecos que se cancelan.',
    h1: 'Tu taller da cita aunque estés bajo un coche',
    entradilla: 'Con las manos llenas de grasa no se coge el móvil. Recepzia atiende, da cita para cada servicio con su tiempo y te deja la agenda ordenada.',
    objetos: 'llave inglesa, gato hidráulico pequeño y bidón de aceite',
    dolores: [
      { t: 'Llamadas y mensajes a la hora del trabajo', d: 'Responde al momento y tú no paras.' },
      { t: 'Servicios de duración muy distinta', d: 'Una revisión no es un cambio de aceite: cada uno con su hueco.' },
      { t: 'Coches que no aparecen', d: 'Si alguien cancela, el hueco se ofrece a quien esperaba.' },
    ],
    chat: [
      { de: 'cliente', txt: 'Buenas, ¿cuándo puedo llevar el coche para cambiar el aceite?' },
      { de: 'recepcion', txt: '¡Buenas! Tengo el lunes a las 9:00 o el martes a las 15:30. ¿Cuál te va?' },
      { de: 'cliente', txt: 'El lunes a las 9.' },
      { de: 'recepcion', txt: 'Hecho: lunes a las 9:00, cambio de aceite.' },
    ],
    faq: [
      { q: '¿Puede dar presupuestos de reparaciones?', a: 'No. Da cita para los servicios que configures y, si alguien pide un presupuesto, te lo pasa.' },
      { q: '¿Funciona con varios mecánicos?', a: 'Sí, cada uno con su agenda.' },
      { q: '¿Cuánto cuesta?', a: 'Desde 39 € al mes sin IVA, sin permanencia ni cuota de alta.' },
    ],
  },
  {
    slug: 'veterinaria', vertical: 'veterinaria', nombre: 'Clínica veterinaria', menu: 'Veterinarias', grupo: 'servicios', planes: ['solo', 'equipo'],
    title: 'Recepcionista con IA para clínicas veterinarias · Recepzia',
    description: 'Recepzia atiende el WhatsApp de tu clínica veterinaria: da cita para consulta, vacunas y revisiones, y rellena los huecos que se cancelan. Las urgencias, a ti.',
    h1: 'Tu clínica veterinaria da cita sin dejar la consulta',
    entradilla: 'Mientras atiendes a un paciente de cuatro patas, Recepzia contesta a su familia, da cita para consultas y vacunas y te pasa al momento lo que suene a urgencia.',
    objetos: 'estetoscopio, cuenco de comida y una huella de cerámica',
    dolores: [
      { t: 'El teléfono suena en plena consulta', d: 'El WhatsApp se atiende solo y las citas quedan en la agenda.' },
      { t: 'Vacunas y revisiones que se olvidan', d: 'Cada cita queda registrada con el nombre del animal y su dueño.' },
      { t: 'Urgencias', d: 'La recepcionista no diagnostica: si algo suena a urgencia, te avisa y da tu teléfono.' },
    ],
    chat: [
      { de: 'cliente', txt: 'Hola, quería cita para vacunar a Luna.' },
      { de: 'recepcion', txt: '¡Hola! Para vacunación tengo el jueves a las 10:30 o a las 17:00. ¿Cuál os va mejor?' },
      { de: 'cliente', txt: 'El jueves a las 17:00.' },
      { de: 'recepcion', txt: 'Reservado: jueves a las 17:00, vacunación de Luna.' },
    ],
    faq: [
      { q: '¿Qué hace con las urgencias?', a: 'No da consejos médicos. Si un mensaje parece urgente, indica que llamen a la clínica y te lo marca.' },
      { q: '¿Sirve también para peluquería canina?', a: 'Sí, y tiene su propia página: peluquería canina.' },
      { q: '¿Cuánto cuesta?', a: 'Desde 39 € al mes sin IVA, sin permanencia ni cuota de alta.' },
    ],
  },
  {
    slug: 'peluqueria-canina', vertical: 'peluqueria_canina', nombre: 'Peluquería canina', menu: 'Peluquerías caninas', grupo: 'servicios', planes: ['solo', 'equipo'],
    title: 'Recepcionista virtual con IA para peluquerías caninas · Recepzia',
    description: 'Baño, corte o deslanado: Recepzia atiende el WhatsApp de tu peluquería canina, reserva cada servicio con su tiempo y recupera las citas canceladas.',
    h1: 'Tu peluquería canina contesta con el perro en la bañera',
    entradilla: 'Con un perro mojado en las manos no hay forma de escribir. Recepzia atiende a los dueños, reserva el servicio con su duración y ordena tu día.',
    objetos: 'cepillo de perro, bañera pequeña y un lazo',
    dolores: [
      { t: 'Manos ocupadas todo el día', d: 'El WhatsApp se contesta solo, también por la noche.' },
      { t: 'Un deslanado no dura lo que un baño', d: 'Cada servicio ocupa su tiempo real.' },
      { t: 'Citas que se caen', d: 'Se ofrecen a la lista de espera en minutos.' },
    ],
    chat: [
      { de: 'cliente', txt: '¿Tenéis hueco para baño y corte de un caniche?' },
      { de: 'recepcion', txt: '¡Claro! Baño y corte lleva hora y media. Tengo el sábado a las 10:00. ¿Os lo reservo?' },
      { de: 'cliente', txt: 'Perfecto.' },
      { de: 'recepcion', txt: 'Hecho: sábado a las 10:00, baño y corte.' },
    ],
    faq: [
      { q: '¿Puede preguntar el tamaño o la raza?', a: 'Puede pedir los datos que necesites para elegir el servicio correcto, según lo configures.' },
      { q: '¿Funciona si trabajo solo?', a: 'Sí, el plan Solo es para 1 o 2 profesionales.' },
      { q: '¿Cuánto cuesta?', a: 'Desde 39 € al mes sin IVA, sin permanencia ni cuota de alta.' },
    ],
  },
  {
    slug: 'fisioterapia', vertical: 'fisio', nombre: 'Fisioterapia', menu: 'Fisioterapia', grupo: 'salud', planes: ['salud'], salud: true,
    title: 'Recepcionista virtual con IA para fisioterapia · Recepzia',
    description: 'Recepzia atiende el WhatsApp de tu centro de fisioterapia: sesiones por fisio, huecos cancelados recuperados y datos de salud con garantías del RGPD.',
    h1: 'Tu centro de fisioterapia agenda sesiones sin soltar al paciente',
    entradilla: 'Con las manos en una contractura no se contesta el móvil. Recepzia agenda sesiones y valoraciones con cada fisioterapeuta y no pregunta por síntomas: eso queda para la consulta.',
    objetos: 'camilla de fisioterapia, banda elástica y pelota de masaje',
    dolores: [
      { t: 'Pacientes que escriben entre sesión y sesión', d: 'Reciben respuesta y cita al momento.' },
      { t: 'Bonos y sesiones recurrentes', d: 'Cada sesión con su fisio y su duración, sin solapes.' },
      { t: 'Datos de salud', d: 'No pregunta por síntomas ni los repite. Preparamos contigo el anexo de datos de salud y la evaluación de impacto.' },
    ],
    chat: [
      { de: 'cliente', txt: 'Hola, quería una sesión con Andrea esta semana.' },
      { de: 'recepcion', txt: '¡Hola! Soy la recepcionista con IA del centro. Con Andrea tengo el miércoles a las 19:00. ¿Te la reservo?' },
      { de: 'cliente', txt: 'Sí, gracias.' },
      { de: 'recepcion', txt: 'Reservado: miércoles a las 19:00 con Andrea. Lo que te pase, cuéntaselo a ella en la sesión.' },
    ],
    faq: [
      { q: '¿Cómo trata los datos de salud?', a: 'No pregunta síntomas ni motivos. Firmamos contigo un contrato de encargado con anexo de datos de salud y te damos preparada la evaluación de impacto. Lo explicamos en Seguridad y RGPD.' },
      { q: '¿Por qué hay cuota de alta en salud?', a: 'Porque incluye el trabajo legal: el anexo de datos de salud y la evaluación de impacto adaptados a tu centro.' },
      { q: '¿Funciona con varios fisios?', a: 'Sí, cada uno con su agenda; hasta 6 profesionales.' },
    ],
  },
  {
    slug: 'podologia', vertical: 'podologia', nombre: 'Podología', menu: 'Podología', grupo: 'salud', planes: ['salud'], salud: true,
    title: 'Recepcionista virtual con IA para podología · Recepzia',
    description: 'Recepzia atiende el WhatsApp de tu clínica de podología: da cita para quiropodia, estudios de la pisada y revisiones, con los datos de salud bien protegidos.',
    h1: 'Tu clínica de podología, con la agenda al día sin coger el móvil',
    entradilla: 'Entre quiropodia y estudio de la pisada no hay tiempo para el WhatsApp. Recepzia da cita con cada podólogo y deja las cuestiones clínicas para la consulta.',
    objetos: 'plantilla ortopédica, huella de un pie y pequeño instrumental',
    dolores: [
      { t: 'Pacientes de toda la vida que escriben', d: 'Reciben cita al momento, también fuera de horario.' },
      { t: 'Revisiones periódicas', d: 'Cada cita con su duración real en la agenda de cada podólogo.' },
      { t: 'Datos de salud', d: 'No pregunta síntomas. Anexo de datos de salud y evaluación de impacto incluidos en el alta.' },
    ],
    chat: [
      { de: 'cliente', txt: 'Buenas, necesito cita para quiropodia.' },
      { de: 'recepcion', txt: '¡Buenas! Tengo el viernes a las 9:30 o a las 13:00. ¿Cuál prefieres?' },
      { de: 'cliente', txt: 'A las 13:00.' },
      { de: 'recepcion', txt: 'Reservado: viernes a las 13:00, quiropodia.' },
    ],
    faq: [
      { q: '¿Pregunta por el problema del paciente?', a: 'No. Reserva la cita y, si el paciente cuenta algo, le dice que lo comente en consulta.' },
      { q: '¿Qué incluye la cuota de alta?', a: 'El anexo de datos de salud del contrato y la evaluación de impacto preparada para tu clínica.' },
      { q: '¿Cuánto cuesta?', a: '89 € al mes sin IVA, sin permanencia.' },
    ],
  },
  {
    slug: 'clinica-dental', vertical: 'dental', nombre: 'Clínica dental', menu: 'Clínicas dentales', grupo: 'salud', planes: ['dental'], salud: true,
    title: 'Recepcionista virtual para clínicas dentales · Recepzia',
    description: 'Recepcionista virtual con IA para tu clínica dental: atiende a tus pacientes por WhatsApp, gestiona la agenda y reduce los huecos por cancelación.',
    h1: 'Tu clínica dental, sin pacientes esperando respuesta',
    entradilla: 'Recepción no da abasto entre el teléfono, el mostrador y el WhatsApp. Recepzia contesta al momento, da cita para revisiones y limpiezas y rellena los huecos de los que cancelan.',
    objetos: 'espejo dental, cepillo de dientes y un diente de cerámica',
    dolores: [
      { t: 'Recepción saturada', d: 'El WhatsApp se atiende solo y el equipo se centra en el mostrador.' },
      { t: 'Un hueco vacío en el sillón cuesta caro', d: 'Las cancelaciones se ofrecen a tu lista de espera en minutos.' },
      { t: 'Datos de salud', d: 'No pregunta síntomas ni motivos. Anexo de datos de salud y evaluación de impacto preparados en el alta.' },
    ],
    chat: [
      { de: 'cliente', txt: 'Hola, ¿tenéis cita para una limpieza?' },
      { de: 'recepcion', txt: '¡Hola! Soy la recepcionista con IA de la clínica. Tengo el lunes a las 10:00 o el martes a las 18:30. ¿Cuál te va?' },
      { de: 'cliente', txt: 'El martes.' },
      { de: 'recepcion', txt: 'Reservado: martes a las 18:30, limpieza.' },
    ],
    faq: [
      { q: '¿Cómo protege los datos de los pacientes?', a: 'Datos guardados en España, contrato de encargado con anexo de datos de salud y evaluación de impacto. La recepcionista no pregunta por síntomas. Más en Seguridad y RGPD.' },
      { q: '¿Gestiona varios gabinetes y doctores?', a: 'Sí, cada profesional con su agenda; hasta 6 profesionales.' },
      { q: '¿Cuánto cuesta?', a: '119 € al mes sin IVA y 149 € de alta, sin permanencia.' },
    ],
  },
  {
    slug: 'clinica', vertical: 'clinica', nombre: 'Consulta o clínica', menu: 'Consultas y clínicas', grupo: 'salud', planes: ['salud'], salud: true,
    title: 'Recepcionista virtual con IA para consultas y clínicas · Recepzia',
    description: 'Recepzia atiende el WhatsApp de tu consulta: primeras visitas, revisiones y seguimientos en la agenda de cada profesional, con los datos de salud protegidos.',
    h1: 'Tu consulta atiende cada mensaje sin interrumpir a nadie',
    entradilla: 'Nutrición, logopedia, medicina estética, psicología…: si trabajas con cita, Recepzia da primeras visitas y revisiones con cada profesional y deja lo clínico para la consulta.',
    objetos: 'estetoscopio, carpeta de citas y reloj de pared',
    dolores: [
      { t: 'Interrupciones en plena consulta', d: 'El WhatsApp se atiende solo, sin cortar a nadie.' },
      { t: 'Primeras visitas y seguimientos', d: 'Cada tipo de cita con su duración en la agenda correcta.' },
      { t: 'Datos de salud', d: 'Sin preguntas clínicas. Anexo de datos de salud y evaluación de impacto incluidos.' },
    ],
    chat: [
      { de: 'cliente', txt: 'Hola, quería pedir primera consulta.' },
      { de: 'recepcion', txt: '¡Hola! Para primera consulta tengo el jueves a las 11:00. ¿Te la reservo?' },
      { de: 'cliente', txt: 'Sí.' },
      { de: 'recepcion', txt: 'Reservada: jueves a las 11:00, primera consulta.' },
    ],
    faq: [
      { q: '¿Sirve para psicología?', a: 'Sí, con especial cuidado: no pregunta motivos y la propia cita se trata como dato de salud. Lo vemos contigo en el alta.' },
      { q: '¿Qué pasa si un paciente cuenta algo clínico?', a: 'No lo repite ni lo resume: le dice que lo hable con el profesional en consulta.' },
      { q: '¿Cuánto cuesta?', a: '89 € al mes sin IVA y 149 € de alta, sin permanencia.' },
    ],
  },
];

export const sector = (slug: string) => SECTORES.find((s) => s.slug === slug)!;
export const GRUPOS: { id: Grupo; nombre: string }[] = [
  { id: 'belleza', nombre: 'Belleza y cuidado personal' },
  { id: 'salud', nombre: 'Salud' },
  { id: 'servicios', nombre: 'Otros servicios con cita' },
];
