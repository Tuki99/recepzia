"""Aplica el rediseño ligero sobre el HTML generado de recepzia.com.

Uso: python3 editar.py <dir-web>
Cada cambio comprueba que su texto original existe: si alguno no se encuentra,
se informa y no se escribe nada.
"""
import sys, os, re, glob

os.chdir(sys.argv[1])
P = '[PRECIO POR DECIDIR]'
C = '[POR CONFIRMAR]'
fallos = []

archivos = sorted(glob.glob('*.html') + glob.glob('guias/*.html'))
archivos = [f for f in archivos if not f.startswith('google')]
doc = {f: open(f, encoding='utf-8').read() for f in archivos + ['llms.txt']}


def rep(old, new, files=None, min_n=1):
    """Sustituye en todos los archivos donde aparezca (o en los indicados)."""
    n = 0
    for f in (files or list(doc)):
        k = doc[f].count(old)
        if k:
            doc[f] = doc[f].replace(old, new)
            n += k
    if n < min_n:
        fallos.append(old[:90])


def resub(pat, new, files, min_n=1, flags=0):
    n = 0
    for f in files:
        doc[f], k = re.subn(pat, new, doc[f], flags=flags)
        n += k
    if n < min_n:
        fallos.append('re:' + pat[:90])


# ---------- 0. Hoja de marca común y aviso de IA/RGPD en el pie (todas) ----------
rep('<link rel="stylesheet" href="/_astro/barberia.B8MVf5ZC.css">',
    '<link rel="stylesheet" href="/_astro/barberia.B8MVf5ZC.css"><link rel="stylesheet" href="/assets/marca.css">',
    archivos, min_n=len(archivos))
resub(r'(<div class="legal"[^>]*>)',
      r'\1 <p class="rz-aviso-ia">Ruby es un asistente con inteligencia artificial y lo dice en su primer mensaje '
      r'a cada cliente; quien prefiera hablar con una persona del negocio solo tiene que escribir PERSONA. '
      r'Tratamos los datos conforme al RGPD: <a href="/privacidad">política de privacidad</a>.</p>',
      archivos, min_n=len(archivos))

# ---------- 1. Chat web: no existe (contradicción 1) ----------
rep('La recepcionista virtual con IA que atiende WhatsApp y chat web, agenda tus citas y cuida de tus clientes. A cualquier hora, también en festivos.',
    'La recepcionista virtual con IA que atiende tu WhatsApp, agenda tus citas y cuida de tus clientes. A cualquier hora, también en festivos, si tú quieres.')
rep('Recepcionista virtual con IA: atiende WhatsApp, llamadas y chat web 24/7, agenda tus citas y recupera los huecos cancelados ofreciéndolos a tu lista de espera. Sin permanencia.',
    'Recepcionista virtual con IA: atiende tu WhatsApp, agenda tus citas y recupera los huecos cancelados ofreciéndolos a tu lista de espera.')
rep('Recepcionista virtual con IA para negocios de citas: atiende WhatsApp, llamadas y chat web 24/7 y llena tu agenda.',
    'Recepcionista virtual con IA para negocios de citas: atiende tu WhatsApp, agenda citas y llena los huecos cancelados.')
rep('Atiende WhatsApp, llamadas y chat web 24/7; agenda citas y rescata huecos cancelados desde la lista de espera.',
    'Atiende WhatsApp con IA; agenda citas y rescata huecos cancelados desde la lista de espera.')
rep('Por WhatsApp y chat web, también fuera de horario.', 'Por WhatsApp, también fuera de horario si tú quieres.')
rep('Por WhatsApp y chat web.', 'Por WhatsApp.')
rep('Preguntas y peticiones de cita por WhatsApp y chat web.', 'Preguntas y peticiones de cita por WhatsApp.')
rep('Alguien que contesta, agenda y avisa a tus clientes por WhatsApp y chat web, sin descansar. Detrás hay IA; delante, un trato que escribe como una persona.',
    'Un asistente que contesta, agenda y avisa a tus clientes por WhatsApp, sin descansar. Funciona con IA, escribe con naturalidad y avisa desde el primer mensaje de que es un asistente con IA.')
