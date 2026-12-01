"""Prepare Vivian's three cinematic clips and mipmapped NPC colour atlas from the registered master."""
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'Sources'))
from resolve_source import source_path

raw = source_path('file:Sources/actors/vivian/2026-12-01/vivian-original.glb').read_bytes()
size = struct.unpack_from('<I', raw, 12)[0]
doc = json.loads(raw[20:20 + size])
binary = raw[28 + size:]
doc['animations'] = [a for a in doc['animations'] if a['name'] in {'Idle_4', 'Walking', 'Hand_on_Hip_Gesture'}]
assert len(doc['animations']) == 3
used = set()
for mesh in doc['meshes']:
    for p in mesh['primitives']:
        used.update(p['attributes'].values())
        used.add(p['indices'])
for skin in doc['skins']:
    used.add(skin['inverseBindMatrices'])
for anim in doc['animations']:
    for s in anim['samplers']:
        used.update((s['input'], s['output']))
accessors = sorted(used)
ids = {old: new for new, old in enumerate(accessors)}
for mesh in doc['meshes']:
    for p in mesh['primitives']:
        p['attributes'] = {k: ids[v] for k, v in p['attributes'].items()}
        p['indices'] = ids[p['indices']]
for skin in doc['skins']:
    skin['inverseBindMatrices'] = ids[skin['inverseBindMatrices']]
for anim in doc['animations']:
    for s in anim['samplers']:
        for key in ('input', 'output'):
            s[key] = ids[s[key]]
doc['accessors'] = [doc['accessors'][i] for i in accessors]
views = doc['bufferViews']
image = doc['images'][0]
def payload(i):
    v = views[i]
    start = v.get('byteOffset', 0)
    return binary[start:start + v['byteLength']]
with tempfile.TemporaryDirectory() as folder:
    temp = Path(folder)
    (temp / 'atlas.jpg').write_bytes(payload(image['bufferView']))
    try:
        from PIL import Image
        with Image.open(temp / 'atlas.jpg') as img:
            img.convert('RGB').save(temp / 'atlas.png')
    except ImportError:
        subprocess.run(['powershell','-NoProfile','-Command',
            "Add-Type -AssemblyName System.Drawing; $im=[Drawing.Image]::FromFile((Resolve-Path 'atlas.jpg')); try {$im.Save((Join-Path (Get-Location) 'atlas.png'),[Drawing.Imaging.ImageFormat]::Png)} finally {$im.Dispose()}"],cwd=temp,check=True)
    subprocess.run([os.environ.get('KTX_EXE') or shutil.which('ktx') or 'ktx','create','--format','R8G8B8_SRGB','--assign-tf','srgb','--assign-primaries','bt709','--assign-texcoord-origin','top-left','--generate-mipmap','--encode','uastc','--uastc-quality','2','--zstd','18','atlas.png','atlas.ktx2'],cwd=temp,check=True)
    subprocess.run(['node', '--input-type=module', '-e',
        "import {trimTopLevel} from './scripts/trim-ktx2-top-level.mjs'; import fs from 'node:fs'; const p=process.argv[1]; fs.writeFileSync(p,trimTopLevel(fs.readFileSync(p)).bytes);",
        str(temp / 'atlas.ktx2')], cwd=ROOT / 'ArcherPreview', check=True)
    atlas = (temp / 'atlas.ktx2').read_bytes()
out = bytearray()
new_views = []
def append(view, data):
    out.extend(bytes((-len(out)) % 4))
    new_views.append(dict(view, byteOffset=len(out), byteLength=len(data)))
    out.extend(data)
    return len(new_views) - 1
mapping = {i: append(views[i], payload(i)) for i in sorted({a['bufferView'] for a in doc['accessors']})}
for a in doc['accessors']:
    a['bufferView'] = mapping[a['bufferView']]
image.update(bufferView=append({'buffer': 0}, atlas), mimeType='image/ktx2')
for texture in doc['textures']:
    texture['extensions'] = {'KHR_texture_basisu': {'source': texture.pop('source')}}
doc['extensionsUsed'] = doc['extensionsRequired'] = ['KHR_texture_basisu']
doc['bufferViews'] = new_views
doc['buffers'] = [{'byteLength': len(out)}]
out.extend(bytes((-len(out)) % 4))
header = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode()
header += b' ' * ((-len(header)) % 4)
target = ROOT / 'ArcherPreview/src/v03/models/vivian.glb'
target.write_bytes(struct.pack('<4sIIII', b'glTF', 2, 28+len(header)+len(out), len(header), 0x4e4f534a) + header + struct.pack('<II',len(out),0x004e4942) + out)
subprocess.run(['node', '--input-type=module', '-e',
    "import {packChapterGlb} from './scripts/pack-chapter-glb.mjs'; import fs from 'node:fs'; const p=process.argv[1]; fs.writeFileSync(p,await packChapterGlb(fs.readFileSync(p)));",
    str(target)], cwd=ROOT / 'ArcherPreview', check=True)
print(target.name, target.stat().st_size, 'bytes')
