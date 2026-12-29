"""Validate manifest and package the Heronite components without external dependencies."""
from pathlib import Path
import tomllib
import zipfile
import hashlib

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
OUT.mkdir(exist_ok=True)
assert (ROOT / "metadata/gryonlinepl/source.js").read_bytes() == (ROOT / "extensions/gryonlinepl-description/source.js").read_bytes()
assert (ROOT / "metadata/gryonlinepl/icon.png").read_bytes() == (ROOT / "extensions/gryonlinepl-description/icon.png").read_bytes()
assert (ROOT / "metadata/steamgriddb-gallery/icon.png").read_bytes() == (ROOT / "extensions/steamgriddb-gallery/icon.png").read_bytes()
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
    for setting in manifest.get("settings", []):
        if setting["type"] == "select":
            options = setting["options"]
            assert len(options) <= 50
            values = [o["value"] if isinstance(o, dict) else o for o in options]
            assert len(set(values)) == len(values)
            assert setting["default"] in values
    paths = sorted(p for p in folder.rglob("*") if p.is_file())
    if kind == "source":
        assert {p.name for p in paths} == {"source.toml", "source.js", "icon.png"}
        assert (folder / "source.js").stat().st_size <= 512 * 1024
        assert (folder / "source.toml").stat().st_size <= 64 * 1024
    else:
        assert (folder / manifest["main"]).is_file()
    icon = folder / "icon.png"
    assert icon.read_bytes().startswith(b"\x89PNG\r\n\x1a\n")
    assert icon.stat().st_size <= 256 * 1024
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