rep('Atiende WhatsApp y chat web al momento, a cualquier hora, consulta tu agenda real y cierra la cita.',
    'Atiende WhatsApp al momento, a cualquier hora, consulta tu agenda real y cierra la cita.')
rep('que atiende WhatsApp y chat web las 24 horas, también cuando tu local está cerrado.',
    'que atiende WhatsApp las 24 horas (o en el horario que elijas), también cuando tu local está cerrado.')
rep('WhatsApp y chat web, con respuesta inmediata a cualquier hora.', 'WhatsApp, con respuesta inmediata a cualquier hora.')

# ---------- 2. Llamadas, Ruby Pro y precios (3, 4, 5, 10) ----------
precio_sector = ('El precio está ' + P + '. Ruby Pro, con atención de llamadas, llegará más adelante y aún no tiene precio.')
rep('Ruby 49 €/mes y Ruby Pro 79 €/mes (+IVA), con puesta en marcha desde 199 €. Sin permanencia.', precio_sector)
rep('Ruby 49 €/mes y Ruby Pro 79 €/mes (+IVA), con una puesta en marcha desde 199 €+IVA (249 € con migración). Sin permanencia.', precio_sector)
rep('Cuánto cuesta la recepcionista virtual de Recepzia: Ruby 49 €/mes y Ruby Pro 79 €/mes (+IVA), con puesta en marcha desde 199 €+IVA. Sin permanencia.',
    'Cuánto cuesta la recepcionista virtual de Recepzia: plan Ruby y puesta en marcha. Ruby Pro, próximamente.')
rep('Sí. Recepzia atiende por WhatsApp y por el chat de tu web. La atención de llamadas llegará con Ruby Pro.',
    'Sí, con la API oficial de WhatsApp (Meta). Ojo: el número que atiende Ruby deja de usarse en la app de WhatsApp del móvil. Puedes pasar el tuyo o usar uno nuevo; lo vemos en la puesta en marcha.')
rep('Sí, atiende por WhatsApp y por el chat de tu web. Nos encargamos de dejarlo listo en la puesta en marcha.',
    'Sí, con la API oficial de WhatsApp (Meta). Ojo: el número que atiende Ruby deja de usarse en la app de WhatsApp del móvil. Puedes pasar el tuyo o usar uno nuevo; lo dejamos listo en la puesta en marcha.')
rep('Todavía no. Hoy Recepzia atiende WhatsApp y el chat de tu web. La atención de llamadas llegará con Ruby Pro: si te interesa, escríbenos y te avisamos.',
    'Todavía no. Hoy Recepzia atiende WhatsApp. La atención de llamadas llegará con Ruby Pro, sin fecha ni precio todavía: si te interesa, escríbenos y te avisamos.')
rep('La puesta en marcha es guiada y tiene un único pago de 199 €+IVA (249 € con migración de datos). Después, tu cuota mensual, sin permanencia.',
    'La puesta en marcha es guiada y se paga una vez: ' + P + '. Después, tu cuota mensual (' + P + ').')
rep('Configuramos tu tono, tus servicios y tu agenda. Con migración de datos si la necesitas.',
    'Configuramos tu tono, tus servicios, tu equipo y tu agenda en Ruby.')
rep('(WhatsApp y chat web con agenda incluida) y', '(WhatsApp con agenda incluida) y')
rep('Ruby, 49 €/mes', 'Ruby, ' + P)
rep('Ruby Pro, 79 €/mes', 'Ruby Pro')
rep('(llamadas 24/7, próximamente), ambos +IVA y', '(llamadas, próximamente y sin precio todavía). Ambos,')
rep('. La puesta en marcha es un pago único desde 199 €+IVA.', '. La puesta en marcha es un pago único: ' + P + '.')
rep('Una persona en remoto suele facturar por horas. Recepzia cuesta una cuota fija: 49 €/mes (Ruby) o 79 €/mes (Ruby Pro, con llamadas 24/7, próximamente), más una puesta en marcha desde 199 €. Sin permanencia.',
    'Una persona en remoto suele facturar por horas. Recepzia tendrá una cuota mensual (' + P + ') más una puesta en marcha (' + P + '). Ruby Pro, con llamadas, llegará más adelante.')
