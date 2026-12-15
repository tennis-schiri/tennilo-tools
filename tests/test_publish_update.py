# TT-MW-20261215-01 / 51f3b2a1
import hashlib, json, tempfile, unittest
from pathlib import Path
from zipfile import ZipFile
from scripts.publish_update import ADDON_ID, BASE, inspect_xpi, make_manifest, check_version

class PublishTests(unittest.TestCase):
    def test_hash_and_channel(self):
        item = make_manifest("0.2.1", b"signed")["addons"][ADDON_ID]["updates"][0]
        self.assertEqual(item["update_hash"], "sha256:" + hashlib.sha256(b"signed").hexdigest())
        self.assertEqual(item["update_link"], BASE + "tennilo-tools-0.2.1.xpi")
    def test_no_downgrade(self):
        with self.assertRaises(ValueError):
            check_version(make_manifest("0.3.0", b"new"), make_manifest("0.2.1", b"old"))
    def test_no_replacement(self):
        with self.assertRaises(ValueError):
            check_version(make_manifest("0.2.1", b"first"), make_manifest("0.2.1", b"second"))
    def test_idempotent(self):
        same = make_manifest("0.2.1", b"same")
        check_version(same, same)
        check_version(None, same)
    def test_reject_unsigned(self):
        expected = json.loads(Path("manifest.json").read_text())
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "unsigned.xpi"
            with ZipFile(p, "w") as z:
                z.writestr("manifest.json", json.dumps(expected))
            with self.assertRaisesRegex(ValueError, "signing metadata"):
                inspect_xpi(p, expected)
    def test_reject_wrong_version(self):
        expected = json.loads(Path("manifest.json").read_text())
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "wrong.xpi"
            with ZipFile(p, "w") as z:
                z.writestr("manifest.json", json.dumps(dict(expected, version="0.0.1")))
                for name in ("mozilla.rsa", "mozilla.sf", "manifest.mf"):
                    z.writestr("META-INF/"+name, "test marker")
            with self.assertRaisesRegex(ValueError, "version"):
                inspect_xpi(p, expected)
