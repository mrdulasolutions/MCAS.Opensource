---
id: EXP-027
title: Scaffold, publication and external validation of the EXP-016 activity classifier
status: published
hypothesis_category: methodology
run_date: 2026-12-07
authors:
  - name: OpenMCAS contributors
    role: computational audit
license: MIT
---

# Can EXP-016 generalize to unseen chemistry and experiments?

The random-fold result reproduces. Holding out publications changes the conclusion. EXP-016 predicts labels from mixed assays, stimuli and species. The labels include agonist responses as well as inhibition. Clinical efficacy and sustained remission were never measured.

| Evaluation | Compounds or training entries tested | Mean ROC AUC | Mean average precision |
|---|---:|---:|---:|
| Random folds, original EXP-016 recipe | 1,101 | 0.916 | 0.916 |
| Bemis–Murcko scaffold folds | 1,101 | 0.890 | 0.891 |
| Random folds on publication-eligible subset | 1,080 | 0.915 | 0.911 |
| Publication folds, same subset | 1,080 | 0.653 | 0.617 |
| External human mast-cell panel, two positives | 10 | 0.000 | 0.156 |

Internal metrics are unweighted means across five folds. The external row is a single test. Publication-fold ROC AUC ranged from 0.507 to 0.852. Class prevalence varied substantially between publications. Average precision should be interpreted against each fold's fraction of positives. [Per-fold denominators and metrics](../outputs/exp_027/fold_metrics.csv) · [Out-of-fold predictions and grouping IDs](../outputs/exp_027/held_out_predictions.csv)

## Splits and leakage controls

We froze the EXP-016 training CSV, labels, Morgan radius-2 2,048-bit fingerprints and random forest settings. Five-fold random splits use seed 0. Grouped splits use deterministic GroupKFold. Chemical grouping uses charge-parent standardization, stereochemistry removal and RDKit canonical tautomers. Fingerprints for prediction still use the original input structures. RDKit hit its default tautomer enumeration limits for some structures, so identity normalization has finite coverage.

Scaffold folds keep 332 distinct ring frameworks apart, pooling acyclic molecules in one group. Publication folds use the assay-to-document mapping retrieved from ChEMBL 37 for all 347 input assays. We exclude 21 training entries whose standardized parents span multiple contributing documents. The remaining 76 document groups have disjoint publications and disjoint standardized parents between train and test. A scaffold may still occur across publications. Neither experiment guarantees independence between different papers from the same laboratory. [Assay mapping and publication metadata](../data/benchmarks/mast_cell_validation/)

## External challenge

We transcribed all ten compounds in Table 1's measured human cultured mast-cell tryptase-release column, including the three right-censored values. The assay measured inhibition of degranulation. We used the existing activity cutoff of IC50 ≤10 µM. The paper's DOI and PMID were absent from the source document mapping. Three panel parents already appeared in the original training data. We removed those rows and refit the fixed 400-tree model on 1,098 entries before scoring any panel compound. No model selection or calibration used the panel. [Shichijo et al., Table 1](https://doi.org/10.1248/bpb.26.1685) · [Curated measurements and structures](../data/benchmarks/mast_cell_validation/external_hcmc.csv)

The two positives, apigenin and luteolin, scored below all eight negatives. With only two positives and one flavonoid series, this failure is specific to the panel. It provides no reliable estimate of population-wide performance. It does show that the random-fold headline cannot support a claim of general human mast-cell stabilization. [All external predictions](../outputs/exp_027/external_predictions.csv)

## Similarity domain and the ketotifen anomaly

For each scored molecule, we calculate maximum fingerprint Tanimoto similarity to a training molecule with a different standardized parent. The fifth percentile of training entries' own leave-parent-out nearest similarities was **0.375**. A score below this threshold flags sparse chemical support. This label is a heuristic. It supplies neither a calibrated prediction interval nor protection against an unfamiliar assay endpoint. Exact training-parent membership is reported separately. [Per-candidate domain flags](../outputs/exp_027/applicability.csv)

Ketotifen's parent occurs in training. Its nearest other parent scores 0.233. Three rat RBL degranulation records report IC50 values of 35.2, 158 and 220 µM, all above the classifier's cutoff. The original score of 0.081 is therefore an in-training result under a specific labeling rule. It cannot independently challenge ketotifen's pharmacology. This distinction also matters for luteolin, whose published in-library score started from a model containing its parent. [Original assay rows](../outputs/chembl_mast_cell/mast_cell_compounds.csv) · [EXP-016](EXP-016-mast-cell-predictor.md)

## Reproduction and next validation

Run `python scripts/validate_mast_cell_generalization.py` from the repository root. Use input snapshot `19f1294` plus the validation script and benchmark files from this release. Python 3.12.15, RDKit 2025.9.3, NumPy 2.3.5 and scikit-learn 1.7.2 on CPU. The run reads committed inputs, writes fold assignments, predictions, metrics and domain flags under `outputs/exp_027/`, and leaves production predictions intact.

Before making a broader stabilization claim, curate directional endpoints with consistent stimuli, respect bounds on censored concentrations, and lock an independent, multi-scaffold, multi-laboratory human panel before scoring. The legacy labeling code treats some censored measurements as exact and pools multiple endpoints. A more elaborate split alone cannot correct those labels.
