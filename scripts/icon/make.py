"""HydroCore app icons: three designs around the logo mark. Usage: python3 make.py sheet | python3 make.py <a|b|c> <folder>, a in dark and b in light"""
import sys
from playwright.sync_api import sync_playwright
OUT = 'M208.5 44.5L385.5 145.5A118 118 0 0 1 393.7 345.4L244.7 447.4A118 118 0 0 1 61.1 366.1L33.1 163.1A118 118 0 0 1 208.5 44.5Z'
INN = 'M196.6 65.4L373.6 166.4A94 94 0 0 1 380.1 325.6L231.1 427.6A94 94 0 0 1 84.9 362.8L56.9 159.8A94 94 0 0 1 196.6 65.4Z'
SQ = 'M512 256C512 462 462 512 256 512S0 462 0 256 50 0 256 0 512 50 512 256Z'  # soft square
def mark(s): return f'<g transform="translate({256-243*s+4*s} {256-246*s}) scale({s})">'
def svg(k, small=False, full=False):
    w = 62 if small else 48
    shape = '<rect width="512" height="512"/>' if full else f'<path d="{SQ}"/>'
    s = .60 if full else .72 if small else .68
    if k == 'a':  # deep glass with two liquids
        d = '''<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b3a78"/><stop offset=".55" stop-color="#0d1c3f"/><stop offset="1" stop-color="#070f24"/></linearGradient>
<radialGradient id="glow" cx=".3" cy=".1" r=".9"><stop offset="0" stop-color="#5fb8ff" stop-opacity=".55"/><stop offset="1" stop-color="#5fb8ff" stop-opacity="0"/></radialGradient>
<linearGradient id="ring" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#f4ffd9"/><stop offset=".5" stop-color="#c8f560"/><stop offset="1" stop-color="#7fc400"/></linearGradient>
<linearGradient id="org" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5cd0ff"/><stop offset="1" stop-color="#1477e0"/></linearGradient><linearGradient id="aq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9f03c"/><stop offset="1" stop-color="#5fa800"/></linearGradient>'''
        body = f'''<g fill="url(#bg)">{shape}</g><g fill="url(#glow)">{shape}</g>{mark(s)}<g clip-path="url(#in)"><rect width="487" height="501" fill="#0a1734" opacity=".55"/><path d="M-20 215Q100 160 215 215T460 205V520H-20Z" fill="url(#org)"/><path d="M-20 300Q90 345 215 295T460 290V520H-20Z" fill="url(#aq)"/></g><path d="{OUT}" fill="none" stroke="url(#ring)" stroke-width="{w}" stroke-linejoin="round"/></g>'''
    elif k == 'b':  # light, porcelain
        d = '''<linearGradient id="bg" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9e3f1"/></linearGradient><linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a4d9c"/><stop offset="1" stop-color="#0c1c46"/></linearGradient>
<linearGradient id="aq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b4ee35"/><stop offset="1" stop-color="#76bd00"/></linearGradient>'''
        body = f'''<g fill="url(#bg)">{shape}</g>{'' if full else f'<path d="{SQ}" fill="none" stroke="#b8c6da" stroke-width="5"/>'}{mark(s)}<g clip-path="url(#in)"><path d="M-20 262Q90 205 215 262T460 250V520H-20Z" fill="url(#aq)"/></g><path d="{OUT}" fill="none" stroke="url(#ring)" stroke-width="{w}" stroke-linejoin="round"/></g>'''
    else:  # bold lime
        d = '''<linearGradient id="bg" x1="0" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#d3ff5e"/><stop offset=".55" stop-color="#9be01b"/><stop offset="1" stop-color="#58a800"/></linearGradient><linearGradient id="fill" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#17346f"/><stop offset="1" stop-color="#081226"/></linearGradient>
<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset="1" stop-color="#d9ff8c"/></linearGradient>'''
        body = f'''<g fill="url(#bg)">{shape}</g>{mark(s*1.04)}<path d="{OUT}" fill="url(#fill)" stroke="url(#fill)" stroke-width="{w}" stroke-linejoin="round"/><g clip-path="url(#in)"><path d="M-40 285Q85 225 215 285T500 270" fill="none" stroke="url(#w)" stroke-width="{46 if small else 34}" stroke-linecap="round"/></g></g>'''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><clipPath id="in"><path d="{INN}"/></clipPath>{d}</defs>{body}</svg>'
def scoped(k, n, **o):
    s = svg(k, **o)
    for i in ('bg', 'glow', 'ring', 'org', 'aq', 'fill', 'w', 'in'): s = s.replace(f'id="{i}"', f'id="{i}{n}"').replace(f'url(#{i})', f'url(#{i}{n})')
    return s
def shots(items):
    with sync_playwright() as p:
        b = p.chromium.launch(); g = b.new_page()
        for html, w, h, path, clear in items:
            g.set_viewport_size({'width': w, 'height': h}); g.set_content(f'<style>*{{margin:0;box-sizing:border-box}}svg{{display:block}}</style>{html}'); g.screenshot(path=path, omit_background=clear)
        b.close()
if __name__ == '__main__':
    if sys.argv[1] == 'sheet':
        n = 0; cols = ''
        for k, t in (('a', 'A  Two liquids'), ('b', 'B  Light'), ('c', 'C  Lime')):
            n += 10
            def ic(px, i, sm=False): return f'<div style="width:{px}px;height:{px}px">{scoped(k, n+i, small=sm)}</div>'
            desk = lambda bg, i, fg: f'<div style="background:{bg};border-radius:14px;padding:18px 0;display:flex;gap:26px;justify-content:center;align-items:end">' + ''.join(f'<div style="text-align:center;color:{fg};font:12px Segoe UI,Arial">{ic(px, i+j, px <= 48)}</div>' for j, px in enumerate((64, 48, 32, 24))) + '</div>'
            cols += f'<div style="flex:1;display:flex;flex-direction:column;gap:18px"><div style="font:600 22px Arial;color:#0f172a">{t}</div><div style="display:flex;justify-content:center;filter:drop-shadow(0 14px 22px rgba(15,23,42,.28))">{ic(250, 0)}</div>{desk("linear-gradient(135deg,#2c6fbb,#7db7e8)", 1, "#fff")}{desk("#111827", 5, "#fff")}</div>'
        shots([(f'<div style="width:1080px;height:600px;background:#eef2f7;padding:34px;display:flex;gap:34px">{cols}</div>', 1080, 600, '/home/claude/out/hydrocore-icons.png', False)])
    else:
        k, pub = sys.argv[1], f'/home/claude/hydra_project/public/hydrocore/app/{sys.argv[2]}/'
        it = [(f'<div style="width:{px}px">{svg(k, small=px <= 48)}</div>', px, px, f'{pub}icon-{px}.png', True) for px in (32, 48, 96, 192, 256, 512)]
        shots(it + [(f'<div style="width:512px">{svg(k, full=True)}</div>', 512, 512, f'{pub}maskable-512.png', False)])
        open(f'{pub}icon.svg', 'w').write(svg(k))