rep('Cuota fija desde 49 €/mes +IVA', 'Cuota mensual: ' + P)
rep('Recepzia es una recepcionista virtual con IA: responde al momento, a cualquier hora, y cuesta una cuota fija al mes.',
    'Recepzia es una recepcionista virtual con IA: responde al momento, a cualquier hora, y se paga con una cuota mensual.')
rep('Nada técnico. En la puesta en marcha configuramos tu tono, tus servicios y tu agenda, y migramos tus datos si los tienes.',
    'Nada técnico. En la puesta en marcha configuramos tu tono, tus servicios, tu equipo y tu agenda. Si traes clientes de otra agenda, vemos contigo cómo pasarlos ' + C + '.')
rep('Desde 49 €/mes, sin permanencia.', 'Precio: ' + P + '.')
rep('49-79 €/mes +IVA · alta desde 199 €', P)

# ---------- 3. Recordatorios (2) ----------
rep('Menos no-shows', 'Menos ausencias')
rep('Recordatorio antes de cada cita.', 'Recordatorio por WhatsApp el día antes ' + C + '.')
rep('Recordatorio antes de cada sesión.', 'Recordatorio por WhatsApp el día antes ' + C + '.')
rep('Recordatorio automático antes de cada cita.', 'Recordatorio por WhatsApp el día antes ' + C + '.')
rep('Cierra la cita, la registra y envía el recordatorio.', 'Cierra la cita y la apunta en tu agenda. El día antes, recordatorio ' + C + '.')
rep('Tu recepcionista entiende, propone el mejor hueco, confirma y recuerda. Tú no intervienes.',
    'Tu recepcionista entiende, propone el mejor hueco y confirma. Tú no intervienes.')
rep('Cierra la cita y envía el recordatorio que reduce las ausencias.', 'Cierra la cita y, el día antes, envía un recordatorio ' + C + '.')
rep('Integrada: propone, confirma y recuerda', 'La de Ruby: propone y confirma')
rep('propone huecos según tu agenda real, confirma la cita, envía el recordatorio y gestiona cambios y cancelaciones.',
    'propone huecos según tu agenda real, confirma la cita y gestiona cambios y cancelaciones.')
rep('agenda por barbero, envía recordatorios y,', 'agenda por barbero y,')
rep('confirma, envía el recordatorio y gestiona cambios', 'confirma y gestiona cambios')

# ---------- 4. Lista de espera (8) ----------
rep('ofrece el hueco a tu lista de espera por barbero favorito.', 'ofrece el hueco a tu lista de espera, por orden, servicio y barbero favorito.')
rep('Reofrece la cancelación a tu lista de espera por afinidad.', 'Ofrece la cancelación a tu lista de espera, por orden, servicio y profesional favorito.')
rep('Cuando se libera un hueco, Recepzia lo ofrece a tu lista de espera por afinidad para que no se pierda.',
    'Cuando se libera un hueco, Recepzia se lo ofrece por WhatsApp a tu lista de espera, de una persona en una, por orden, servicio y profesional favorito.')
rep('Sí. Cuando se libera un hueco, Recepzia lo ofrece a tu lista de espera por afinidad.',
    'Sí. Cuando se libera un hueco, Recepzia lo ofrece a tu lista de espera, por orden, servicio y profesional favorito.')
rep('Cuando un cliente cancela, Recepzia ofrece ese hueco a tu lista de espera por afinidad: quién lo pidió, qué servicio quería y con quién.',
    'Cuando un cliente cancela, Recepzia ofrece ese hueco a tu lista de espera según el orden, el servicio que cabe y el profesional favorito de cada uno.')
