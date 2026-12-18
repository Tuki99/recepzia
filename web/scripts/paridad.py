#!/usr/bin/env python3
"""Compara la web publicada (ORIGEN) con la construida (dist) página a página.
- <body>: secuencia de etiquetas, atributos y texto (sin data-astro-cid, sin
  contenido de <script>/<style>, con espacios normalizados).
- <head>: conjunto de <meta>, <link> no CSS, <title> y JSON-LD.
Uso: python3 scripts/paridad.py ORIGEN dist"""
import sys, os, glob, re, json
from html.parser import HTMLParser

SKIP_ATTR = re.compile(r'^data-astro-cid')
# Elementos SVG sin hijos: el original los cierra con «/>» y Astro con etiqueta de cierre
SVG_HOJAS = {'rect', 'path', 'circle', 'line', 'ellipse', 'polyline', 'polygon', 'use', 'stop'}

class Tok(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.head, self.body, self.where, self.raw = [], [], 'head', None
    def handle_starttag(self, tag, attrs):
        if tag == 'body': self.where = 'body'; return
        a = tuple(sorted((k, v or '') for k, v in attrs if not SKIP_ATTR.match(k)))
        if tag in ('script', 'style'):
            self.raw = (tag, dict(a))
            if tag == 'script' and dict(a).get('type') != 'application/ld+json':
                self.raw = (tag, None)  # los JS se comparan aparte (bundle)
            return
        if tag == 'link' and dict(a).get('rel') in ('stylesheet', 'modulepreload'): return
        (self.head if self.where == 'head' else self.body).append(('<', tag, a))
    def handle_startendtag(self, tag, attrs): self.handle_starttag(tag, attrs)
    def handle_endtag(self, tag):
        if tag in ('script', 'style'): self.raw = None; return
        if tag in ('head', 'html', 'body') or tag in SVG_HOJAS: return
        if self.where == 'body': self.body.append(('>', tag))
    def handle_data(self, d):
        if self.raw is not None:
            if self.raw[0] == 'script' and self.raw[1] is not None:
                self.head.append(('ld', json.dumps(json.loads(d), sort_keys=True)))
            return
        t = ' '.join(d.split())
        if t:
            tgt = self.head if self.where == 'head' else self.body
            if tgt and tgt[-1][0] == 't': tgt[-1] = ('t', tgt[-1][1] + ' ' + t)
            else: tgt.append(('t', t))
    def handle_comment(self, d): pass

def toks(path):
    p = Tok(); p.feed(open(path, encoding='utf-8').read()); return p

src, dist = sys.argv[1], sys.argv[2]
fallos = 0
for f in sorted(glob.glob(os.path.join(src, '*.html')) + glob.glob(os.path.join(src, 'guias', '*.html'))):
    rel = os.path.relpath(f, src)
    if rel.startswith('google'): continue
    g = os.path.join(dist, rel)
    if not os.path.exists(g):
        print(f'FALTA  {rel}'); fallos += 1; continue
    a, b = toks(f), toks(g)
    hs = sorted(map(repr, a.head)) == sorted(map(repr, b.head))
    bs = a.body == b.body
    if hs and bs:
        print(f'OK     {rel}')
        continue
    fallos += 1
    print(f'DIFF   {rel}  head={"ok" if hs else "distinto"} body={"ok" if bs else "distinto"}')
    if not hs:
        sa, sb = set(map(repr, a.head)), set(map(repr, b.head))
        for x in sorted(sa - sb)[:5]: print('   - head', x[:160])
        for x in sorted(sb - sa)[:5]: print('   + head', x[:160])
    if not bs:
        for i, (x, y) in enumerate(zip(a.body, b.body)):
            if x != y:
                print(f'   body[{i}] publicado: {str(x)[:160]}')
                print(f'   body[{i}] nuevo    : {str(y)[:160]}')
                break
        else:
            print(f'   longitudes {len(a.body)} vs {len(b.body)}')
print(f'\n{fallos} páginas con diferencias')
sys.exit(1 if fallos else 0)
