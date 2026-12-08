---
id: EXP-026
title: Sensitivity of the disease modification candidate ranking to the KEAP1 hypothesis
status: published
hypothesis_category: methodology
run_date: 2026-12-07
authors:
  - name: OpenMCAS contributors
    role: computational audit
license: MIT
---

# How much does the KEAP1 hypothesis determine the lead?

EXP-005 explicitly expected sulforaphane to outrank omalizumab. EXP-022 perturbed weights while retaining that hypothesis. Here we ask whether the same compounds lead when the algorithm loses its explicit preference for this mechanism.

| Pool and scoring rule | Entries | First three | Sulforaphane | Erucin |
|---|---:|---|---:|---:|
| Published ranking, original weights | 169 | Sulforaphane, erucin, phenethyl isothiocyanate | 1 | 2 |
| Same pool, KEAP1 and seed terms removed | 169 | Midostaurin, masitinib, avapritinib | 6 | 5 |
| Curated category members only, same ablation | 22 | Midostaurin, masitinib, avapritinib | 6 | 5 |
| All structure-bearing library entries, same weights for every entry, no curator evidence grade | 110 | Apigenin, kaempferol, luteolin | 64 | 60 |

**Avapritinib correction.** The table and linked CSV use the verified structure and corrected KIT reference. Avapritinib moved from 28th to 25th in the published-weight pool and retained third place after removing the KEAP1 and seed terms. [Correction and before/after results](avapritinib-correction.md)

## Method and reproducibility

The ablation uses the production composite with KEAP1 removed from both the similarity and ChEMBL target averages. Available remaining targets retain their relative weights. It removes the pharmacophore/warhead bonus and penalty, Kelch docking, C151 adduct and BTB terms, and the generated-compound SFN-similarity penalty. General evidence, safety, mast-cell score, and generated-compound QED remain in the same-pool comparison. A second comparison removes every generated compound to address seed selection. The open-library comparison additionally removes the category entrance rule and evidence grade. It changes the research question and its ranks have a different denominator. Ties share rank.

Run `python scripts/audit_keap1_prior.py` from the repository root on the input snapshot at `19f1294` with the audit script and scorer from this release. Python 3.12 on CPU, no network or model retraining. Each output row records the pool, source, candidate, original within-pool rank where comparable, new rank and new score. [All candidate ranks](../outputs/exp_026/prior_ablation.csv) · [Production scorer](../scripts/rank_hypotheses.py)

## Interpretation and limitations

Sulforaphane's lead depends on the model specification. The KIT-directed agents lead the same-pool ablation. The remaining targets, references and library are still investigator-selected, and curated evidence can correlate with prior interests. Omitting a pathway tests rank sensitivity within that design. It cannot decide which mechanism changes disease. Omalizumab lacks a small-molecule structure in this dataset and receives incomplete chemical scores. Its comparison with sulforaphane cannot adjudicate relative efficacy.

The next discriminating experiment would compare agents from different mechanisms with blinded, prespecified functional endpoints in matched human mast-cell systems. A longitudinal clinical outcome would be necessary to assess disease modification. [Original EXP-005](EXP-005-multi-objective-ranking.md) · [Outcome definitions](../docs/glossary.md#outcomes-and-evidence)
