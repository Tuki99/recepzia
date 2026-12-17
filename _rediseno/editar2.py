"""Segunda pasada: restos que la primera no cubrió. Uso: python3 editar2.py <dir-web>"""
import sys, os, re
os.chdir(sys.argv[1])
P = '<mark class="rz-pendiente">[PRECIO POR DECIDIR]</mark>'
cambios = [
    ('clinica-dental.html', r'Hoy Recepzia está en producción para\s*(<strong[^>]*>)barberías(</strong>)\.\s*En dental entramos\s*<strong[^>]*>muy pronto</strong>\s*\.',
     r'Hoy Recepzia está disponible para \1barberías\2. Dental está en lista de espera.'),
    ('fisioterapia.html', r'Hoy Recepzia está en producción para\s*(<strong[^>]*>)barberías(</strong>)\.\s*En fisioterapia entramos\s*<strong[^>]*>muy pronto</strong>\s*\.',
     r'Hoy Recepzia está disponible para \1barberías\2. Fisioterapia está en lista de espera.'),
    ('guias/whatsapp-para-negocios-de-citas.html', r'Desde 49 €/mes, sin permanencia:', 'Precio: ' + P + ', sin permanencia:'),
    ('recepcionista-virtual.html', r'(<b[^>]*>)Confirma y recuerda(</b>)', r'\1Confirma\2'),
    ('fisioterapia.html', r'agenda sesiones, envía recordatorios y recupera', 'agenda sesiones y recupera'),
]
fallos = 0
for f, pat, new in cambios:
    t = open(f, encoding='utf-8').read()
    t2, n = re.subn(pat, new, t)
    if not n:
        print('NO:', f, pat[:60]); fallos += 1
    open(f, 'w', encoding='utf-8').write(t2)
print('fallos:', fallos)