rep('Recepzia avisa a tu lista de espera, por orden y por profesional favorito.', 'Recepzia avisa a tu lista de espera, de uno en uno, por orden, servicio y profesional favorito.')
rep('Cada cancelación se reofrece a tu lista de espera por afinidad.', 'Cada cancelación se ofrece a tu lista de espera, por orden, servicio y profesional favorito.')
rep('Una cita cancelada se reofrece a la lista de espera por afinidad y el hueco se cubre automáticamente.',
    'Una cita cancelada se ofrece a la lista de espera y, si alguien la acepta, el hueco se cubre.')
rep('Recepzia avisa a tu lista de espera por orden y afinidad hasta que la sesión se cubre.',
    'Recepzia avisa a tu lista de espera de una persona en una, por orden, servicio y profesional favorito; si alguien no contesta a tiempo, pasa a la siguiente.')
rep('Ofrece el hueco libre a tu lista de espera por afinidad, antes de que se pierda.',
    'Ofrece el hueco libre a tu lista de espera, por orden, servicio y profesional favorito, antes de que se pierda.')
rep('Cuando una cita se cae, Recepzia ofrece el hueco a tu lista de espera por afinidad para que no se pierda.',
    'Cuando una cita se cae, Recepzia ofrece el hueco a tu lista de espera, por orden, servicio y profesional favorito, para que no se pierda.')
rep('Rescate del hueco por afinidad', 'Rescate del hueco desde la lista de espera')
rep('el rescate del hueco por afinidad como seña de identidad', 'el rescate del hueco desde la lista de espera como seña de identidad')
rep('Precio claro, sin permanencia, y foco', 'Sin permanencia y con foco')
rep('en cuanto se cae una cita, escribe por WhatsApp a quien mejor encaja hasta cubrir el hueco.',
    'en cuanto se cae una cita, escribe por WhatsApp a quien mejor encaja, de uno en uno, hasta cubrir el hueco ' + C + ': sin plantilla aprobada por Meta, solo llega a quien haya escrito en las últimas 24 h.')

# ---------- 5. Agenda, chatbot, 24/7 (6, 7, 9) ----------
rep('No hace falta cambiar tu forma de trabajar. Te lo dejamos montado en la puesta en marcha.',
    'No hay que instalar nada. Ruby trae su propia agenda (no se conecta con Booksy ni con Google Calendar): te la dejamos montada con tus servicios y tu equipo, y a partir de ahí las citas van ahí.')
rep('Entiende lo que pide tu cliente, propone el mejor hueco y recupera cancelaciones. No es un menú de botones.',
    'Entiende frases normales, propone el mejor hueco y recupera cancelaciones, sin menús de botones. Hay un cupo diario de respuestas con IA; si se supera, pasa a un modo básico hasta el día siguiente ' + C + '.')
rep('Sí, 24/7.', 'Sí, 24/7 si tú quieres. Si prefieres que solo atienda en tu horario, fuera de él contesta que estáis cerrados.')
rep('Escribe con naturalidad y con tu tono, y resuelve rápido, que es lo que tu cliente valora. No fingimos: si un caso necesita a un humano, te lo pasa.',
    'Lo sabe desde el principio: Ruby dice en su primer mensaje que es un asistente con IA y que puede escribir PERSONA para hablar con alguien del equipo. Escribe con naturalidad y con tu tono, y si un caso necesita a un humano, te lo pasa.')

# ---------- 6. Sectores: barbería disponible; el resto, lista de espera (12) ----------
rep('Hoy Recepzia atiende barberías. Clínicas dentales y fisioterapia llegarán muy pronto. Si tienes un taller, un restaurante o un centro de estética, escríbenos: lo estudiamos contigo.',
    'Hoy Recepzia está disponible para barberías. Para clínicas dentales, fisioterapia y otros negocios de citas hay lista de espera: escríbenos y te avisamos cuando abramos tu sector.')
rep('Hoy, barberías. Muy pronto clínicas dentales y fisioterapia. También encaja en talleres, restaurantes, estética o asesorías:',
    'Hoy, barberías. Para clínicas dentales, fisioterapia y otros negocios de citas hay lista de espera:')
