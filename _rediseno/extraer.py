import sys, re, glob, html, os
os.chdir(sys.argv[1])
for f in sorted(glob.glob('*.html') + glob.glob('guias/*.html')):
    if f.startswith('google'): continue
    t = open(f, encoding='utf-8').read()
    t = re.sub(r'<(script|style)[\s\S]*?</\1>', '', t)
    t = re.sub(r'<svg[\s\S]*?</svg>', '', t)
    t = re.sub(r'<(br|/p|/li|/h[1-6]|/div|/tr|/summary|/dt|/dd|/a)[^>]*>', '\n', t)
    t = re.sub(r'<[^>]+>', ' ', t)
    t = html.unescape(t)
    lines = [re.sub(r'\s+', ' ', l).strip() for l in t.split('\n')]
    lines = [l for l in lines if l]
    print('\n########## ' + f)
    print('\n'.join(lines))
