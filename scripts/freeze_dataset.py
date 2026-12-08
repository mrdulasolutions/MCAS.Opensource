"""Create a numbered dataset release from a committed catalog revision."""

import argparse
from datetime import date
import gzip
import hashlib
import json
import re
import subprocess
import tempfile
from pathlib import Path

from build_research_site import build, ROOT


def freeze(version):
    match = re.fullmatch(r"(\d{4}-\d{2}-\d{2})\.[1-9]\d*", version)
    if not match:
        raise ValueError("Use YYYY-MM-DD.N for the version")
    released = date.fromisoformat(match[1])
    root = ROOT / "data/releases"
    target = root / version
    if target.exists():
        raise FileExistsError(target)
    status = subprocess.check_output(
        [
            "git",
            "status",
            "--porcelain",
            "--",
            "data",
            "outputs",
            "scripts",
            "research_catalog.py",
            "site/*.json",
        ],
        cwd=ROOT,
        text=True,
    )
    if status:
        raise ValueError("Commit the catalog inputs before freezing their source revision")
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    raw = json.dumps(build(), ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()
    url = f"https://openmcas.org/datasets/{version}/"
    manifest = dict(
        version=version,
        title="OpenMCAS mast cell research catalog",
        creators=["MR Dula Medical", "OpenMCAS contributors"],
        date=released.isoformat(),
        sourceCommit=commit,
        sha256=hashlib.sha256(raw).hexdigest(),
        bytes=len(raw),
        doi=None,
        url=url,
        download=url + "research.json",
    )
    with tempfile.TemporaryDirectory(dir=root) as work:
        stage = Path(work) / "release"
        stage.mkdir()
        (stage / "research.json.gz").write_bytes(gzip.compress(raw, mtime=0))
        (stage / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
        stage.rename(target)
    return target


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version")
    print(freeze(parser.parse_args().version))