rep('Clínica dental · muy pronto', 'Clínica dental · lista de espera')
rep('Fisioterapia · muy pronto', 'Fisioterapia · lista de espera')
rep('Muy pronto. Hoy está en producción para barberías; en dental entramos en breve. Déjanos tu contacto y te avisamos.',
    'Aún sin fecha. Hoy Recepzia está disponible para barberías. Antes de abrir clínicas tenemos que cerrar la protección de los datos de salud. Apúntate a la lista de espera y te avisamos.')
rep('Muy pronto. Hoy funciona para barberías; en fisio entramos en breve. Déjanos tu contacto y te avisamos.',
    'Aún sin fecha. Hoy Recepzia está disponible para barberías. Antes de abrir centros de salud tenemos que cerrar la protección de los datos de salud. Apúntate a la lista de espera y te avisamos.')
resub(r'Hoy Recepzia está en producción para barberías(\s*<[^>]+>)?\s*\.\s*En dental entramos(\s*<[^>]+>)?\s*muy pronto(\s*<[^>]+>)?\s*\.',
      'Hoy Recepzia está disponible para barberías. Dental está en lista de espera.', ['clinica-dental.html'], min_n=0)
resub(r'Hoy Recepzia está en producción para barberías(\s*<[^>]+>)?\s*\.\s*En fisioterapia entramos(\s*<[^>]+>)?\s*muy pronto(\s*<[^>]+>)?\s*\.',
      'Hoy Recepzia está disponible para barberías. Fisioterapia está en lista de espera.', ['fisioterapia.html'], min_n=0)
rep('Muy pronto para dental; ya funciona en barbería.', 'Dental, en lista de espera; disponible para barberías.')
rep('Muy pronto para fisio; ya funciona en barbería.', 'Fisio, en lista de espera; disponible para barberías.')
rep('Quiero que me aviséis', 'Apuntarme a la lista de espera')
rep('Barbería (dental y fisio, muy pronto)', 'Barbería (dental y fisio, en lista de espera)')
rep('(donde ya está en producción) y, muy pronto,', 'y, en lista de espera,')
rep('. ¿Taller, restaurante, estética?', '. ¿Otro negocio de citas?')
rep('Si vives de las citas, encaja. Hoy funciona en barberías; clínicas dentales y fisioterapia llegarán muy pronto.',
    'Hoy está disponible para barberías. Clínicas dentales, fisioterapia y otros sectores van a la lista de espera.')
resub(r'(<span class="tag"[^>]*>)Muy pronto(</span>)', r'\1Lista de espera\2', ['index.html'], min_n=2)
rep('Cuéntanos tu negocio y te proponemos una demo de 20 minutos, con tu agenda real delante.',
    'Cuéntanos tu negocio y te proponemos una demo de 20 minutos, con tu agenda real delante. Si no tienes barbería, te apuntamos a la lista de espera de tu sector.',
    ['contacto.html'])

# ---------- 7. Página de precios ----------
pr = 'precios.html'
resub(r'<strong([^>]*)>199 €</strong>\s*<span([^>]*)>\+IVA · 249 € con migración de datos</span>',
      r'<strong\1>' + P + r'</strong> <span\2>+IVA</span>', [pr])
resub(r'<strong([^>]*)>49 €</strong>', r'<strong\1>' + P + '</strong>', [pr])
resub(r'<strong([^>]*)>79 €</strong>\s*<span([^>]*)>/mes \+IVA</span>', r'<strong\1>Sin precio todavía</strong>', [pr])
rep('>Una recepcionista con IA<', '>Asistente con IA en tu WhatsApp<', [pr])
rep('>WhatsApp y chat web<', '>Agenda propia, clientes y equipo<', [pr])
rep('>Agenda incluida<', '>Panel con métricas e ingresos<', [pr])
rep('>Recordatorios y recuperación de huecos<', '>Lista de espera y rescate de huecos · recordatorios ' + C + '<', [pr])
rep('>Llamadas 24/7 (próximamente)<', '>Atención de llamadas (en desarrollo)<', [pr])
resub(r'<li([^>]*)>Más volumen de conversaciones</li>', '', [pr])
resub(r'<li([^>]*)>Métricas de tu negocio</li>', '', [pr])
rep('Para varias sedes o integraciones', 'Para varias sedes', [pr])
resub(r'<li([^>]*)>¿Integraciones a medida\?</li>', '', [pr])
rep('>Te lo montamos<', '>Lo vemos contigo<', [pr])
rep('Una cuota mensual, sin ataduras. Empieza hoy y te vas cuando quieras.',
    'Una puesta en marcha y una cuota mensual, sin ataduras. Los importes están por decidir.', [pr])
