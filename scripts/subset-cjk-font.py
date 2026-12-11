"""Subset Noto Serif SC (思源宋体) for OpenPH's display font.

Writes two woff2 files plus their unicode-range strings:
  site   = every CJK character in web/*.html and web/assets/*.js
  common = the rest of the 3,755 most common hanzi (GB2312 level 1), downloaded only when needed

Usage (needs: pip install fonttools brotli; NotoSerifSC[wght].ttf from github.com/google/fonts, ofl/notoserifsc):
  python3 scripts/subset-cjk-font.py NotoSerifSC[wght].ttf web /tmp/out

Then copy the files into web/assets/fonts/ under a NEW version suffix (…-site-v2.woff2):
fonts are served with a 30-day immutable cache, so reusing a filename would keep old subsets.
Update the two "OpenPH Serif SC" @font-face rules in web/assets/styles.css (src + unicode-range
from site.range / common.range).
"""
import sys, glob, re, os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
src, webdir, outdir = sys.argv[1:4]
txt = ""
for f in glob.glob(webdir + "/*.html") + glob.glob(webdir + "/assets/*.js"):
    txt += open(f, encoding="utf-8").read()
def cjk(c):
    o = ord(c)
    return (0x3000 <= o <= 0x303F or 0x3400 <= o <= 0x9FFF or 0xFF00 <= o <= 0xFFEF or o in (0x2014, 0x2026, 0x201C, 0x201D, 0x2018, 0x2019, 0x00B7))
A = sorted({c for c in txt if cjk(c)})
# GB2312 level 1 (3755 most common hanzi) + CJK punctuation rows, minus A
lvl1 = set()
for hi in range(0xB0, 0xD8):
    for lo in range(0xA1, 0xFF):
        try: lvl1.add(bytes([hi, lo]).decode("gb2312"))
        except UnicodeDecodeError: pass
for lo in range(0xA1, 0xFF):
    for hi in (0xA1, 0xA3):
        try: lvl1.add(bytes([hi, lo]).decode("gb2312"))
        except UnicodeDecodeError: pass
B = sorted((lvl1 - set(A)))
font = TTFont(src)
font = instancer.instantiateVariableFont(font, {"wght": (400, 700)})
tmp = outdir + "/_tmp.ttf"; font.save(tmp)
def ranges(chars):
    cps = sorted(ord(c) for c in chars); out = []; s = p = cps[0]
    for c in cps[1:]:
        if c == p + 1: p = c; continue
        out.append((s, p)); s = p = c
    out.append((s, p))
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in out)
for name, chars in (("site", A), ("common", B)):
    opts = subset.Options(); opts.flavor = "woff2"; opts.layout_features = ["*"]; opts.name_IDs = ["*"]; opts.notdef_outline = True
    f = TTFont(tmp); s = subset.Subsetter(opts); s.populate(unicodes=[ord(c) for c in chars]); s.subset(f)
    path = f"{outdir}/noto-serif-sc-{name}-wght.woff2"; f.flavor = "woff2"; f.save(path)
    open(f"{outdir}/{name}.range", "w").write(ranges(chars))
    print(name, len(chars), "chars", os.path.getsize(path) // 1024, "KB")
os.remove(tmp)
