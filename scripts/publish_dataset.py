"""Stage a frozen dataset on Zenodo and optionally publish its verified bytes."""

import argparse
import getpass
import gzip
import hashlib
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API = "https://zenodo.org/api"


def archive(version, token, publish=False, interactive=False):
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}\.\d+", version):
        raise ValueError("Expected a release identifier such as 2026-12-07.1")
    root = ROOT / "data/releases" / version
    manifest_file = root / "manifest.json"
    m = json.loads(manifest_file.read_text())
    raw = gzip.decompress((root / "research.json.gz").read_bytes())
    if hashlib.sha256(raw).hexdigest() != m["sha256"]:
        raise ValueError("Checksum mismatch")

    def request(url, method="GET", payload=None):
        if not url.startswith("https://zenodo.org/"):
            raise ValueError("Unexpected Zenodo URL")
        headers = {
            "Authorization": "Bearer " + token,
            "Accept": "application/json",
            "User-Agent": "OpenMCAS dataset publisher",
        }
        if isinstance(payload, bytes):
            headers["Content-Type"] = "application/octet-stream"
        elif payload is not None:
            headers["Content-Type"] = "application/json"
            payload = json.dumps(payload).encode()
        req = urllib.request.Request(url, data=payload, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=45) as response:
                body = response.read()
        except urllib.error.HTTPError as e:
            # Never print the request headers or authentication token.
            raise RuntimeError(
                f"Zenodo returned HTTP {e.code} for {method} {urllib.parse.urlsplit(url).path}"
            ) from None
        return json.loads(body) if body else {}

    deposits = API + "/deposit/depositions"
    records = []
    for page in range(1, 1000):
        batch = request(
            deposits
            + "?"
            + urllib.parse.urlencode(
                {"q": 'title:"' + m["title"] + '"', "all_versions": "true", "size": 100, "page": page}
            )
        )
        records.extend(r for r in batch if r["metadata"].get("title") == m["title"])
        if len(batch) < 100:
            break
    same = [r for r in records if r["metadata"].get("version") == version]
    if len(same) > 1:
        raise RuntimeError("Multiple deposits for this version. Resolve the duplicate before continuing.")
    if same:
        d = same[0]
    elif records:
        if any(not r["submitted"] for r in records):
            raise RuntimeError("Another release draft already exists.")
        prior = max(records, key=lambda r: int(r["id"]))
        newest = request(deposits + "/" + str(prior["id"]) + "/actions/newversion", "POST")
        d = request(newest["links"]["latest_draft"])
    else:
        d = request(deposits, "POST", {})
    url = deposits + "/" + str(d["id"])
    if not d["submitted"]:
        metadata = {
            "upload_type": "dataset",
            "title": m["title"],
            "version": version,
            "publication_date": m["date"],
            "description": "A frozen OpenMCAS catalog of compound records, mast cell research findings, pathway annotations and sensitivity-analysis results. Scores rank research hypotheses. The release manifest records the SHA-256 checksum and source revision.",
            "creators": [{"name": name} for name in m["creators"]],
            "access_right": "open",
            "license": "mit",
            "keywords": ["mast cells", "MCAS", "computational research"],
            "related_identifiers": [
                {"identifier": m["url"], "relation": "isIdenticalTo", "scheme": "url"},
                {
                    "identifier": "https://github.com/mrdulasolutions/MCAS.Opensource/tree/"
                    + m["sourceCommit"],
                    "relation": "isDerivedFrom",
                    "scheme": "url",
                },
            ],
        }
        d = request(url, "PUT", {"metadata": metadata})
        request(d["links"]["bucket"] + "/research.json", "PUT", raw)
        d = request(url)
    files = d.get("files", [])
    if (
        len(files) != 1
        or files[0].get("filename", files[0].get("key")) != "research.json"
        or files[0].get("checksum", "").removeprefix("md5:") != hashlib.md5(raw).hexdigest()
    ):
        raise ValueError("Zenodo upload differs from the frozen research.json")
    if not d["submitted"]:
        print("Verified draft", d["id"], "for version", version, flush=True)
        if interactive:
            publish = (
                input("Enter PUBLISH to register the DOI, or press Enter to leave a draft: ").strip()
                == "PUBLISH"
            )
        if not publish:
            return
        d = request(url + "/actions/publish", "POST")
    if not d.get("submitted") or not d.get("doi"):
        raise RuntimeError("Published DOI unavailable")
    m["doi"] = d["doi"]
    manifest_file.write_text(json.dumps(m, indent=2) + "\n")
    print("Published version DOI:", m["doi"], flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version")
    parser.add_argument("--publish", action="store_true", help="Publish after verifying the archive")
    parser.add_argument("--interactive", action="store_true", help="Confirm after verifying the draft")
    args = parser.parse_args()
    archive(
        args.version,
        os.getenv("ZENODO_TOKEN") or getpass.getpass("Zenodo token: "),
        args.publish,
        args.interactive,
    )
