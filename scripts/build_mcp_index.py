"""Build a provenance-addressed MCP index from reviewed data and archived outputs."""

import hashlib
import json
import subprocess
from collections import defaultdict
from statistics import mean
from research_catalog import ROOT, rows


def write_index(dest, catalog):
    def read(name):
        return json.loads((ROOT / "data/mcp" / name).read_text())

    cached = read("fingerprints.json")
    library = {r["name"]: r for r in rows("data/compounds/MCAS_Compound_Library_v1.csv")}
    fps = {}
    for r in catalog["compounds"]:
        lib = library.get(r["name"], {})
        smiles = r["raw"].get("smiles") or lib.get("canonical_smiles")
        if smiles and not lib.get("biologic_flag") and not r["identity"]:
            fingerprint = cached["fingerprints"].get(hashlib.sha256(smiles.encode()).hexdigest())
            if fingerprint:
                fps[r["name"]] = fingerprint
    groups = defaultdict(list)
    for row in rows("outputs/exp_027/fold_metrics.csv"):
        groups[row["split"]].append(row)
    metrics = {
        key: {
            "n": sum(int(r["n"]) for r in group),
            "folds": len(group),
            "mean_roc_auc": round(mean(float(r["roc_auc"]) for r in group), 3),
            "mean_average_precision": round(mean(float(r["average_precision"]) for r in group), 3),
        }
        for key, group in groups.items()
    }
    study_ids = {
        s["url"]: "study-" + hashlib.sha256(s["url"].encode()).hexdigest()[:14] for s in catalog["studies"]
    }
    scientific = read("glossary-scientific.json")
    if scientific.keys() != catalog["reading"]["glossary"].keys():
        raise ValueError("Scientific and plain glossary terms differ")
    targets = {
        r["gene_symbol"]: {"name": r["protein_name"], "uniprot": r["uniprot_id"]}
        for r in rows("data/targets/MCAS_Targets.csv")
    }
    index = dict(
        registry=read("registry-snapshot.json"),
        fingerprints=fps,
        rdkit=cached["rdkit"],
        labels=read("label-notes.json"),
        triggers=read("trigger-mechanisms.json"),
        scientific=scientific,
        targets=targets,
        studyIds=study_ids,
        benchmarks=metrics,
        external=[
            {k: r[k] for k in ("compound", "relation", "ic50_uM", "active_at_10uM", "score", "doi")}
            for r in rows("outputs/exp_027/external_predictions.csv")
        ],
    )
    digest = hashlib.sha256(
        (dest / "research.json").read_bytes() + json.dumps(index, sort_keys=True).encode()
    ).hexdigest()
    try:
        updated = (
            subprocess.check_output(
                [
                    "git",
                    "log",
                    "-1",
                    "--format=%cI",
                    "--",
                    "data",
                    "outputs",
                    "research_catalog.py",
                    "scripts/build_research_site.py",
                    "scripts/build_mcp_index.py",
                    "scripts/atlas_reading.py",
                    "site/glossary.json",
                    "site/pathways.json",
                    "site/pathway-reading.json",
                ],
                cwd=ROOT,
                text=True,
                stderr=subprocess.DEVNULL,
            ).strip()
            or None
        )
    except (OSError, subprocess.CalledProcessError):
        updated = None
    index.update(dataset_version="mcp-sha256:" + digest, last_updated=updated)
    (dest / "mcp-index.json").write_text(
        json.dumps(index, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    )
