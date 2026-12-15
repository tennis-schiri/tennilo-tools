# TT-MW-20261215-01 / e39cb9a1
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from prepare_icons import prepare

ROOT = Path(__file__).resolve().parents[1]
manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
version = manifest["version"]
assert manifest["browser_specific_settings"]["gecko"]["id"] == "tools@tennilo.de"
assert manifest["browser_specific_settings"]["gecko"]["data_collection_permissions"]["required"] == ["none"]
names = {"manifest.json", manifest["browser_action"]["default_popup"], "popup.js"}
prepare()
names.update(manifest["icons"].values())
names.update(manifest["browser_action"]["default_icon"].values())
names.update(manifest["background"]["scripts"])
for group in manifest["content_scripts"]:
    names.update(group["js"])
assert 'id="version"' in (ROOT / "popup.html").read_text(encoding="utf-8")
assert "browser.runtime.getManifest().version" in (ROOT / "popup.js").read_text(encoding="utf-8")
out = ROOT / "dist"
out.mkdir(exist_ok=True)
target = out / f"tennilo-tools-{version}-unsigned.zip"
with ZipFile(target, "w", compression=ZIP_DEFLATED) as z:
    for name in sorted(names):
        info = ZipInfo(name, (2026, 12, 15, 0, 0, 0))
        info.compress_type = ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        z.writestr(info, (ROOT / name).read_bytes())
with ZipFile(target) as z:
    assert z.testzip() is None
    assert set(z.namelist()) == names
    assert json.loads(z.read("manifest.json"))["version"] == version
print(target)
