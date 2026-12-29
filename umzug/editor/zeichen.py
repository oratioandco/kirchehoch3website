# Keeps only the signs the editor names: python3 -I zeichen.py font.woff2 names.txt out.woff2
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

source, names, out = sys.argv[1:4]
font = TTFont(source)
have = set(font.getGlyphOrder())
wanted = set(open(names, encoding='utf8').read().split())
liga = {}
cmap = {g: chr(c) for c, g in font.getBestCmap().items()}
for lookup in font['GSUB'].table.LookupList.Lookup:
    for table in lookup.SubTable:
        table = getattr(table, 'ExtSubTable', table)
        for first, sets in getattr(table, 'ligatures', {}).items():
            for one in sets:
                word = ''.join(cmap.get(g, '?') for g in [first, *one.Component])
                liga[word] = one.LigGlyph
keep = sorted(w for w in wanted if w in liga)
options = subset.Options(flavor='woff2', layout_closure=False, notdef_outline=True)
tool = subset.Subsetter(options)
tool.populate(glyphs=[liga[w] for w in keep], text='abcdefghijklmnopqrstuvwxyz0123456789_ ')
tool.subset(font)
subset.save_font(font, out, options)
print(len(keep), 'Zeichen')
