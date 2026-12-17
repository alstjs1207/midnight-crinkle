"""Verify the finished web directory and AIT archive against reviewed source hashes."""
import hashlib
import json
from datetime import datetime
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / 'record-art/production/deployment-manifest.json').read_text())
production = json.loads((root / 'record-art/production/manifest.json').read_text())
items = manifest['items']
expected = {item['id'] for item in production['items']}
assert len(expected) == 110
assert len(items) == 110 and {item['id'] for item in items} == expected
assert all(item['review']['status'] == 'verified' for item in items)

def digest(data):
    return hashlib.sha256(data).hexdigest()

web_files = [p for p in (root / 'dist').rglob('*') if p.is_file()]
web_paths = {p.relative_to(root / 'dist').as_posix() for p in web_files}
assets = {item['image'] for item in items}
assert {p for p in web_paths if p.startswith('record-art/deploy/')} == assets
assert not any('record-art/combinations/' in p or p.startswith('qa/') for p in web_paths)
for item in items:
    assert digest((root / item['source']).read_bytes()) == item['sourceSHA256']
    assert digest((root / item['image']).read_bytes()) == item['sha256']
    assert digest((root / 'dist' / item['image']).read_bytes()) == item['sha256']
    assert item['bytes'] <= 700_000

bundle = root / 'midnight-crinkle.ait'
with zipfile.ZipFile(bundle) as archive:
    names = archive.namelist()
    assert len(names) == len(set(names)), 'Duplicate archive entry'
    assert not any('record-art/combinations/' in p or '/qa/' in p for p in names)
    assert {p.removeprefix('sources/') for p in names if p.startswith('sources/record-art/deploy/')} == assets
    for item in items:
        assert digest(archive.read('sources/' + item['image'])) == item['sha256']
    unpacked_bytes = sum(info.file_size for info in archive.infolist())
    assert unpacked_bytes <= 100_000_000

web_bytes = sum(p.stat().st_size for p in web_files)
assert web_bytes <= 100_000_000
report = {
    'date': datetime.now().astimezone().date().isoformat(), 'passed': True,
    'webBytes': web_bytes, 'aitBytes': bundle.stat().st_size,
    'unpackedBytes': unpacked_bytes, 'limitBytes': 100_000_000,
    'reviewedWebpCount': len(items), 'reviewedWebpBytes': sum(x['bytes'] for x in items),
    'maxImageBytes': max(x['bytes'] for x in items),
    'sourcePngBytes': sum(x['sourceBytes'] for x in items),
    'sourcePngHashesUnchanged': True, 'aitHashesMatchDeployAssets': True,
    'webHashesMatchDeployAssets': True, 'sourceCombinationPngsExcluded': True,
    'qaPreviewsExcluded': True, 'bundleSHA256': digest(bundle.read_bytes()),
}
(root / 'qa/share-art/compression/build-checks.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report))
