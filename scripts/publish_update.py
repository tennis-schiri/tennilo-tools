# TT-MW-20261215-01 / a52cf4d7
import argparse, hashlib, io, json, os, re, ssl, time
from ftplib import FTP_TLS, error_perm
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://www.tennilo.de/tools-updates/"
ADDON_ID = "tools@tennilo.de"

def version_tuple(v):
    if not re.fullmatch(r"\d+\.\d+\.\d+", v):
        raise ValueError("Invalid version")
    return tuple(map(int, v.split(".")))

def inspect_xpi(path, expected):
    with ZipFile(path) as z:
        if z.testzip() is not None:
            raise ValueError("Corrupt XPI")
        names = {n.lower() for n in z.namelist()}
        if not {"meta-inf/mozilla.rsa", "meta-inf/mozilla.sf", "meta-inf/manifest.mf"} <= names:
            raise ValueError("Mozilla signing metadata missing")
        manifest = json.loads(z.read("manifest.json"))
        gecko = manifest["browser_specific_settings"]["gecko"]
        if manifest["version"] != expected["version"] or gecko != expected["browser_specific_settings"]["gecko"]:
            raise ValueError("XPI version or Gecko settings do not match checkout")
        if gecko["id"] != ADDON_ID or gecko["update_url"] != BASE + "updates.json":
            raise ValueError("Wrong add-on or update channel")
    # Firefox verifies the cryptographic signature; this only checks package metadata.
    return path.read_bytes()

def make_manifest(version, data):
    version_tuple(version)
    return {"addons": {ADDON_ID: {"updates": [{
        "version": version,
        "update_link": BASE + f"tennilo-tools-{version}.xpi",
        "update_hash": "sha256:" + hashlib.sha256(data).hexdigest(),
        "applications": {"gecko": {"strict_min_version": "142.0"}}
    }]}}}

def fetch(url, limit=20_000_000):
    request = Request(url, headers={"Cache-Control": "no-cache", "User-Agent": "TENNILO-Update-Verification/1"})
    with urlopen(request, timeout=30) as response:
        if not response.geturl().startswith("https://"):
            raise ValueError("HTTPS required")
        data = response.read(limit + 1)
        if len(data) > limit:
            raise ValueError("Unexpected response size")
        return data

def remote_manifest():
    try:
        return json.loads(fetch(BASE + "updates.json", 100_000))
    except HTTPError as exc:
        if exc.code == 404:
            return None
        raise

def ftp_read_optional(ftp, name, limit):
    # A successful directory listing distinguishes absence from permission errors.
    names = {filename for filename, facts in ftp.mlsd()}
    if name not in names:
        return None
    data = io.BytesIO()
    def collect(chunk):
        if data.tell() + len(chunk) > limit:
            raise ValueError("Unexpected FTP file size: " + name)
        data.write(chunk)
    ftp.retrbinary("RETR " + name, collect)
    return data.getvalue()

def check_remote_versions(ftp, entry):
    stored = ftp_read_optional(ftp, "updates.json", 100_000)
    if stored is not None:
        check_version(json.loads(stored), entry)
    try:
        check_version(remote_manifest(), entry)
    except HTTPError as exc:
        # Some hosting configurations return 500 for a missing URL.
        # Only bootstrap when an authenticated FTP listing proves absence.
        if exc.code != 500 or stored is not None:
            raise
        print("Initial setup: HTTPS returned 500, manifest absent on FTPS")

def check_version(old, new):
    if old is None:
        return
    new_item = new["addons"][ADDON_ID]["updates"][0]
    for item in old["addons"][ADDON_ID]["updates"]:
        if version_tuple(item["version"]) > version_tuple(new_item["version"]):
            raise ValueError("Refusing to overwrite newer version")
        if item["version"] == new_item["version"] and item["update_hash"] != new_item["update_hash"]:
            raise ValueError("Refusing to replace same version with different bytes")

def atomic_upload(ftp, name, data):
    temp = name + ".upload-" + os.environ.get("GITHUB_RUN_ID", "local")
    ftp.storbinary("STOR " + temp, io.BytesIO(data))
    # Never delete the live file first; fail safely if overwrite is unsupported.
    ftp.rename(temp, name)

def verify(url, expected):
    for attempt in range(5):
        try:
            if fetch(url) == expected:
                return
        except (OSError, ValueError):
            pass
        time.sleep(2)
    raise RuntimeError("HTTPS verification failed: " + url)

def publish(path):
    expected = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    data = inspect_xpi(path, expected)
    version = expected["version"]
    entry = make_manifest(version, data)
    filename = f"tennilo-tools-{version}.xpi"
    raw = (json.dumps(entry, indent=2) + "\n").encode()
    host = os.environ["FTP_HOST"]
    if not re.fullmatch(r"[A-Za-z0-9.-]+", host):
        raise ValueError("FTP_HOST must be a hostname without protocol or port")
    with FTP_TLS(context=ssl.create_default_context(), timeout=45) as ftp:
        ftp.connect(host, 21)
        ftp.login(os.environ["FTP_USER"], os.environ["FTP_PASSWORD"])
        ftp.prot_p()
        try:
            ftp.cwd("tools-updates")
        except error_perm:
            ftp.mkd("tools-updates")
            ftp.cwd("tools-updates")
        check_remote_versions(ftp, entry)
        # XPI first; do not overwrite existing versioned bytes.
        existing = ftp_read_optional(ftp, filename, 20_000_000)
        if existing is None:
            atomic_upload(ftp, filename, data)
        elif existing != data:
            raise ValueError("Refusing to overwrite existing XPI with different bytes")
        verify(BASE + filename, data)
        check_remote_versions(ftp, entry)
        if ftp_read_optional(ftp, "updates.json", 100_000) != raw:
            atomic_upload(ftp, "updates.json", raw)
        verify(BASE + "updates.json", raw)
    print("Verified update channel:", BASE + "updates.json")
    print("Signed XPI:", BASE + filename)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("xpi", type=Path)
    publish(parser.parse_args().xpi)
