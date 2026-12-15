# TT-MW-20261215-01 / 51f3b2a1
import hashlib, json, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from scripts.publish_update import check_remote_versions, ftp_read_optional
from zipfile import ZipFile
from scripts.publish_update import ADDON_ID, BASE, inspect_xpi, make_manifest, check_version

class FakeFTP:
    def __init__(self, files):
        self.files = files
    def mlsd(self):
        return [(name, {}) for name in self.files]
    def retrbinary(self, command, callback):
        callback(self.files[command.removeprefix("RETR ")])

class PublishTests(unittest.TestCase):
    def test_initial_http_500_only_when_ftp_manifest_absent(self):
        error = HTTPError(BASE + "updates.json", 500, "server error", {}, None)
        entry = make_manifest("0.2.1", b"signed")
        with patch("scripts.publish_update.remote_manifest", side_effect=error):
            check_remote_versions(FakeFTP({}), entry)
            with self.assertRaises(HTTPError):
                check_remote_versions(FakeFTP({"updates.json": json.dumps(entry).encode()}), entry)
    def test_ftp_protects_newer_version_even_without_https(self):
        old = make_manifest("0.3.0", b"new")
        with patch("scripts.publish_update.remote_manifest", return_value=None):
            with self.assertRaises(ValueError):
                check_remote_versions(FakeFTP({"updates.json": json.dumps(old).encode()}), make_manifest("0.2.1", b"old"))
    def test_existing_file_read_and_size_check(self):
        ftp = FakeFTP({"a.xpi": b"data"})
        self.assertIsNone(ftp_read_optional(ftp, "missing", 10))
        self.assertEqual(ftp_read_optional(ftp, "a.xpi", 4), b"data")
        with self.assertRaises(ValueError):
            ftp_read_optional(ftp, "a.xpi", 3)
    def test_listing_error_not_treated_as_missing(self):
        with patch.object(FakeFTP, "mlsd", side_effect=PermissionError("denied")):
            with self.assertRaises(PermissionError):
                ftp_read_optional(FakeFTP({}), "updates.json", 100)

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
