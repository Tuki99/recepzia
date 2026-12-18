#!/usr/bin/env python3
"""Importa la web publicada (HTML generado por Astro, rama rediseno-2026-12)
como código fuente Astro en web/. Uso único: python3 importar.py ORIGEN DESTINO_WEB
Separa <head> (pasa a props del layout), cabecera, pie y barra fija (componentes)
y deja el <main> de cada página en src/pages/*.astro."""
import re, sys, json, os, glob, shutil, html as H

SRC, DST = sys.argv[1], sys.argv[2]
pages = sorted(glob.glob(os.path.join(SRC, '*.html')) + glob.glob(os.path.join(SRC, 'guias', '*.html')))
pages = [p for p in pages if not os.path.basename(p).startswith('google')]

def one(pat, s, flags=re.S):
    m = re.search(pat, s, flags)
    return m.group(1) if m else None

def esc_braces(s):
    """Escapa { } en el texto de una plantilla Astro, salvo dentro de <script>/<style>."""
    out, i = [], 0
    for m in re.finditer(r'<(script|style)\b[^>]*>.*?</\1>', s, re.S):
        out.append(s[i:m.start()].replace('{', '&#123;').replace('}', '&#125;'))
        out.append(m.group(0)); i = m.end()
    out.append(s[i:].replace('{', '&#123;').replace('}', '&#125;'))
    return ''.join(out)

def inline_scripts(s):
    s = re.sub(r'<script type="module">', '<script is:inline type="module">', s)
    return re.sub(r'<script>', '<script is:inline>', s)

report = {}
for p in pages:
    rel = os.path.relpath(p, SRC).replace('\\', '/')
    name = rel[:-5]
    h = open(p, encoding='utf-8').read()
    head = one(r'<head>(.*?)</head>', h)
    body = one(r'<body[^>]*>(.*)</body>', h)
    meta = {
        'title': H.unescape(one(r'<title>(.*?)</title>', head) or ''),
        'description': H.unescape(one(r'<meta name="description" content="([^"]*)"', head) or ''),
        'canonical': one(r'<link rel="canonical" href="([^"]*)"', head),
        'ogType': one(r'<meta property="og:type" content="([^"]*)"', head),
        'ogTitle': H.unescape(one(r'<meta property="og:title" content="([^"]*)"', head) or ''),
        'ogDescription': H.unescape(one(r'<meta property="og:description" content="([^"]*)"', head) or ''),
        'robots': one(r'<meta name="robots" content="([^"]*)"', head),
    }
    extra_meta = re.findall(r'<meta property="article:[^>]*>', head)
    jsonld = re.findall(r'<script type="application/ld\+json">(.*?)</script>', head, re.S)
    css = re.findall(r'<link rel="stylesheet" href="([^"]*)"', head)
    styles = re.findall(r'<style>(.*?)</style>', head, re.S)
    # partes del body
    header = one(r'(<header class="site-header".*?</header>)', body)
    footer = one(r'(<footer class="site-footer".*?</footer>)', body)
    sticky = one(r'(<nav class="sticky-cta".*?</nav>)', body)
    main = one(r'(<main id="main">.*?</main>)', body)
    # lo que no sea skip-link, header, main, footer, sticky ni sus 2 scripts conocidos
    resto = body
    for part in (header, footer, sticky, main):
        if part: resto = resto.replace(part, '')
    resto = re.sub(r'<a href="#main" class="skip-link">Saltar al contenido</a>', '', resto)
    scripts_resto = re.findall(r'<script\b[^>]*>.*?</script>', resto, re.S)
    report[name] = {'header': hash(re.sub(r'\s+', ' ', header or '')), 'footer': hash(footer or ''),
                    'sticky': bool(sticky), 'css': css, 'styles': len(styles),
                    'scripts_fuera_main': [s[:90] for s in scripts_resto],
                    'restos': re.sub(r'<script\b.*?</script>|\s+', '', resto, flags=re.S)[:200],
                    'extra_meta': extra_meta}
    # escribir página
    out_path = os.path.join(DST, 'src', 'pages', name + '.astro')
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    depth = name.count('/')
    up = '../' * (depth + 1)
    page_css_imports = ''.join(f"import '{up}styles/legacy/{os.path.basename(c)}';\n"
                               for c in css if c.startswith('/_astro/') and 'barberia.' not in c)
    fm = (f"---\n// Importado de la web publicada (rama rediseno-2026-12). Ver web/README.md.\n"
          f"import Base from '{up}layouts/Base.astro';\n{page_css_imports}"
          f"const meta = {json.dumps(meta, ensure_ascii=False, indent=2)};\n"
          f"const jsonld = {json.dumps(jsonld, ensure_ascii=False)};\n"
          f"const extraHead = {json.dumps(''.join(extra_meta), ensure_ascii=False)};\n---\n")
    main_inner = one(r'<main id="main">(.*)</main>', main) if main else ''
    # Scripts que la web publicada dejaba fuera de </body> (HTML inválido, p. ej. el
    # formulario de contacto): pasan al final del <main>.
    tras_body = h.split('</body>', 1)[1] if '</body>' in h else ''
    for sc in re.findall(r'<script\b[^>]*>.*?</script>', tras_body, re.S):
        main_inner += '\n' + sc
    tpl = f"<Base {{...meta}} jsonld={{jsonld}} extraHead={{extraHead}} path=\"/{'' if name=='index' else name}\">\n"
    tpl += esc_braces(inline_scripts(main_inner)).strip() + "\n</Base>\n"
    for st in styles:
        tpl += "\n<style is:global>\n" + st.strip() + "\n</style>\n"
    open(out_path, 'w', encoding='utf-8').write(fm + tpl)

print(json.dumps(report, ensure_ascii=False, indent=1))
