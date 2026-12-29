"""Validate manifest and package the Heronite components without external dependencies."""
from pathlib import Path
import tomllib
import zipfile
import hashlib

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
OUT.mkdir(exist_ok=True)
components = [
    ("metadata/gryonlinepl", "source", ".zip"),
    ("extensions/gryonlinepl-description", "extension", ".heronite-ext"),
    ("metadata/steamgriddb-gallery", "source", ".zip"),
    ("extensions/steamgriddb-gallery", "extension", ".heronite-ext"),
]
for directory, kind, extension in components:
    folder = ROOT / directory
    manifest = tomllib.loads((folder / f"{kind}.toml").read_text())
    assert manifest["api"] == 1
    assert len(manifest["id"]) <= 40
    assert len(manifest.get("settings", [])) <= 16 or kind == "extension"
    paths = sorted(p for p in folder.rglob("*") if p.is_file())
    if kind == "source":
        assert {p.name for p in paths} == {"source.toml", "source.js"}
        assert (folder / "source.js").stat().st_size <= 512 * 1024
        assert (folder / "source.toml").stat().st_size <= 64 * 1024
    else:
        assert (folder / manifest["main"]).is_file()
    archive = OUT / (manifest["id"] + "-" + manifest["version"] + extension)
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
        for path in paths:
            z.write(path, path.relative_to(folder).as_posix())
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
    if kind == "source":
        assert archive.stat().st_size <= 2 * 1024 * 1024
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    archive.with_name(archive.name + ".sha256").write_text(f"{digest}  {archive.name}\n")
    print(f"{archive.name}: {archive.stat().st_size} bytes, SHA256 {digest}")
