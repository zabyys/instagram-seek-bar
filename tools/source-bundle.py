"""Package source, docs and demo captures without build or test caches."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
root = Path(__file__).resolve().parents[1]
out = root / 'dist' / 'instagram-seek-bar-project-1.0.0.zip'
out.parent.mkdir(exist_ok=True)
skip = {'dist', 'node_modules', 'captures', '.git', '__pycache__'}
with ZipFile(out, 'w', compression=ZIP_DEFLATED) as archive:
    for p in sorted(root.rglob('*')):
        rel = p.relative_to(root)
        if p.is_file() and not skip.intersection(rel.parts) and p.name != 'fixture.webm':
            entry = ZipInfo(rel.as_posix(), (2026, 1, 1, 0, 0, 0))
            archive.writestr(entry, p.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
print(out)
