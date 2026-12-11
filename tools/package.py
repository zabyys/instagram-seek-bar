"""Reproducible unsigned Firefox ZIP, containing only distributable files."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
source = root / "extension"
manifest = json.loads((source / "manifest.json").read_text())
files = sorted({"manifest.json", "LICENSE", "seek.js", *manifest["icons"].values()})
out = root / "dist" / f"instagram-seek-bar-firefox-{manifest['version']}.zip"
out.parent.mkdir(exist_ok=True)
with ZipFile(out, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
    for name in files:
        entry = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, (source / name).read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
print(out)