resub(r'"offers":\[[\s\S]*?\]\}</script>', '}</script>', [pr])

# ---------- 8. Maquetas: el asistente se presenta como IA; menú real del panel (15, 18) ----------
resub(r'(<span class="who"[^>]*><b[^>]*>)Recepzia(</b><small[^>]*>)en línea(</small>)',
      r'\1Ruby\2asistente con IA\3', ['index.html', 'barberia.html'], min_n=2)
rep('Hola, Jorge. Hoy a las 18:30 con Marco queda libre. ¿Te la reservo?',
    'Hola, Jorge. Soy Ruby, el asistente con IA de la barbería. Hoy a las 18:30 con Marco queda libre. ¿Te la reservo?',
    ['index.html', 'barberia.html'])
menu_viejo = re.compile(r'(<ul[^>]*>)<li class[^>]*>Agenda</li>.*?<li class[^>]*>Métricas</li>(</ul>)', re.S)
cid = re.search(r'<li class (data-astro-cid-[a-z0-9]+)>Agenda</li>', doc['index.html'])
if cid:
    a = cid.group(1)
    items = ['Hoy', 'Agenda', 'Clientes', 'Ruby', 'Negocio', 'Equipo', 'Ajustes', 'Ayuda']
    lis = ''.join(f'<li class="on" {a}>{t}</li>' if t == 'Agenda' else f'<li class {a}>{t}</li>' for t in items)
    doc['index.html'], k = menu_viejo.subn(lambda m: m.group(1) + lis + m.group(2), doc['index.html'])
    if not k: fallos.append('menú del panel')
else:
    fallos.append('cid menú del panel')

# ---------- 9. Bloque de aviso de IA en el inicio ----------
resub(r'(Detrás, un panel donde cada reserva queda registrada y confirmada\.</p>)',
      r'\1 <div class="rz-ia" style="margin-top:20px;max-width:720px"><strong>Tus clientes saben que hablan con una IA.</strong>'
      r'<p>En su primer mensaje, Ruby dice que es un asistente con inteligencia artificial, quién trata los datos y cómo hablar '
      r'con una persona del negocio (escribiendo PERSONA). Así cumples el Reglamento de IA y el RGPD desde el primer día. '
      r'<a href="/privacidad">Más sobre privacidad</a>.</p></div>',
      ['index.html'])

# ---------- 10. FAQ: pregunta nueva sobre IA y datos (faq y barbería) ----------
def clonar_faq(f, despues_de, pregunta, respuesta):
    t = doc[f]
    m = re.search(r'<details class="faq-item"[^>]*>\s*<summary[^>]*><span[^>]*>' + re.escape(despues_de) + r'</span>[\s\S]*?</details>', t)
    if not m:
        fallos.append(f'faq {f}: {despues_de}'); return
    bloque = m.group(0)
    nuevo = re.sub(r'(<summary[^>]*><span[^>]*>)[^<]*(</span>)', lambda x: x.group(1) + pregunta + x.group(2), bloque, count=1)
    nuevo = re.sub(r'(<div class="ans"[^>]*><p[^>]*>)[\s\S]*?(</p></div>)', lambda x: x.group(1) + respuesta + x.group(2), nuevo, count=1)
    doc[f] = t[:m.end()] + nuevo + t[m.end():]
    # Añadir también al FAQPage de JSON-LD si existe
    j = re.search(r'("@type":"FAQPage","mainEntity":\[)', doc[f])
    if j:
        txt = re.sub(r'<[^>]+>', '', respuesta).replace('"', '\\"')
        q = '{"@type":"Question","name":"%s","acceptedAnswer":{"@type":"Answer","text":"%s"}},' % (pregunta, txt)
        doc[f] = doc[f][:j.end()] + q + doc[f][j.end():]

