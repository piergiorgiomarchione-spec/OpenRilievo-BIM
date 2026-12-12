#!/usr/bin/env python3
"""
scripts/run-publiccode-parser-ci.py — OpenRilievo BIM v1.0.8 (EUPL-1.2)
Downloads the official publiccode-parser release from github.com/publiccodeyml/libpubliccode,
strictly verifies the SHA-256 integrity of the downloaded binary/archive, and validates publiccode.yml.
"""
import hashlib, json, os, pathlib, shutil, stat, subprocess, sys, tarfile, urllib.request, zipfile

REPO = "publiccodeyml/libpubliccode"
TAG = os.environ.get("LIBPUBLICCODE_TAG", "v5.6.0")
PINNED_SHA256 = os.environ.get("LIBPUBLICCODE_SHA256", "").strip().lower()
TARGET_YML = sys.argv[1] if len(sys.argv) > 1 else "publiccode.yml"

def gh_request(url):
    headers = {"User-Agent": "OpenRilievo-BIM-CI/1.0.7", "Accept": "application/vnd.github+json"}
    tok = os.environ.get("GITHUB_TOKEN", "").strip()
    if tok:
        headers["Authorization"] = f"Bearer {tok}"
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=45) as resp:
        return resp.read()

def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest().lower()

def parse_checksum_file(text, filename):
    for line in text.splitlines():
        parts = line.strip().split()
        if len(parts) >= 2 and len(parts[0]) == 64:
            cand = parts[-1].lstrip("*")
            if cand == filename or cand.endswith("/" + filename):
                return parts[0].lower()
    return None

def main():
    api_url = f"https://api.github.com/repos/{REPO}/releases/tags/{TAG}"
    print(f"Fetching release metadata: {api_url}")
    rel = json.loads(gh_request(api_url).decode("utf-8"))
    assets = rel.get("assets") or []
    if not assets:
        sys.exit(f"ERROR: No release assets found for {REPO}@{TAG}")

    # Pick Linux amd64/x86_64 binary or archive (excluding checksum/signature files)
    def is_linux_amd64(a):
        n = a["name"].lower()
        if any(n.endswith(ext) for ext in (".sha256", ".sha512", ".sig", ".asc", ".sbom", ".json", ".txt", ".deb", ".rpm")):
            return False
        return ("linux" in n) and ("amd64" in n or "x86_64" in n or "x64" in n)

    bin_assets = [a for a in assets if is_linux_amd64(a)]
    if not bin_assets:
        names = [a["name"] for a in assets]
        sys.exit(f"ERROR: No Linux amd64 binary asset found in {REPO}@{TAG}. Available: {names}")
    # Prefer raw binary or tar.gz containing 'publiccode-parser'
    bin_assets.sort(key=lambda a: (0 if "publiccode-parser" in a["name"].lower() else 1, len(a["name"])))
    asset = bin_assets[0]
    asset_name = asset["name"]
    asset_url = asset["browser_download_url"]

    tmp_dir = pathlib.Path("/tmp/libpubliccode_ci")
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True)
    dl_path = tmp_dir / asset_name

    print(f"Downloading official binary asset: {asset_name} from {asset_url}")
    dl_path.write_bytes(gh_request(asset_url))
    actual_sha = sha256_file(dl_path)
    print(f"Computed SHA-256 ({asset_name}): {actual_sha}")

    # Strict SHA-256 verification: pinned env OR official release checksums file AND/OR GitHub Release API digest
    expected_sources = []
    if PINNED_SHA256:
        expected_sources.append(("env:LIBPUBLICCODE_SHA256", PINNED_SHA256))

    api_digest = str(asset.get("digest") or "").strip().lower()
    if api_digest.startswith("sha256:") and len(api_digest) == 71:
        expected_sources.append(("github-api:asset.digest", api_digest.split(":", 1)[1]))

    chk_assets = [a for a in assets if any(k in a["name"].lower() for k in ("checksum", ".sha256")) and (a["name"].lower().endswith(".txt") or a["name"].lower().endswith(".sha256"))]
    for ca in chk_assets:
        chk_txt = gh_request(ca["browser_download_url"]).decode("utf-8", errors="ignore")
        parsed_sha = parse_checksum_file(chk_txt, asset_name)
        if parsed_sha:
            expected_sources.append((f"release-asset:{ca['name']}", parsed_sha))

    if not expected_sources:
        sys.exit(f"ERROR: Cannot verify SHA-256 of {asset_name} — no checksum file, GitHub API digest, or LIBPUBLICCODE_SHA256 env found.")

    for src_lbl, exp_sha in expected_sources:
        print(f"Verifying SHA-256 against {src_lbl}: {exp_sha}")
        if actual_sha != exp_sha:
            sys.exit(f"FATAL: SHA-256 MISMATCH for {asset_name}! Expected ({src_lbl})={exp_sha}, got={actual_sha}")
    print(f"SHA-256 integrity verified OK against {len(expected_sources)} reference(s).")

    # Extract if archive, else execute directly
    exe_path = None
    low = asset_name.lower()
    if low.endswith((".tar.gz", ".tgz")):
        with tarfile.open(dl_path, "r:gz") as tf:
            tf.extractall(tmp_dir / "ext")
        cands = [p for p in (tmp_dir / "ext").rglob("*") if p.is_file() and ("publiccode-parser" in p.name or "libpubliccode" in p.name)]
        exe_path = cands[0] if cands else None
    elif low.endswith(".zip"):
        with zipfile.ZipFile(dl_path, "r") as zf:
            zf.extractall(tmp_dir / "ext")
        cands = [p for p in (tmp_dir / "ext").rglob("*") if p.is_file() and ("publiccode-parser" in p.name or "libpubliccode" in p.name)]
        exe_path = cands[0] if cands else None
    else:
        exe_path = dl_path

    if not exe_path or not exe_path.exists():
        sys.exit(f"ERROR: Could not locate executable inside {asset_name}")

    exe_path.chmod(exe_path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    print(f"Running official parser: {exe_path} {TARGET_YML}")
    proc = subprocess.run([str(exe_path), TARGET_YML], text=True)
    sys.exit(proc.returncode)

if __name__ == "__main__":
    main()
