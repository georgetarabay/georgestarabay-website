"""Build the design samples (/a/, /b/, /c/; /d/ is hand-built in public/d/) from the live index.html, so content stays identical.
Run: python3 scripts/build-samples.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'public'
src = (root / 'index.html').read_text()
SAMPLES = {
  'a': ('Cinematic Champagne', 'Double Play', 'family=Fraunces:opsz,wght@9..144,300..700'),
  'b': ('Editorial Sunset', 'Studio Herrström', 'family=Instrument+Serif'),
  'c': ('Happy Cobalt', 'Caffè Design', 'family=Bricolage+Grotesque:opsz,wght@12..96,400..800'),
}
for key, (name, ref, font) in SAMPLES.items():
    h = src
    h = re.sub(r'(href|src)="(assets/|writing/)', r'\1="../\2', h)
    h = h.replace('url("assets/', 'url("../assets/')
    h = re.sub(r'href="style\.css\?v=(\d+)"', lambda m: f'href="../style.css?v={m.group(1)}">\n  <link rel="stylesheet" href="../samples/base.css?v={m.group(1)}">\n  <link rel="stylesheet" href="../samples/{key}.css?v={m.group(1)}"', h)
    h = h.replace('family=Cormorant+Garamond', font + '&family=Cormorant+Garamond')
    h = h.replace('<body class="home">', f'<body class="home sample sample-{key}">')
    h = re.sub(r'<title>[^<]*</title>', f'<title>Sample {key.upper()} · {name} · Georges Tarabay</title>', h)
    h = h.replace('<meta name="description"', '<meta name="robots" content="noindex">\n  <meta name="description"')
    links = ''.join(f'<a href="../{k}/"{" aria-current=\"page\"" if k == key else ""}>{k.upper()}</a>' for k in [*SAMPLES, 'd', 'e'])
    switch = f'<nav class="sample-switch" aria-label="Design samples"><span>Sample {key.upper()}: {name}, inspired by {ref}</span>{links}<a href="../">Current</a></nav>\n'
    h = h.replace('<footer class="footer">', switch + '<footer class="footer">')
    out = root / key
    out.mkdir(exist_ok=True)
    (out / 'index.html').write_text(h)
    print('built', key)
