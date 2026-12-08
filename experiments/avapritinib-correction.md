# Avapritinib structure correction

The library entry and the KIT reference previously labeled avapritinib represented two different molecules. PubChem’s name lookup and the ChEMBL record for avapritinib (BLU-285) agree on the full stereochemical InChIKey. RDKit reproduced this key from both sources’ SMILES. [PubChem CID 118023034](https://pubchem.ncbi.nlm.nih.gov/compound/118023034) · [ChEMBL4204794](https://www.ebi.ac.uk/chembl/explore/compound/CHEMBL4204794)

| Record | Molecular formula | Full InChIKey |
|---|---|---|
| Verified avapritinib | C26H27FN10 | DWYRIWUZIJHQKQ-SANMLTNESA-N |
| Superseded library entry, CID 71576428 | C29H22BCl2F4N3O4 | OENPZOSMWSCLLW-MUUNZHRXSA-N |
| Superseded hand-coded KIT reference | C25H28N8 | ZARKLNXIZBXLCU-HSZRJFAPSA-N |

The [corrected inputs and primary outputs](https://github.com/mrdulasolutions/MCAS.Opensource/commit/b88dc0e) are the inputs for the updated ranking. The source seed, cached PubChem response used by the library builder, and KIT reference now agree. The release validator checks the CID and full key for both library SMILES fields and the KIT reference. This catches a chemically valid structure with incorrect stereochemistry. The previous numbers can be inspected in the [archived release](https://github.com/mrdulasolutions/MCAS.Opensource/tree/79d7a94).

## Corrected computational results

In the 169-entry Disease Modification Hypotheses ranking, the corrected composite is 0.5079 (25th), versus 0.4982 (28th) under the incorrect identity. Avapritinib ranks third under the KEAP1/seed ablation. These ranks prioritize hypotheses and do not measure clinical effectiveness. [Ranked dataset](../outputs/ranked_remission.csv) · [Prior ablation](EXP-026-keap1-ablation.md)

| Measure | Result on verified structure | Interpretation |
|---|---:|---|
| KIT fingerprint similarity | 0.1415 | Self-similarity was 1.000 and was excluded. Imatinib was the nearest remaining reference. The reference change altered 21 scores in the KIT similarity table. |
| hERG blockade / Ames mutagenicity | 0.7013 / 0.4800 | Separate classifier outputs. Neither supplies an individual clinical safety assessment. |
| Blood-brain barrier model | 0.7917 | BBB_Martins classifier output. |
| Mast-cell assay classifier | 0.630 | Nearest other training-parent similarity was 0.250, below the 0.375 domain threshold. The classifier pools activation and inhibition endpoints. |
| ChEMBL KIT model, full training set | 8.918 | Avapritinib occurs in the training records. This is an in-sample modeled activity on a negative log molar scale. |
| ChEMBL KIT model, parent excluded | 8.725 | Removing two structures with matching parent connectivity left 4,755 training structures. Related scaffolds may remain. |
| KEAP1 Kelch docking | −9.360 kcal/mol | Best of five Vina poses. The previous boron atom-type failure concerned the incorrect input. This estimate cannot establish KEAP1 binding. |

Three curated KIT assay records identify CHEMBL4204794, including a censored IC50 reported as <1 nM. The production training code pools assay types and accepts censored records. A modeled value and a biochemical assay measurement answer different questions. [Input assay records](../outputs/chembl/KIT_bioassays.csv) · [D816V kinase assay](https://www.ebi.ac.uk/chembl/explore/assay/CHEMBL5735940)

## Reproduction

- Rebuild the library with `scripts/build_compound_library.py`, validate with `scripts/validate_smiles.py`, and rerun `scripts/score_against_targets.py` and `scripts/score_warheads.py`. All target tables use the corrected candidate structure. KIT uses the corrected ligand throughout the candidate pool.
- The mast-cell and ChEMBL refits use the committed assay inputs, RDKit 2025.9.3 and scikit-learn 1.7.2. Set `PYTHONHASHSEED=0` for the ChEMBL training order. The ChEMBL score uses the production final fit (400 trees, random state 0) for each of the 11 targets. Existing estimates for unrelated candidates retain their release provenance. For the diagnostic KIT refit only, remove training SMILES whose RDKit fragment-parent InChIKey connectivity block matches avapritinib, preserving the other rows’ order. The published composite uses the production estimate. [ChEMBL training code](../scripts/train_chembl_predictor.py) · [Mast-cell training code](../scripts/train_mast_cell_predictor.py) · [Applicability audit](../outputs/exp_027/applicability.csv)
- Refit the three EXP-004 models with PyTDC 1.1.15, RDKit 2023.9.6 and scikit-learn 1.9.1 using the standard splits in `scripts/run_qsar.py`. Cetirizine, sulforaphane and curcumin reproduced their archived endpoint scores to the stored precision. Recompute the composite, benchmarks and weight-sensitivity analyses after updating the score tables. The LHS rerun covers the current 257 structure-bearing entries (193 in the prior LHS output). The audit recovered 44/52 known actives within the first 20 and kept all 117 negative controls outside the first 10 in every category. [QSAR outputs](../outputs/qsar_predictions.csv) · [Sensitivity results](../outputs/sensitivity_lhs_summary.json)
- For the docking rerun, take the chain B ATOM records of PDB 4L7B. Prepare a rigid receptor using Open Babel 3.1.1.23 with `-p 7.4 -xr`. Use the archived docking box and the ligand preparation and Vina settings in EXP-009 (Meeko 0.7.1, Vina 1.2.7, seed 42, exhaustiveness 8, five modes). A sulforaphane control scored −4.154 kcal/mol versus −4.045 in the archived run. Open Babel reported a receptor aromatic-bond perception warning. The regenerated setup therefore gives an approximate cross-run comparison. [Docking method](EXP-009-keap1-vina-docking.md) · [Docking results](../outputs/docking_KEAP1_vina.csv)

To reproduce the KIT parent-exclusion check from the repository root, use the following Python with `PYTHONPATH=scripts` and `PYTHONHASHSEED=0` set before starting the interpreter.

```python
import csv
from pathlib import Path

import numpy as np
from rdkit import Chem
from rdkit.Chem.MolStandardize import rdMolStandardize
from sklearn.ensemble import RandomForestRegressor
from train_chembl_predictor import featurize, load_per_target_data

with open("data/compounds/MCAS_Compound_Library_v1.csv") as f:
    query = next(r["canonical_smiles"] for r in csv.DictReader(f) if r["name"] == "Avapritinib")

def parent_connectivity(smiles):
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        return None
    return Chem.MolToInchiKey(rdMolStandardize.FragmentParent(mol)).split("-")[0]

activities = load_per_target_data(Path("outputs/chembl/KIT_bioassays.csv"))
key = parent_connectivity(query)
kept = [s for s in activities if parent_connectivity(s) != key]
X, valid = featurize(kept)
y = np.array([activities[s] for s in kept], dtype=np.float32)
model = RandomForestRegressor(n_estimators=400, n_jobs=-1, random_state=0)
model.fit(X[valid], y[valid])
print(len(activities) - len(kept), int(valid.sum()), round(model.predict(featurize([query])[0])[0], 3))
```
