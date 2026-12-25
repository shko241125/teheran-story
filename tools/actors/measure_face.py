"""Check the dimensional references for Han Isol, never import mesh topology.

Usage: python tools/actors/measure_face.py canonical_face_model.obj
See docs/ISOL.md for the upstream file, its license and the artist's choices.
"""
from hashlib import sha256
from math import dist
from pathlib import Path
import sys


def measurements(source):
    raw = source.read_bytes()
    if sha256(raw).hexdigest() != '8bac80443397e113f41a8b565ea72c59390bc031d9defab289dba7bc0c54e618':
        raise ValueError('Expected the reference OBJ with known landmark indices')
    v = [[float(n) * 10 for n in line.split()[1:4]]
         for line in raw.splitlines() if line.startswith(b'v ')]
    if len(v) != 468:
        raise ValueError('Wrong landmark count')
    jaw = abs(v[172][0] / v[234][0])
    # Match half of the difference in jaw taper, retain the actor's temples.
    half = round((51.1 + 72 * jaw) / 2, 1)
    aperture = dist(v[33], v[133])
    return {'jaw / temple': round(jaw, 4), 'Isol half jaw mm': half,
            'canthus distance mm': round(aperture, 2),
            'Isol half eye mm': round((14.82 + aperture / 2) / 2, 2),
            'inner canthal width mm': round(dist(v[133], v[362]), 2)}


if __name__ == '__main__':
    for label, value in measurements(Path(sys.argv[1])).items():
        print(label, value)
