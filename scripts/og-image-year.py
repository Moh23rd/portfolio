#!/usr/bin/env python3
"""Print the year record that build-og-images.cjs writes into a preview image.

Usage: python3 scripts/og-image-year.py <file.png>
Prints an empty line when the file is not a PNG or has no Year record.
"""
import struct
import sys


def read_year(path):
    with open(path, 'rb') as f:
        data = f.read()
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        return ''
    offset = 8
    while offset + 12 <= len(data):
        length = struct.unpack('>I', data[offset:offset + 4])[0]
        kind = data[offset + 4:offset + 8]
        if kind == b'tEXt':
            keyword, _, text = data[offset + 8:offset + 8 + length].partition(b'\x00')
            if keyword == b'Year':
                return text.decode('latin1')
        if kind == b'IEND':
            break
        offset += 12 + length
    return ''


if __name__ == '__main__':
    print(read_year(sys.argv[1]) if len(sys.argv) > 1 else '')
