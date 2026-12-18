#!/usr/bin/env python3
"""Genera Header/Footer/StickyCta.astro y el layout Base.astro a partir de una
página publicada (guias.html, que no tiene ningún enlace activo).
Uso único: python3 componentes.py ORIGEN DESTINO_WEB"""
import re, sys, os

SRC, DST = sys.argv[1], sys.argv[2]
h = open(os.path.join(SRC, 'guias.html'), encoding='utf-8').read()
body = re.search(r'<body[^>]*>(.*)</body>', h, re.S).group(1)

def grab(pat):
    return re.search(pat, body, re.S).group(1)

header = grab(r'(<header class="site-header".*?</header>)')
menu_js = grab(r'</header>\s*<script type="module">(.*?)</script>')
footer = grab(r'(<footer class="site-footer".*?</footer>)')
sticky = grab(r'(<nav class="sticky-cta".*?</nav>)')
sticky_js = grab(r'</nav>\s*<script type="module">(.*?)</script>\s*$')

def esc(s):
    return s.replace('{', '&#123;').replace('}', '&#125;')

# Enlaces internos de la cabecera: aria-current según la ruta
header_t = re.sub(r'<a href="(/[a-z0-9\-/]*)" data-astro-cid-3ef6ksr2>',
                  lambda m: '<a href="%s" aria-current={cur("%s")} data-astro-cid-3ef6ksr2>' % (m.group(1), m.group(1)),
                  esc(header))
comp = os.path.join(DST, 'src', 'components')
os.makedirs(comp, exist_ok=True)
open(os.path.join(comp, 'Header.astro'), 'w', encoding='utf-8').write(
    "---\n// Cabecera común. Marca aria-current en el enlace de la página actual.\n"
    "interface Props { path: string }\nconst { path } = Astro.props;\n"
    "const cur = (href: string) => (href !== '/' && path === href ? 'page' : undefined);\n---\n"
    + header_t + "\n<script>\n" + menu_js + "\n</script>\n")
open(os.path.join(comp, 'Footer.astro'), 'w', encoding='utf-8').write(
    "---\n// Pie común.\n---\n" + esc(footer) + "\n")
open(os.path.join(comp, 'StickyCta.astro'), 'w', encoding='utf-8').write(
    "---\n// Barra fija inferior en móvil (WhatsApp / Llamar).\n---\n" + esc(sticky) + "\n<script>\n" + sticky_js + "\n</script>\n")
print('ok componentes')