resp_ia = ('Sí. Ruby es un asistente con inteligencia artificial y lo dice en su primer mensaje a cada cliente, junto con quién trata los datos '
           'y un enlace a la política de privacidad. Si el cliente prefiere a una persona, escribe PERSONA y avisamos al negocio. '
           'El negocio es el responsable de los datos de sus clientes y Recepzia los trata por encargo, conforme al RGPD. '
           '<a href="/privacidad">Política de privacidad</a>.')
clonar_faq('faq.html', '¿Funciona con mi WhatsApp?', '¿Mis clientes sabrán que hablan con una IA?', resp_ia)
clonar_faq('barberia.html', '¿Funciona con mi WhatsApp?', '¿Mis clientes sabrán que hablan con una IA?', resp_ia)

# ---------- 11. Privacidad: quién trata los datos cuando un cliente escribe a un negocio ----------
rep('<h2>Tus derechos</h2>',
    '<h2>Si escribes a un negocio que usa Recepzia</h2> <p>Cuando escribes por WhatsApp a una barbería que usa Recepzia, '
    'el responsable de tus datos es esa barbería; Soluciones Internet S.L. los trata por su encargo para atenderte y gestionar tus citas. '
    'Te atiende un asistente con inteligencia artificial que te lo dice en su primer mensaje, y puedes pedir hablar con una persona '
    'escribiendo PERSONA. Para generar las respuestas, los mensajes se envían a un proveedor de IA (Anthropic) ' + C + '. '
    'Más información en <a href="https://ruby.recepzia.com/privacidad">ruby.recepzia.com/privacidad</a>.</p> <h2>Tus derechos</h2>',
    ['privacidad.html'])

# ---------- 12. «En producción»: todos los negocios actuales son de prueba ----------
rep('Sectores: en producción para barberías;', 'Sectores: disponible para barberías;', ['llms.txt'])
rep('el sector donde Recepzia está en producción', 'el sector donde Recepzia está disponible', ['llms.txt'], min_n=0)

# ---------- 13. llms.txt ----------
rep('Atiende WhatsApp y chat web 24/7, agenda citas y recupera los huecos cancelados ofreciéndolos a la lista de espera por afinidad.',
    'Atiende WhatsApp con un asistente de IA que avisa de que lo es, agenda citas y ofrece los huecos cancelados a la lista de espera.', ['llms.txt'])
resub(r'- Precios \(públicos[^\n]*', '- Precios: por decidir. Ruby Pro (llamadas) llegará más adelante, sin precio todavía.', ['llms.txt'])
resub(r'clínicas dentales y fisioterapia anunciadas como "muy pronto"', 'clínicas dentales, fisioterapia y otros sectores en lista de espera', ['llms.txt'])
rep('contesta, agenda, confirma y recuerda citas', 'contesta, agenda y confirma citas', ['llms.txt'])

# ---------- 14. Marcas visibles de borrador (solo en texto del cuerpo) ----------
def marcar(html):
    partes = re.split(r'(<script[\s\S]*?</script>|<style[\s\S]*?</style>|<head>[\s\S]*?</head>|<[^>]+>)', html)
    for i, p in enumerate(partes):
        if p.startswith('<'):
            continue
        partes[i] = re.sub(r'\[(PRECIO POR DECIDIR|POR CONFIRMAR)\]', r'<mark class="rz-pendiente">[\1]</mark>', p)
    return ''.join(partes)

for f in archivos:
    doc[f] = marcar(doc[f])

if fallos:
    print('NO ENCONTRADOS (%d):' % len(fallos))
    for x in fallos: print('  -', x)
    if '--forzar' not in sys.argv:
        sys.exit(1)
for f, t in doc.items():
    open(f, 'w', encoding='utf-8').write(t)
print('OK: %d archivos escritos' % len(doc))
