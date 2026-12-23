"""Check the two published models using only Python's standard library."""
from pathlib import Path
import base64
import gzip
import hashlib
import json
import struct

ROOT = Path(__file__).resolve().parents[1]


def require(test, reason):
    if not test:
        raise ValueError(reason)


def verify(directory):
    audit = json.loads((directory / 'audit.json').read_text(encoding='utf8'))
    model = (directory / 'model.glb').read_bytes()
    magic, version, size, count, kind = struct.unpack_from('<4sIII4s', model)
    require((magic, version, size, kind) == (b'glTF', 2, len(model), b'JSON'), 'GLB header')
    require(audit['pass'] and hashlib.sha256(model).hexdigest() == audit['sha256'], 'GLB checksum')
    doc = json.loads(model[20:20+count])
    require(len(doc['animations']) == 5, 'expected five animations')
    for item in doc['images'] + doc['buffers']:
        require('uri' not in item or item['uri'].startswith('data:'), 'external GLB dependency')
    html = (directory / 'index.html').read_bytes()
    for tag, expected in [(b'source', model), (b'hdr', (directory/'engine/softbox.hdr').read_bytes())]:
        raw = html.split(b'id="' + tag + b'"', 1)[1].split(b'>', 1)[1].split(b'<', 1)[0]
        payload = base64.b64decode(raw, validate=True)
        require((gzip.decompress(payload) if tag == b'source' else payload) == expected, tag)
    for row in (directory / 'SHA256SUMS.txt').read_text(encoding='utf8').splitlines():
        digest, name = row.split('  ', 1)
        path = (directory / name).resolve()
        require(directory in path.parents, name)
        require(hashlib.sha256(path.read_bytes()).hexdigest() == digest, name)
    print(f"{directory.name}: {len(doc['animations'])} animations, {len(doc['images'])} textures, verified")


if __name__ == '__main__':
    for project in ('mega-home', 'a10-v2'):
        verify(ROOT / 'projects' / project)
