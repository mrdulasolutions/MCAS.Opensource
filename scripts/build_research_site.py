"""Build the dependency-free Cloudflare site from version-controlled outputs."""
import argparse
import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from research_catalog import CATEGORIES, IDENTITY_HOLD, STRUCTURE_CORRECTIONS, ROOT, evidence_types, falsification, record_slug, rows, study_records

from scripts.research_discovery import publish
from scripts.build_mcp_index import write_index
from scripts.atlas_reading import export_releases, plain_summary, reading_data


def index(path):
    records = rows(path)
    result = {r["name"]: r for r in records}
    if len(records) != len(result):
        raise ValueError(f"Duplicate compound names in {path}")
    return result


def number(record, key):
    value = record.get(key, "")
    return float(value) if value else None


def build():
    studies = study_records()
    library = index("data/compounds/MCAS_Compound_Library_v1.csv")
    ranked = index("outputs/ranked_all.csv")
    domains = index("outputs/exp_027/applicability.csv")
    screen = "outputs/three_candidate_screen/"
    extra = index(screen + "mast_cell_predictions.csv")
    receptor = index(screen + "chembl_predictions.csv")
    neighbors = {r["name"]: r for r in rows(screen + "training_similarity.csv") if r["model"] == "mast_cell"}
    molecules = []
    for name in sorted(library.keys() | ranked.keys() | extra.keys() | {s["compound"] for s in studies}, key=str.casefold):
        lib = library.get(name, {})
        raw = ranked.get(name, {})
        if lib.get("canonical_smiles") and raw and lib["canonical_smiles"] != raw["smiles"] and name not in IDENTITY_HOLD:
            raise ValueError(f"Ranked structure differs from the compound library: {name}")
        if name in IDENTITY_HOLD:
            raw = {}
        assay = extra.get(name, raw)
        target = lib.get("target", raw.get("target", ""))
        mechanism = lib.get("mechanism", raw.get("mechanism", ""))
        if not target:
            target = next((s["mechanism"] for s in studies if s["compound"] == name), "")
        domain = domains.get(name, {})
        if domain.get("smiles") != raw.get("smiles") or not raw:
            domain = {}
        flag = domain.get("outside_domain")
        domain_label = {"True": "Outside similarity domain", "False": "Inside similarity domain"}.get(flag, "Unassessed")
        similarity = number(domain, "nearest_other_parent")
        if name in neighbors:
            domain_label = "Below training fifth percentile" if float(neighbors[name]["training_loo_nn_percentile"]) < 5 else "Within training similarity range"
            similarity = number(neighbors[name], "nearest_tanimoto")
        categories = lib.get("category", raw.get("category", ""))
        scores = {k[6:]: number(raw, k) for k in raw if k.startswith("score_") and "ref_" + k[6:] in raw}
        molecules.append(dict(
            name=name, path=f"/compounds/{record_slug(name)}/", category=CATEGORIES.get(categories, categories), target=target, mechanism=mechanism,
            source="Compound library" if lib else ("Generated analog" if raw else "Literature panel"),
            types=evidence_types(name, studies, bool(assay)), criteria=falsification(name, target, mechanism),
            identity=IDENTITY_HOLD.get(name, ""), correction=STRUCTURE_CORRECTIONS.get(name, ""), composite=number(raw, "composite_score"),
            mast=number(assay, "mast_cell_stabilizer_prob"), herg=number(raw, "hERG_score"), ames=number(raw, "AMES_score"),
            domain=domain_label, nearest=similarity, trainingMatch=domain.get("training_parent_match"),
            similarities=scores, raw={**raw, **extra.get(name, {}), **receptor.get(name, {})}))
    for r in molecules:
        r["plainSummary"] = plain_summary(r, studies)
    return dict(reading=reading_data(), compounds=molecules, studies=studies, pathways=json.loads((ROOT / "site/pathways.json").read_text()), ablation=[r for r in rows("outputs/exp_026/prior_ablation.csv") if r["cohort"] == "same_pool"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "site/dist")
    dest = parser.parse_args().out
    dest.mkdir(parents=True, exist_ok=True)
    for asset in (ROOT / "site/assets").iterdir():
        shutil.copy2(asset, dest / asset.name)
    data = build()
    (dest / "research.json").write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")))
    write_index(dest, data)
    export_releases(dest)
    publish(dest, data)
    print(f"Built {len(data['compounds'])} compound entries and {len(data['studies'])} evidence records in {dest}")
