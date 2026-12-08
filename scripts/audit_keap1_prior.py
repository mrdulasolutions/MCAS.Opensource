"""EXP-026. Compare the published ranking with explicitly KEAP1-free alternatives."""
import csv

import rank_hypotheses as rank


def main():
    with (rank.OUT_DIR / "ranked_remission.csv").open() as f:
        baseline = {r["name"]: r for r in csv.DictReader(f)}
    candidates = rank.load_library() + rank.load_generated()
    members = [r["name"] for r in candidates if r["category"] == "remission"]
    if len(members) != len(baseline) or set(members) != set(baseline):
        raise ValueError("Ranking and candidate inputs differ. Rebuild the baseline for this snapshot.")
    targets = rank.load_target_scores()
    qsar = rank.load_qsar()
    chembl = rank.load_chembl_predictions()
    mast = rank.load_mast_cell_predictions()
    weights = {t: w for t, w in rank.CATEGORY_TARGETS["remission"].items() if t != "KEAP1"}
    results = []
    for cohort in ("same_pool", "library_only", "open_library"):
        scores = []
        for original in candidates:
            name = original["name"]
            if cohort != "same_pool" and original["source"] != "library":
                continue
            if cohort != "open_library" and name not in baseline:
                continue
            smi = original["smiles"]
            if cohort == "open_library" and not smi:
                continue
            row = dict(original, category="remission")
            if cohort == "open_library":
                row["evidence_level"] = ""  # category-independent challenge without curator grades
            # No seed proximity penalty, KEAP1 target, structural docking or covalent scores.
            score = rank.composite(row, targets.get(smi, {}), {}, qsar.get(smi, {}),
                                   chembl=chembl.get(smi), mast_cell=mast.get(smi), target_weights=weights)
            scores.append((name, original["source"], score))
        previous = [r for r in baseline.values() if cohort != "library_only" or r["source"] == "library"]
        for name, source, score in sorted(scores, key=lambda x: (-x[2], x[0])):
            old = baseline.get(name)
            old_rank = ""
            if old and cohort != "open_library":
                old_rank = 1 + sum(float(r["composite_score"]) > float(old["composite_score"]) for r in previous)
            new_rank = 1 + sum(x[2] > score for x in scores)
            results.append([cohort, name, source, old_rank, new_rank, score])
    path = rank.OUT_DIR / "exp_026" / "prior_ablation.csv"
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["cohort", "name", "source", "baseline_rank", "ablated_rank", "ablated_score"])
        writer.writerows(results)


if __name__ == "__main__":
    main()
