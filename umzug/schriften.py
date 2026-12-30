"""Cuts the three faces of "KH3 Serif" for the website: 400, 400 italic and 700, as small woff2 files in fonts/.

    pip install fonttools brotli
    python3 umzug/schriften.py FOLDER

FOLDER holds PlayfairDisplay-400-normal.ttf and PlayfairDisplay-400-italic.ttf (Google Fonts, SIL OFL 1.1) and Hoch3Serif-700-normal.ttf,
the bold of the printed flyers: the same typeface in 700, set tight (20 of 1000 off every letter), so it needs no letter-spacing here.
- Figures are as tall as capitals in all three. The church is called "hoch 3": its 3 stands on the line, as in the logo.
- The italic has only a swash "J" with a crossbar, and in a date that reads as an "F" ("3. Fanuar"). So the "J" comes from the
  upright and leans like the rest of the face; the "Z", which has the same swash, too.
- "g" and "t" stand a little further apart: the ear of the g ran into the crossbar of the t, in the largest word of a page ("Predigten.").
- Only the characters the website uses, and only the features a browser needs.
"""
import math
import sys
from pathlib import Path

from fontTools import subset
from fontTools.otlLib.builder import buildLookup, buildPairPosGlyphs, buildValue
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

SOURCE, TARGET = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'fonts'
SIGNS = [*range(0x20, 0x7F), *map(ord, '\u00a0§©«®·»ÄÉÖÜßàáäçèéñöü–—‘’‚“”„•…€')]
LEAN = math.tan(math.radians(14))      # the angle of the italic
BACK = -77                             # how far its capitals stand to the left of the upright ones


def lining(font):
    """What "lnum" would do becomes what the figures are."""
    tall = {}
    features = font['GSUB'].table.FeatureList.FeatureRecord
    for number in {i for r in features if r.FeatureTag == 'lnum' for i in r.Feature.LookupListIndex}:
        for table in font['GSUB'].table.LookupList.Lookup[number].SubTable:
            tall.update(getattr(getattr(table, 'ExtSubTable', table), 'mapping', {}))
    for table in {id(t.cmap): t for t in font['cmap'].tables}.values():
        for digit in range(0x30, 0x3A):
            if digit in table.cmap:
                table.cmap[digit] = tall.get(table.cmap[digit], table.cmap[digit])


def plain(font, upright):
    glyphs = upright.getGlyphSet()
    for letter in 'JZ':
        pen = TTGlyphPen(None)
        glyphs[letter].draw(TransformPen(pen, (1, 0, LEAN, 1, BACK, 0)))
        font['glyf'][letter] = drawn = pen.glyph()
        drawn.recalcBounds(font['glyf'])
        font['hmtx'].metrics[letter] = (upright['hmtx'][letter][0], drawn.xMin)


def apart(font, left, right, by):
    """One more pair for the kerning, as part of the font: so it also holds for words somebody types later."""
    table = font['GPOS'].table
    pair = {(left, right): (buildValue({'XAdvance': by}), None)}
    table.LookupList.Lookup.append(buildLookup(buildPairPosGlyphs(pair, font.getReverseGlyphMap())))
    table.LookupList.LookupCount = len(table.LookupList.Lookup)
    for record in table.FeatureList.FeatureRecord:
        if record.FeatureTag == 'kern':
            record.Feature.LookupListIndex.append(table.LookupList.LookupCount - 1)
            record.Feature.LookupCount += 1


def cut(source, name, weight, italic=False):
    font = TTFont(SOURCE / source)
    lining(font)
    if italic:
        plain(font, TTFont(SOURCE / 'PlayfairDisplay-400-normal.ttf'))
    options = subset.Options()
    options.layout_features = ['kern', 'liga', 'calt', 'locl', 'ccmp']
    options.name_IDs, options.hinting, options.notdef_outline, options.flavor = [0, 1, 2, 3, 4, 5, 6, 13, 14], False, True, 'woff2'
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=SIGNS)
    cutter.subset(font)
    apart(font, 'g', 't', 35)
    style = f'{weight}{" italic" if italic else ""}'
    for number, value in {1: 'KH3 Serif', 2: style, 3: f'KH3 Serif {style}', 4: f'KH3 Serif {style}', 6: f'KH3Serif-{style}'.replace(' ', '')}.items():
        font['name'].setName(value, number, 3, 1, 0x409)
    font['name'].names = [n for n in font['name'].names if n.platformID == 3]
    font.flavor = 'woff2'
    font.save(TARGET / name)
    print(name, (TARGET / name).stat().st_size)


cut('PlayfairDisplay-400-normal.ttf', 'kh3-serif-400.woff2', 400)
cut('PlayfairDisplay-400-italic.ttf', 'kh3-serif-400-italic.woff2', 400, italic=True)
cut('Hoch3Serif-700-normal.ttf', 'kh3-serif-700.woff2', 700)
