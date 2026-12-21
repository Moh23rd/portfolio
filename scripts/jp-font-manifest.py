#!/usr/bin/env python3
"""Write scripts/jp-font-glyphs.json from the two Japanese font subsets.

Run this after you rebuild the subsets with pyftsubset:

    python3 scripts/jp-font-manifest.py

The check in scripts/check-site.cjs compares the Japanese text in the site
copy against this list. If the list is missing a character, rebuild the
subsets and run this script again.
"""
import json
import pathlib

from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent


def read_chars(path):
    font = TTFont(path)
    cmap = font.getBestCmap()
    return ''.join(sorted(chr(codepoint) for codepoint in cmap if codepoint >= 0x20))


def main():
    out = {
        'sans': read_chars(ROOT / 'public/fonts/moh-sans-jp-subset.woff2'),
        'display': read_chars(ROOT / 'public/fonts/moh-display-jp-subset.woff2'),
    }
    target = ROOT / 'scripts/jp-font-glyphs.json'
    target.write_text(json.dumps(out, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Wrote {target.relative_to(ROOT)}: {len(out["sans"])} body glyphs, {len(out["display"])} display glyphs')


if __name__ == '__main__':
    main()
