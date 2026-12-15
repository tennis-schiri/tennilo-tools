# TT-MW-20261215-01
import io, json, sys
from pathlib import Path
from zipfile import ZipFile
from PIL import Image

with ZipFile(sys.argv[1]) as archive:
    assert archive.testzip() is None
    names = set(archive.namelist())
    manifest = json.loads(archive.read("manifest.json"))
    root = json.loads(Path("manifest.json").read_text())
    assert manifest["manifest_version"] == 3 and manifest["version"] == root["version"]
    assert "browser_specific_settings" not in manifest and "update_url" not in manifest
    required = {"manifest.json", "worker.js", "background.js", "compat.js", "popup.js", "popup.html"}
    required.add(manifest["background"]["service_worker"])
    required.add(manifest["action"]["default_popup"])
    for group in manifest["content_scripts"]:
        required.update(group["js"])
    for size, name in manifest["icons"].items():
        required.add(name)
        with Image.open(io.BytesIO(archive.read(name))) as icon:
            assert icon.size == (int(size), int(size)) and icon.format == "PNG"
    required.update(manifest["action"]["default_icon"].values())
    assert required <= names
    assert names - {x for x in names if x.endswith("/")} == required
    print("Chromium ZIP verified:", manifest["version"], len(required), "files")
