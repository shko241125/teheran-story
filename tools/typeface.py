"""Build a local variable type subset. Requires fonttools[woff] and npm ci.

The original is licensed under SIL OFL 1.1 with a reserved family name.
Both name tables and CSS use a new, non-reserved family for the subset.
The OFL, authorship, trademark credits and source URL stay with the game.
No game runtime or npm build requires Python.
"""
from pathlib import Path
from hashlib import sha256
from fontTools.ttLib import TTFont
from fontTools import subset
import re

base=Path(__file__).resolve().parent.parent
file=base/'node_modules/@fontsource-variable/pretendard/files/pretendard-latin-wght-normal.woff2'
if sha256(file.read_bytes()).hexdigest()!='9599f12fd42fc0bce1cd50b47a0c022e108d7aa64dd0d1bb0ed44f3282d900b4':
    raise ValueError('Review the upstream font names and licence before updating the subset.')
sources=[base/'index.html',base/'public/credits.html',base/'public/updates.html',base/'public/city/world.json',base/'public/city/cits.json']
sources+=[f for f in (base/'src').rglob('*') if f.suffix in {'.ts','.css','.json','.html'}]
chars=set(range(32,127))
chars.update(ord(c) for c in '…“”‘’ ·–—▲▼←↖↑↗→↘↓↙×℃°©')
for source in sources:
    text=source.read_text(encoding='utf-8')
    chars.update(ord(c) for c in text if c.isprintable())
    chars.update(int(x,16) for x in re.findall(r'\\u([\dA-Fa-f]{4})',text))
font=TTFont(file,recalcTimestamp=False)
all_codes=set(font.getBestCmap())
needed=chars&all_codes
opts=subset.Options()
opts.name_IDs=['*']
opts.name_languages=['*']
opts.name_legacy=True
sub=subset.Subsetter(options=opts)
sub.populate(unicodes=needed)
sub.subset(font)
names=font['name']
for row in names.names:
    i=row.nameID
    if i in [0,7,8,9,10,11,12,13,14]:continue
    value=row.toUnicode()
    if i in (1,4,16,21,25):value='THRKR'
    if i==3:value='1.309;THR;THRKR'
    if i==6:value='THRKR-Regular'
    if 'retendard' in value or '프리텐다드' in value:
        value='THRKR'+(('-'+value.split('-')[-1]) if '-' in value else '')
    row.string=value.encode(row.getEncoding())
out=base/'public/fonts/THRKR.woff2'
font.flavor='woff2'
font.save(out)
built=TTFont(out)
assert not needed.difference(built.getBestCmap())
assert all(built['name'].getDebugName(k) for k in [0,1,3,4,6,13,14])
assert built['name'].getDebugName(1)=='THRKR'
assert any(axis.axisTag=='wght' for axis in built['fvar'].axes)
assert (base/'public/fonts/Pretendard-OFL.txt').exists()
print('glyph coverage',len(needed),'of',len(all_codes),'size',file.stat().st_size,'to',out.stat().st_size,'fallback',sorted(chars-needed))
