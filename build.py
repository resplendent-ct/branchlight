"""Rebuild the offline, self-contained HTML. No dependencies or network."""
from pathlib import Path
import sys
root=Path(__file__).resolve().parent
dest=Path(sys.argv[1]) if len(sys.argv)>1 else root/'Branchlight.html'
text=(root/'src'/'shell.html').read_text(encoding='utf-8')
watch=(root/'bin'/'watch.cjs').read_text(encoding='utf-8')
assert watch.count("require('../src/engine.js')")==1 and '</script' not in watch.lower()
text=text.replace('@@WATCH@@',watch)
for slot,name in [('NOTICES','notices.txt'),('STYLE','app.css'),('ENGINE','engine.js'),('DEMO','demo.js'),('GUARD','guard.py'),('REPORT','report.js'),('UI','ui.js')]:
    part=(root/'src'/name).read_text(encoding='utf-8')
    if slot=='STYLE':
        part+='\n'+(root/'src'/'workbench.css').read_text(encoding='utf-8')
        part+='\n'+(root/'src'/'appearance.css').read_text(encoding='utf-8')
        part+='\n'+(root/'src'/'studio.css').read_text(encoding='utf-8')
    if slot=='UI':
        part=part.replace('/* TRACE_CONTROLLER */','\n'.join((root/'src'/fn).read_text(encoding='utf-8') for fn in ('trace.js','studio.js','panels.js','ttl.js')))
    assert '</script' not in part.lower() and '</style' not in part.lower()
    text=text.replace('@@'+slot+'@@',part)
assert '@@' not in text
dest.write_text(text,encoding='utf-8')
print(dest.name,dest.stat().st_size)
