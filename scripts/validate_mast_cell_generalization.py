"""EXP-027. Run grouped validation, a publication-external challenge, and a domain audit."""
import csv
from collections import defaultdict
from functools import lru_cache

import numpy as np
from rdkit import Chem, DataStructs
from rdkit.Chem import rdFingerprintGenerator
from rdkit.Chem.MolStandardize import rdMolStandardize
from rdkit.Chem.Scaffolds import MurckoScaffold
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.model_selection import GroupKFold, KFold

import train_mast_cell_predictor as original

ROOT = original.REPO_ROOT
DATA = ROOT / "data/benchmarks/mast_cell_validation"
OUT = ROOT / "outputs/exp_027"
GENERATOR = rdFingerprintGenerator.GetMorganGenerator(radius=2, fpSize=2048)


def read(path):
    with path.open() as f:
        return list(csv.DictReader(f))


def write(filename, rows):
    with (OUT / filename).open("w") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0], lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


@lru_cache(maxsize=None)
def identity(smiles):
    parent = rdMolStandardize.ChargeParent(Chem.MolFromSmiles(smiles))
    Chem.RemoveStereochemistry(parent)
    return Chem.MolToSmiles(rdMolStandardize.TautomerEnumerator().Canonicalize(parent))


def fingerprint(smiles):
    return GENERATOR.GetFingerprint(Chem.MolFromSmiles(smiles))


def fit(X, y, indices, trees=300):
    return RandomForestClassifier(n_estimators=trees, n_jobs=-1, random_state=0).fit(X[indices], y[indices])


def metrics(y, scores):
    return dict(n=len(y), positives=int(sum(y)), roc_auc=round(roc_auc_score(y, scores), 4),
                average_precision=round(average_precision_score(y, scores), 4))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    mapping = {r["assay_chembl_id"]: r["document_chembl_id"] for r in read(DATA / "assay_documents.csv")}
    votes = defaultdict(list)
    publications = defaultdict(set)
    for row in read(original.INPUT_CSV):
        desc = row["assay_description"]
        if original.OSTEO_EXCLUDE.search(desc) or not original.MAST_CELL_INCLUDE.search(desc):
            continue
        label = original.classify_record(row)
        if label:
            smi = row["smiles"]
            votes[smi].append(label == "active")
            publications[identity(smi)].add(mapping[row["assay_chembl_id"]])

    smiles = list(votes)
    keys = np.array([identity(s) for s in smiles])
    fps = [fingerprint(s) for s in smiles]
    X = np.asarray(fps, dtype=np.float32)
    y = np.array([np.mean(votes[s]) >= 0.5 for s in smiles])
    indices = np.arange(len(y))
    scaffolds = np.array([MurckoScaffold.MurckoScaffoldSmiles(smiles=s) or "acyclic" for s in keys])
    docs = np.array([next(iter(publications[k])) if len(publications[k]) == 1 else "" for k in keys])

    stats, predictions = [], []
    for split, groups in [("random", None), ("scaffold", scaffolds),
                          ("random_publication_subset", None), ("publication", docs)]:
        eligible = indices[docs != ""] if split in {"publication", "random_publication_subset"} else indices
        if groups is None:
            folds = KFold(5, shuffle=True, random_state=0).split(eligible)
        else:
            folds = GroupKFold(5).split(eligible, groups=groups[eligible])
        for fold, (a, b) in enumerate(folds, 1):
            train, test = eligible[a], eligible[b]
            if groups is not None:
                assert set(groups[train]).isdisjoint(groups[test])
                assert set(keys[train]).isdisjoint(keys[test])
            scores = fit(X, y, train).predict_proba(X[test])[:, 1]
            stats.append(dict(split=split, fold=fold, **metrics(y[test], scores)))
            for i, score in zip(test, scores):
                predictions.append(dict(split=split, fold=fold, smiles=smiles[i], label=int(y[i]),
                                        group=groups[i] if groups is not None else "", score=round(score, 6)))
    write("fold_metrics.csv", stats)
    write("held_out_predictions.csv", predictions)

    panel = read(DATA / "external_hcmc.csv")
    external_dois = {r["doi"].lower() for r in panel}
    metadata = read(DATA / "documents.csv")
    assert {r["document_chembl_id"] for r in metadata} == set(mapping.values())
    assert external_dois.isdisjoint(r["doi"].lower() for r in metadata)
    assert "14646171" not in {r["pubmed_id"] for r in metadata}
    external_keys = {identity(r["smiles"]) for r in panel}
    train = indices[~np.isin(keys, list(external_keys))]
    assert external_keys.isdisjoint(keys[train])
    model = fit(X, y, train, trees=400)
    for row in panel:
        key = identity(row["smiles"])
        fp = fingerprint(row["smiles"])
        row["training_rows_purged_for_parent"] = int(sum(keys == key))
        value = float(row["ic50_uM"])
        assert row["relation"] == "=" or (row["relation"] == ">" and value >= 10)
        row["active_at_10uM"] = int(value <= 10 and row["relation"] == "=")
        row["score"] = round(model.predict_proba(np.asarray([fp]))[0, 1], 6)
    write("external_predictions.csv", panel)
    print("External training rows:", len(train), "External test:",
          metrics([r["active_at_10uM"] for r in panel], [r["score"] for r in panel]))

    # Leave each standardized parent out of its own reference neighborhood.
    def nearest(fp, parent):
        sims = np.array(DataStructs.BulkTanimotoSimilarity(fp, fps))
        return float(sims[keys != parent].max())

    reference = [nearest(fp, key) for fp, key in zip(fps, keys)]
    threshold = float(np.quantile(reference, 0.05))
    candidates = read(original.OUT_PRED) + read(ROOT / "outputs/three_candidate_screen/candidates.csv")
    domain = []
    for row in candidates:
        key = identity(row["smiles"])
        sim = nearest(fingerprint(row["smiles"]), key)
        domain.append(dict(name=row["name"], smiles=row["smiles"], training_parent_match=bool(np.any(keys == key)),
                           nearest_other_parent=round(sim, 4), threshold=round(threshold, 4),
                           outside_domain=sim < threshold))
    write("applicability.csv", domain)


if __name__ == "__main__":
    main()
