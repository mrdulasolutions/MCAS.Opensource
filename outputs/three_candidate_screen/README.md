# MRGPRX2 and mast-cell computational screen

Run on 2026-12-07 using OpenMCAS commit `a269291`. The two models answer different questions. The mast-cell score measures similarity to activity patterns across assays with varied triggers, species and readouts. Some training records label agonist activity as active. The receptor model estimates activity on a negative log molar scale from mixed endpoints, predominantly EC50 records. Neither score identifies the direction of receptor activity or measures clinical benefit.

| Compound | Mast-cell classifier score (0–1) | MRGPRX2 model score | Nearest training Tanimoto, mast-cell / receptor |
|---|---:|---:|---:|
| PSB-172656 | 0.2475 | 5.395 | 0.250 / 0.178 |
| QWF | 0.4958 | 4.915 | 0.327 / 0.297 |
| Lomitapide | 0.6268 | 4.781 | 0.241 / 0.221 |
| EVO756 | — | — | Exact structure unresolved |

Every scored molecule fell below the fifth percentile of the mast-cell training set's own nearest-neighbor similarities. None matched a training compound by full InChIKey in either model. The known MRGPRX2 antagonist PSB-172656 scored lowest on the mast-cell classifier despite published inhibition in primary human skin mast cells. QWF is a modified peptide with LAD2 evidence. Lomitapide led the classifier, but the published human LUVA experiment used a different stimulus and leaves its MRGPRX2 activity unresolved. [PSB-172656](https://pmc.ncbi.nlm.nih.gov/articles/PMC12010006/) · [QWF](https://insight.jci.org/articles/view/89362) · [Lomitapide](https://doi.org/10.1002/eji.70152)

### EVO756

Evommune reports inhibition in human LAD2 and primary skin mast cells. Searches of PubChem and ChEMBL using EVO756 and alternate spellings did not establish a chemical structure. Evommune's filed license identifies the agent by code and redacts the compound description in Schedule 1.15. A source explicitly mapping the development code to a structure would allow the same screen to run. [Sponsor data](https://www.evommune.com/wp-content/uploads/2023/12/EVO756_poster_PR.pdf) · [License exhibit](https://www.sec.gov/Archives/edgar/data/2044725/000095012325006472/filename8.htm)

### Additional antagonists identified in primary studies

These entries are literature findings. The numerical results above cover the three verified structures.

| Candidate | Evidence and interpretation |
|---|---|
| **Compound B** (2024 Frontiers study) | Blocked substance P–triggered degranulation in freshly isolated human skin mast cells, with a reported IC50 of 0.42 nM in that assay. A strong human-tissue comparator. Use the paper identifier with this generic compound name. [Primary study](https://pmc.ncbi.nlm.nih.gov/articles/PMC11527646/) |
| **Compound A** (same study) | A structurally distinct antagonist. Increasing substance P partly overcame its inhibition in LAD2 cells, giving a mechanistic comparison with Compound B. [Primary study](https://pmc.ncbi.nlm.nih.gov/articles/PMC11527646/) |
| **C9** | An inverse agonist with supporting data in LAD2 and donor-derived skin mast cells. The study also examined responses to C3a and FcεRI stimulation, which helps interpret pathway selectivity. [Primary study](https://pmc.ncbi.nlm.nih.gov/articles/PMC9582160/) |
| **EP262 and EP9907** | The authors reported inverse agonism at human MRGPRX2 and tested antagonism across a panel of activating ligands. These are two compounds from one research program. [Primary study](https://pubmed.ncbi.nlm.nih.gov/38971540/) |
| **GE1111** | Inhibited compound 48/80–evoked responses in human LAD2 cells. The study also evaluated animal models, a different level of evidence from donor-derived human tissue. [Primary study](https://pubmed.ncbi.nlm.nih.gov/36581009/) |

### Run details

The two unmodified training scripts ran in an isolated copy of the repo layout with [candidates.csv](candidates.csv) in the library input slot, no generated-compound input, and only the MRGPRX2 assay CSV in the per-target model input directory. Structures came from PubChem. RDKit regenerated each supplied InChIKey before interpretation. Python 3.12.15, RDKit 2025.9.3, NumPy 2.3.5, scikit-learn 1.7.2 and PYTHONHASHSEED=0 were used. The receptor script iterates over a set, so the Python hash seed affects training order and cross-validation splits.

The mast-cell classifier used 1,101 compounds and reproduced five-fold mean ROC AUC 0.9164. The receptor regressor used 71 compounds and yielded mean five-fold R² 0.5867 and RMSE 0.6511. These are random-split training-set validation metrics. Candidate-specific accuracy is unknown.

The similarity audit used the same 2,048-bit radius-2 Morgan fingerprints as the models. For each candidate it compared the best Tanimoto similarity against the distribution of each training molecule's similarity to its closest other training entry. The percentile is the percentage of training entries whose own nearest-neighbor similarity was at or below the candidate's. [Similarity audit](training_similarity.csv) · [Mast-cell model output](mast_cell_predictions.csv) · [Receptor model output](chembl_predictions.csv)
