import os, json, base64, re, html
os.chdir(os.path.dirname(os.path.abspath(__file__)))
R=lambda p:open(p,encoding='utf-8').read()
B64=lambda p:base64.b64encode(open(p,'rb').read()).decode()
L='assets/letter/'
# high-quality lettering fonts (SIL OFL). Vazirmatn reuses the UI @font-face data (no duplicate bytes).
letter=[
  {'k':'وزیرمتن','css':'Vazirmatn','faces':[[400,None],[700,None]]},
  {'k':'ساحل','css':'Sahel','faces':[[400,None],[700,None]]},
  {'k':'شبنم','faces':[[400,B64(L+'Shabnam-Regular.woff2')],[700,B64(L+'Shabnam-Bold.woff2')]]},
  {'k':'استعداد','css':'Estedad','faces':[[400,None],[700,None]]},
  {'k':'لاله‌زار','bold':1,'faces':[[400,B64(L+'Lalezar-Regular.woff2')]]},
]
def wnfmt(s):
    s = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', r'\1', s)      # markdown link -> its text
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'`([^`]+)`', r'<code>\1</code>', s)
    return s

def whatsnew():
    """this version's CHANGELOG section, for the «تازه‌ها» dialog"""
    ver = json.loads(R('package.json'))['version']
    try:
        md = open('../CHANGELOG.md', encoding='utf-8').read()
    except OSError:
        return {'version': ver, 'groups': []}
    m = re.search(r'^##[ \t]+' + re.escape(ver) + r'[ \t]*$', md, re.M)
    if not m:
        return {'version': ver, 'groups': []}
    rest = md[m.end():]
    nxt = re.search(r'^##[ \t]', rest, re.M)
    if nxt:
        rest = rest[:nxt.start()]
    groups = []
    for line in rest.splitlines():
        s = line.strip()
        if s.startswith('### '):
            groups.append({'h': wnfmt(s[4:].strip()), 'items': []})
        elif s.startswith('- ') or s.startswith('* '):
            if not groups:
                groups.append({'h': '', 'items': []})
            groups[-1]['items'].append(wnfmt(s[2:].strip()))
        elif s and groups and groups[-1]['items']:      # a wrapped bullet line
            groups[-1]['items'][-1] += ' ' + wnfmt(s)
    return {'version': ver, 'groups': [g for g in groups if g['items']]}

js='\n'.join(R(f).rstrip('\n') for f in ('builtin-fonts.js','android-bridge.js','app.js','extras.js','ai.js','ai2.js','mobile.js','update.js','whatsnew.js'))+'\n'
js='window.MS_WHATS_NEW='+json.dumps(whatsnew(),ensure_ascii=False,separators=(',',':'))+'\n'+js
PH='/*@@LETTERFONTS@@*/[]'
assert js.count(PH)==1, 'placeholder missing'
js=js.replace(PH, json.dumps(letter,ensure_ascii=False,separators=(',',':')))
meta = '<meta name="ms-version" content="' + json.loads(R('package.json'))['version'] + '">'
assert R('head.html').count('</head>')==1 and meta not in R('head.html')
assert R('head.html').count('Content-Security-Policy')==1, 'head.html must contain exactly one CSP meta tag'
out = R('head.html').replace('</head>', meta + '</head>') + '<style>' + R('app.css') + '</style>' + R('mid.html') + '<body class="noPages">' + R('app.body.html') + '<script>' + js + '</script>' + R('tail.html')
open('build/index.html','w',encoding='utf-8').write(out)
print('built', os.path.getsize('build/index.html'))
