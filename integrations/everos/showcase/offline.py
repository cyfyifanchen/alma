"""Pack the real read-only sample as one HTML file with no network fetches."""
import base64
import html
import sys
from pathlib import Path

public, destination = map(Path, sys.argv[1:])
demo = public / 'try'
page = (demo / 'index.html').read_text()
wasm = base64.b64encode((demo / 'demo.wasm.gz').read_bytes()).decode('ascii')
runtime = (demo / 'wasm_exec.js').read_text()
assert '</script' not in runtime.lower()
page = page.replace('<script src="wasm_exec.js"></script>', '<script>' + runtime + '</script>')
start = page.index("   const response=await fetch(")
end = page.index("   const binary=", start)
page = page[:start] + "   const bytes=Uint8Array.from(atob('" + wasm + "'),c=>c.charCodeAt(0));\n" + page[end:]
page = page.replace('</style>', """
body>.mygo-window{top:58px!important}
header{position:fixed;inset:0 0 auto;height:58px;display:flex;align-items:center;padding:0 max(12px,calc((100vw - 836px)/2));gap:16px;font-size:14px;background:#f7f8f2}
header strong{font-size:18px;margin-right:auto;letter-spacing:-.055em}
@media(max-width:435px){header{font-size:12px;gap:10px}header strong{font-size:16px}}
</style>""")
page = page.replace('<body>', '''<body>
<header><strong>Alma × EverOS</strong>
<a id="switch" href="?lang=zh">中文</a>
<a id="results" href="https://cyfyifanchen.github.io/alma/" target="_blank" rel="noopener">Comparison ↗</a></header>
''').replace('href="../"', 'href="https://cyfyifanchen.github.io/alma/"')
page = page.replace("progress.querySelector('a').href='../?lang=zh';", """
   progress.querySelector('a').href='https://cyfyifanchen.github.io/alma/zh/';
   document.getElementById('switch').href='?lang=en';
   document.getElementById('switch').textContent='English';
   const results = document.getElementById('results');
   results.href=progress.querySelector('a').href;
   results.textContent='在线对照 ↗';""")
page = page.replace('</body>', '<pre hidden id="licenses">' + html.escape((public / 'licenses.txt').read_text()) + '</pre>\n</body>')
assert "fetch('demo.wasm.gz')" not in page
destination.write_text(page, encoding='utf-8')
