"""Junta o build dos mockups num único HTML: design/projetos-mockups.html.
Uso: npx vite build --config design/vite.config.mjs && python3 design/inline.py <pasta-do-build>"""
import base64, glob, os, re, sys

out = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
h = open(os.path.join(out, 'index.html')).read()
js = open(glob.glob(os.path.join(out, 'assets/*.js'))[0]).read().replace('</script', '<\\/script')
css = open(glob.glob(os.path.join(out, 'assets/*.css'))[0]).read()
fav = open(os.path.join(here, '../public/favicon.svg'), 'rb').read()
h = re.sub(r'<script type="module" crossorigin src="[^"]+"></script>', '', h)
h = re.sub(r'<link rel="stylesheet" crossorigin href="[^"]+">', lambda m: '<style>' + css + '</style>', h)
h = re.sub(r'<link rel="icon" href="[^"]+" />', lambda m: '<link rel="icon" href="data:image/svg+xml;base64,' + base64.b64encode(fav).decode() + '" />', h)
h = h.replace('</body>', '<script type="module">' + js + '</script>\n</body>')
open(os.path.join(here, 'projetos-mockups.html'), 'w').write(h)
print('ok', len(h))
